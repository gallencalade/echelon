import assert from 'node:assert/strict';
import test from 'node:test';
import { EchelonCore, EchelonError, MAX_CHAT_CHARS } from '../../src/core/index.js';

class MemoryStore {
  constructor() {
    this.openCount = 0;
    this.sessionId = null;
    this.lastSelfTest = null;
    this.messages = [];
    this.closed = false;
  }

  async open() {
    if (this.closed) throw new Error('MemoryStore is closed.');
    this.openCount += 1;
  }

  async close() {
    this.closed = true;
  }

  async readCommanderState() {
    return { sessionId: this.sessionId };
  }

  async writeCommanderSession(sessionId) {
    this.sessionId = sessionId;
  }

  async readLastSelfTest() {
    return this.lastSelfTest;
  }

  async writeLastSelfTest(selfTest) {
    this.lastSelfTest = structuredClone(selfTest);
  }

  async appendMessage(message) {
    this.messages.push(structuredClone(message));
  }

  async listRecentMessages(limit) {
    return structuredClone(this.messages.slice(-limit));
  }

  async describe() {
    return {
      ok: true,
      domain: 'memory',
      version: 1,
      bootCount: this.openCount,
      lastBootAt: 0,
      commanderSessionId: this.sessionId,
      bootRecord: null,
      selfTestRecord: null,
    };
  }
}

function createFakeHarness(options = {}) {
  const calls = { resolveDefaultModel: 0, openCommanderSession: [] };
  return {
    calls,
    async resolveDefaultModel() {
      calls.resolveDefaultModel += 1;
      if (options.model !== undefined) return options.model;
      return { provider: 'fake', model: 'fake-1' };
    },
    async openCommanderSession(input) {
      calls.openCommanderSession.push(input);
      const handle = {
        sessionId: input.sessionId ?? options.newSessionId ?? `fake-session-${calls.openCommanderSession.length}`,
        createdFrom: input.sessionId ? 'resumed' : 'created',
        model: input.model,
        metadata: { presetId: 'fake-preset', cwd: 'fake-cwd' },
        getStatus: () => 'idle',
        disposed: false,
        async runTurn(text) {
          if (typeof options.onTurn === 'function') {
            const custom = await options.onTurn({ text, input, handle });
            if (custom !== undefined) return custom;
          }
          if (text.includes('M0 自检')) {
            const tool = input.tools.find((candidate) => candidate.name === 'echelon_ping');
            if (tool) {
              const result = await tool.execute({ message: 'm0-self-test' });
              return {
                reply: String(result),
                toolNames: [tool.name],
                failedToolNames: [],
                usage: {
                  inputTokens: 1,
                  outputTokens: 1,
                  cacheReadTokens: 0,
                  cacheWriteTokens: 0,
                  reasoningTokens: 0,
                  totalTokens: 2,
                },
                failure: null,
              };
            }
          }
          return { reply: `reply: ${text}`, toolNames: [], failedToolNames: [], usage: null, failure: null };
        },
        async dispose() {
          handle.disposed = true;
        },
      };
      return handle;
    },
  };
}

test('auto self-test runs through the harness port and persists through the store', async () => {
  const store = new MemoryStore();
  const harness = createFakeHarness();
  const core = new EchelonCore({ harness, store, autoSelfTest: true });

  await core.start();
  assert.ok(core.autoSelfTestPromise, 'auto self-test should be triggered');
  await core.autoSelfTestPromise;

  assert.equal(store.lastSelfTest.ok, true);
  assert.equal(store.lastSelfTest.source, 'auto');
  assert.deepEqual(store.lastSelfTest.toolNames, ['echelon_ping']);
  const state = await core.getState();
  assert.equal(state.commander.ok, true);
  assert.equal(state.commander.sessionId, store.sessionId);
  assert.equal(state.commander.presetId, 'fake-preset');
  assert.equal(state.selfTest.last.ok, true);
  assert.equal(state.selfTest.inProgress, false);
  await core.dispose();
});

test('chat persists both messages and returns the Commander turn result', async () => {
  const store = new MemoryStore();
  const harness = createFakeHarness();
  const core = new EchelonCore({ harness, store, autoSelfTest: false });
  await core.start();

  const result = await core.chat('hello', 'msg-1');
  assert.equal(result.protagonistMessage.role, 'protagonist');
  assert.equal(result.protagonistMessage.text, 'hello');
  assert.equal(result.commanderMessage.role, 'commander');
  assert.equal(result.commanderMessage.text, 'reply: hello');
  assert.deepEqual(store.messages.map((message) => message.role), ['protagonist', 'commander']);
  assert.equal(store.messages[0].id, 'msg-1');

  const state = await core.getState();
  assert.equal(state.messages.length, 2);
  assert.equal(state.commander.createdFrom, 'created');
});

test('chat validates message text and requested ids before opening a Commander turn', async () => {
  const store = new MemoryStore();
  const core = new EchelonCore({
    harness: createFakeHarness(),
    store,
    autoSelfTest: false,
  });

  await assert.rejects(
    () => core.chat('   '),
    (error) => error instanceof EchelonError && error.code === 'invalid-message',
  );
  await assert.rejects(
    () => core.chat('x'.repeat(MAX_CHAT_CHARS + 1)),
    (error) => error instanceof EchelonError && error.code === 'message-too-long',
  );
  await assert.rejects(
    () => core.chat('hello', 'bad id'),
    (error) => error instanceof EchelonError && error.code === 'invalid-message-id',
  );
  assert.equal(store.messages.length, 0);
});

test('a missing default model makes Commander unavailable without creating a session', async () => {
  const store = new MemoryStore();
  const harness = createFakeHarness({ model: null });
  const core = new EchelonCore({ harness, store, autoSelfTest: false });

  await core.start();
  const state = await core.getState();
  assert.equal(state.commander.ok, false);
  assert.match(state.commander.error, /No default model selection/);
  await assert.rejects(
    () => core.chat('hello'),
    (error) => error instanceof EchelonError && error.code === 'model-default-missing',
  );
  assert.equal(store.sessionId, null);
});

test('persisted commander sessions resume and do not rerun the automatic self-test', async () => {
  const store = new MemoryStore();
  const first = new EchelonCore({
    harness: createFakeHarness(),
    store,
    autoSelfTest: true,
  });
  await first.start();
  await first.autoSelfTestPromise;
  const sessionId = store.sessionId;
  const firstSelfTestAt = store.lastSelfTest.at;

  const secondHarness = createFakeHarness();
  const second = new EchelonCore({
    harness: secondHarness,
    store,
    autoSelfTest: true,
  });
  await second.start();
  assert.equal(secondHarness.calls.openCommanderSession[0].sessionId, sessionId);
  assert.equal(second.autoSelfTestPromise, null);
  assert.equal(store.lastSelfTest.at, firstSelfTestAt);
  const state = await second.getState();
  assert.equal(state.commander.createdFrom, 'resumed');
});

test('self-test reports a missing tool invocation', async () => {
  const store = new MemoryStore();
  const core = new EchelonCore({
    harness: createFakeHarness({
      onTurn: async () => ({
        reply: 'no tool was used',
        toolNames: [],
        failedToolNames: [],
        usage: null,
        failure: null,
      }),
    }),
    store,
    autoSelfTest: false,
  });

  const selfTest = await core.runSelfTest('manual');
  assert.equal(selfTest.ok, false);
  assert.equal(selfTest.error, 'echelon_ping was not called');
  assert.equal(store.lastSelfTest.error, 'echelon_ping was not called');
});
