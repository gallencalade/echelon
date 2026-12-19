import { randomUUID } from 'node:crypto';
import { DOMAIN_NAME, DOMAIN_VERSION, domainSpec } from './m0-domain.js';
import {
  COMMANDER_SYSTEM_SECTION,
  SELF_TEST_PROMPT,
  SELF_TEST_TOOL_NAME,
} from './m0-prompts.js';

const COMMANDER_SECTION_NAME = 'echelon:m0_commander';
const COMMANDER_SECTION_ORDER = 10;
const MAX_CHAT_CHARS = 12000;
const MAX_RECENT_MESSAGES = 60;
const MAX_STORED_REPLY_CHARS = 4000;
const MESSAGE_ID_RE = /^[A-Za-z0-9._:-]{1,128}$/;

export class EchelonM0Error extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'EchelonM0Error';
    this.code = code;
  }
}

function errorMessage(error) {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return 'Unknown error';
  }
}

function numberOrZero(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function normalizeUsage(raw) {
  if (raw === null || typeof raw !== 'object') return undefined;
  const inputTokens = numberOrZero(raw.inputTokens);
  const outputTokens = numberOrZero(raw.outputTokens);
  const cacheReadTokens = numberOrZero(raw.cacheReadTokens);
  const cacheWriteTokens = numberOrZero(raw.cacheWriteTokens);
  const reasoningTokens = numberOrZero(raw.reasoningTokens);
  const totalTokens = typeof raw.totalTokens === 'number' && Number.isFinite(raw.totalTokens)
    ? raw.totalTokens
    : inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens;
  return {
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    reasoningTokens,
    totalTokens,
  };
}

function mergeUsage(total, next) {
  if (next === undefined) return total;
  if (total === undefined) return { ...next };
  return {
    inputTokens: total.inputTokens + next.inputTokens,
    outputTokens: total.outputTokens + next.outputTokens,
    cacheReadTokens: total.cacheReadTokens + next.cacheReadTokens,
    cacheWriteTokens: total.cacheWriteTokens + next.cacheWriteTokens,
    reasoningTokens: total.reasoningTokens + next.reasoningTokens,
    totalTokens: total.totalTokens + next.totalTokens,
  };
}

function failureFromTurnEnd(reason) {
  if (reason === null || typeof reason !== 'object') return null;
  switch (reason.kind) {
    case 'completed':
      return null;
    case 'error':
      return typeof reason.error?.message === 'string' && reason.error.message.length > 0
        ? reason.error.message
        : 'Model request failed';
    case 'aborted': {
      const cause = reason.reason?.kind;
      return typeof cause === 'string' ? `Turn aborted (${cause})` : 'Turn aborted';
    }
    case 'blocked':
      return 'Turn blocked';
    case 'max-tokens':
      return 'Turn stopped after reaching the output token limit';
    case 'interrupted':
      return 'Turn interrupted';
    case 'forked':
      return 'Turn forked';
    default:
      return `Turn ended (${String(reason.kind)})`;
  }
}

function summarizeTurn(events) {
  let reply = '';
  let usage;
  let failure = null;
  const toolNames = new Set();
  const toolCallNames = new Map();
  const failedToolNames = new Set();

  for (const event of events) {
    if (event === null || typeof event !== 'object') continue;
    if (event.type === 'assistant/message') {
      const data = event.data ?? {};
      if (data.usage !== undefined) usage = mergeUsage(usage, normalizeUsage(data.usage));
      const blocks = data.message?.content;
      if (Array.isArray(blocks)) {
        for (const block of blocks) {
          if (block === null || typeof block !== 'object') continue;
          if (block.type === 'tool-call' && typeof block.name === 'string') {
            toolNames.add(block.name);
            if (typeof block.id === 'string') toolCallNames.set(block.id, block.name);
          } else if (block.type === 'text' && typeof block.text === 'string') {
            if (block.text.trim().length > 0) reply = block.text;
          }
        }
      }
    } else if (event.type === 'tool/call') {
      const name = event.data?.name;
      if (typeof name === 'string') {
        toolNames.add(name);
        if (typeof event.data?.callId === 'string') toolCallNames.set(event.data.callId, name);
      }
    } else if (event.type === 'tool/result') {
      const failed = Boolean(event.data?.error) || event.data?.message?.isError === true;
      if (failed) {
        const callId = event.data?.message?.toolCallId;
        const name = typeof callId === 'string' ? toolCallNames.get(callId) : undefined;
        if (typeof name === 'string') failedToolNames.add(name);
      }
    } else if (event.type === 'turn/end') {
      const nextFailure = failureFromTurnEnd(event.data?.reason);
      if (nextFailure !== null) failure = nextFailure;
    }
  }

  return {
    reply: reply.trim(),
    toolNames: [...toolNames],
    failedToolNames: [...failedToolNames],
    usage,
    failure,
  };
}

function createUserMessage(text) {
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text }],
    source: { kind: 'user' },
  };
}

function createPingTool(onCall) {
  // M0 uses the registry-ready ToolDefinition shape directly so the first
  // integration point has no import dependency on a DSH host package.
  return {
    name: SELF_TEST_TOOL_NAME,
    description: 'M0 self-test echo tool. Return "pong: <message>" for the supplied message.',
    parameters: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          description: 'Text to echo back. The M0 self-test uses "m0-self-test".',
        },
      },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: String(value) }],
    },
    execute(args) {
      const message = typeof args?.message === 'string' && args.message.length > 0
        ? args.message
        : 'ping';
      if (typeof onCall === 'function') onCall(message);
      return `pong: ${message}`;
    },
  };
}

/**
 * M0 service: opens a storage domain, keeps one protagonist-facing DSH Agent
 * session alive across plugin reloads, and verifies a custom tool call.
 */
export class EchelonM0Service {
  constructor(ctx, config) {
    this.ctx = ctx;
    this.config = config ?? {};
    this.domain = null;
    this.storePromise = null;
    this.commanderHandle = null;
    this.commanderPromise = null;
    this.commanderInfo = null;
    this.commanderError = null;
    this.turnQueue = Promise.resolve();
    this.activeSelfTests = 0;
    this.autoSelfTestPromise = null;
    this.startPromise = null;
    this.closed = false;
    this.pingInvocationCount = 0;
  }

  warn(message) {
    try {
      this.ctx.logger?.warn?.(`echelon: ${message}`);
    } catch {
      // Logging must not break the service.
    }
  }

  start() {
    if (this.startPromise !== null) return this.startPromise;
    this.startPromise = this._start().catch((error) => {
      this.warn(`start failed: ${errorMessage(error)}`);
    });
    return this.startPromise;
  }

  async _start() {
    await this.ensureStore();
    try {
      await this.ensureCommander();
    } catch (error) {
      this.commanderError = error;
      throw error;
    }
    if (!this.autoSelfTestEnabled()) return;
    if (this.closed || this.domain === null) return;
    if (this.domain.global.get().lastSelfTest !== null) return;
    this.autoSelfTestPromise = this.runSelfTest('auto').catch((error) => {
      this.warn(`automatic self-test failed: ${errorMessage(error)}`);
    });
  }

  autoSelfTestEnabled() {
    const configured = this.config?.m0?.autoSelfTest ?? this.config?.autoSelfTest;
    // M0 is a development milestone: run once unless explicitly disabled.
    return configured !== false;
  }

  ensureStore() {
    if (this.domain !== null) return Promise.resolve(this.domain);
    if (this.storePromise !== null) return this.storePromise;
    const pending = this._openStore();
    this.storePromise = pending;
    pending.catch(() => {
      if (this.storePromise === pending) this.storePromise = null;
    });
    return pending;
  }

  async _openStore() {
    if (this.closed) throw new EchelonM0Error('service-closed', 'The Echelon M0 service is closed.');
    const domain = await this.ctx.storageDomain.open(domainSpec);
    try {
      const current = domain.global.get();
      const now = Date.now();
      const next = {
        ...current,
        bootCount: (typeof current.bootCount === 'number' ? current.bootCount : 0) + 1,
        lastBootAt: now,
      };
      await domain.global.set(next);
      await domain.table('kv').put('m0_boot', {
        value: JSON.stringify({
          bootCount: next.bootCount,
          at: now,
          commanderSessionId: next.commanderSessionId,
        }),
        updatedAt: now,
      });
      this.domain = domain;
      return domain;
    } catch (error) {
      await domain.close().catch(() => {});
      throw error;
    }
  }

  defaultModelSelection() {
    const selection = this.ctx.agentDefaultModel?.currentSelection?.();
    if (!selection || typeof selection.provider !== 'string' || typeof selection.model !== 'string') {
      throw new EchelonM0Error(
        'model-default-missing',
        'No default DSH model selection is configured. Configure a default model and retry.',
      );
    }
    const result = { provider: selection.provider, model: selection.model };
    if (typeof selection.reasoningEffort === 'string' && selection.reasoningEffort.length > 0) {
      result.reasoningEffort = selection.reasoningEffort;
    }
    return result;
  }

  ensureCommander() {
    if (this.commanderHandle !== null) return Promise.resolve(this.commanderHandle);
    if (this.commanderPromise !== null) return this.commanderPromise;
    const pending = this._ensureCommander();
    this.commanderPromise = pending;
    pending.catch(() => {
      if (this.commanderPromise === pending) this.commanderPromise = null;
    });
    return pending;
  }

  async _ensureCommander() {
    if (this.closed) throw new EchelonM0Error('service-closed', 'The Echelon M0 service is closed.');
    await this.ensureStore();
    const domain = this.domain;
    const global = domain.global.get();
    const selection = this.defaultModelSelection();
    const preset = await this.ctx.agentPresets.resolve();
    const presetId = preset.id;
    const setup = (agentCtx, agent) => this.setupCommander(agentCtx, agent, presetId);
    let handle = null;
    let createdFrom = 'created';

    if (typeof global.commanderSessionId === 'string' && global.commanderSessionId.length > 0) {
      try {
        handle = await this.ctx.agents.resume({
          resumeSessionId: global.commanderSessionId,
          agentOptions: selection,
          setup,
        });
        createdFrom = 'resumed';
      } catch (error) {
        this.warn(`could not resume commander session ${global.commanderSessionId}: ${errorMessage(error)}`);
      }
    }

    if (handle === null) {
      const sessionId = `session-${randomUUID()}`;
      const cwd = this.ctx.workingDirectory.defaultDirectory;
      handle = await this.ctx.agents.create({
        sessionId,
        agentOptions: selection,
        meta: {
          cwd,
          agentPreset: presetId,
        },
        setup,
      });
      await domain.global.set({
        ...domain.global.get(),
        commanderSessionId: sessionId,
      });
      createdFrom = 'created';
    }

    this.commanderHandle = handle;
    this.commanderError = null;
    this.commanderInfo = {
      sessionId: handle.agent.session.id,
      createdFrom,
      model: selection,
      presetId: handle.agent.session.header?.agentPreset ?? presetId,
      cwd: handle.agent.session.header?.cwd ?? this.ctx.workingDirectory.defaultDirectory,
    };
    return handle;
  }

  async setupCommander(agentCtx, agent, fallbackPresetId) {
    const headerPreset = agent?.session?.header?.agentPreset;
    const presetId = typeof headerPreset === 'string' && headerPreset.length > 0
      ? headerPreset
      : fallbackPresetId;
    await this.ctx.agentPresets.mount(agentCtx, presetId);

    const systemPrompt = agentCtx.systemPrompt;
    if (systemPrompt === null || systemPrompt === undefined || typeof systemPrompt.section !== 'function') {
      throw new Error('agent scope does not expose systemPrompt.section');
    }
    systemPrompt.section({
      name: COMMANDER_SECTION_NAME,
      order: COMMANDER_SECTION_ORDER,
      text: COMMANDER_SYSTEM_SECTION,
    });

    const tools = agentCtx.tools;
    if (tools === null || tools === undefined || typeof tools.register !== 'function') {
      throw new Error('agent scope does not expose tools.register');
    }
    tools.register(createPingTool(() => {
      this.pingInvocationCount += 1;
    }));
    if (typeof tools.restrict === 'function') {
      // Only this M0 Commander's own tool stays visible; inherited preset tools are hidden.
      tools.restrict({ allow: [] });
    }
  }

  enqueueTurn(task) {
    const next = this.turnQueue.then(task, task);
    this.turnQueue = next.then(() => undefined, () => undefined);
    return next;
  }

  async runTurn(text) {
    await this.ensureCommander();
    const agent = this.commanderHandle.agent;
    const session = agent.session;
    const beforeCount = session.snapshotEvents().length;
    agent.followup(createUserMessage(text));
    await agent.whenIdle();
    const events = session.snapshotEvents().slice(beforeCount);
    return summarizeTurn(events);
  }

  async chat(text, requestedMessageId) {
    const message = typeof text === 'string' ? text.trim() : '';
    if (message.length === 0) {
      throw new EchelonM0Error('invalid-message', 'Message text must not be empty.');
    }
    if (message.length > MAX_CHAT_CHARS) {
      throw new EchelonM0Error('message-too-long', `Message text is limited to ${MAX_CHAT_CHARS} characters.`);
    }
    let protagonistId;
    if (requestedMessageId === undefined || requestedMessageId === null) {
      protagonistId = randomUUID();
    } else if (
      typeof requestedMessageId !== 'string'
      || !MESSAGE_ID_RE.test(requestedMessageId)
    ) {
      throw new EchelonM0Error(
        'invalid-message-id',
        'The request "id" must be 1–128 letters, digits, or ._:- characters.',
      );
    } else {
      protagonistId = requestedMessageId;
    }
    await this.ensureStore();
    const protagonistMessage = {
      id: protagonistId,
      role: 'protagonist',
      text: message,
      at: Date.now(),
    };
    await this.domain.table('chat_messages').put(protagonistMessage.id, protagonistMessage);
    const result = await this.enqueueTurn(() => this.runTurn(message));
    if (result.failure !== null) {
      throw new EchelonM0Error('commander-turn-failed', result.failure);
    }
    if (result.reply.length === 0) {
      throw new EchelonM0Error('empty-reply', 'The Commander returned no assistant text.');
    }
    const commanderMessage = {
      id: randomUUID(),
      role: 'commander',
      text: result.reply,
      at: Date.now(),
      ...(result.toolNames.length > 0 ? { toolNames: result.toolNames } : {}),
      ...(result.usage !== undefined ? { usage: result.usage } : {}),
    };
    await this.domain.table('chat_messages').put(commanderMessage.id, commanderMessage);
    return {
      protagonistMessage,
      commanderMessage,
      toolNames: result.toolNames,
      usage: result.usage ?? null,
    };
  }

  async storeSelfTest(selfTest) {
    const domain = await this.ensureStore();
    await domain.global.set({
      ...domain.global.get(),
      lastSelfTest: selfTest,
    });
    await domain.table('kv').put('m0_selftest', {
      value: JSON.stringify({
        ok: selfTest.ok,
        at: selfTest.at,
        source: selfTest.source,
        toolNames: selfTest.toolNames,
        usage: selfTest.usage,
        error: selfTest.error,
        reply: selfTest.reply.slice(0, MAX_STORED_REPLY_CHARS),
      }),
      updatedAt: selfTest.at,
    });
  }

  async runSelfTest(source) {
    await this.ensureStore();
    this.activeSelfTests += 1;
    let result;
    let pingInvoked = false;
    try {
      result = await this.enqueueTurn(async () => {
        const pingBefore = this.pingInvocationCount;
        const turn = await this.runTurn(SELF_TEST_PROMPT);
        return { turn, pingInvoked: this.pingInvocationCount > pingBefore };
      });
      pingInvoked = result.pingInvoked;
      result = result.turn;
    } catch (error) {
      result = {
        reply: '',
        toolNames: [],
        failedToolNames: [],
        usage: undefined,
        failure: errorMessage(error),
      };
    } finally {
      this.activeSelfTests -= 1;
    }

    const toolNames = result.toolNames.includes(SELF_TEST_TOOL_NAME) || !pingInvoked
      ? result.toolNames
      : [...result.toolNames, SELF_TEST_TOOL_NAME];
    const toolFailed = result.failedToolNames.includes(SELF_TEST_TOOL_NAME);
    let error = result.failure;
    if (error === null) {
      if (!pingInvoked && !toolNames.includes(SELF_TEST_TOOL_NAME)) {
        error = `${SELF_TEST_TOOL_NAME} was not called`;
      } else if (toolFailed) {
        error = `${SELF_TEST_TOOL_NAME} returned an error`;
      } else if (result.reply.length === 0) {
        error = 'The Commander returned no assistant text';
      } else if (!result.reply.toLowerCase().includes('pong')) {
        error = 'The assistant reply did not include the tool output';
      }
    }
    const selfTest = {
      ok: error === null,
      at: Date.now(),
      source,
      reply: result.reply,
      toolNames,
      usage: result.usage ?? null,
      error,
    };
    await this.storeSelfTest(selfTest);
    return selfTest;
  }

  async getState() {
    await this.ensureStore();
    try {
      await this.ensureCommander();
    } catch (error) {
      this.commanderError = error;
    }
    const global = this.domain.global.get();
    const bootRecord = this.domain.table('kv').get('m0_boot') ?? null;
    const selfTestRecord = this.domain.table('kv').get('m0_selftest') ?? null;
    const messages = [...this.domain.table('chat_messages').entries()]
      .map(([, message]) => message)
      .sort((left, right) => {
        if (left.at !== right.at) return left.at - right.at;
        return left.id.localeCompare(right.id);
      })
      .slice(-MAX_RECENT_MESSAGES);
    const commander = this.commanderHandle === null
      ? {
          ok: false,
          error: this.commanderError === null ? 'Not initialized' : errorMessage(this.commanderError),
        }
      : {
          ok: true,
          sessionId: this.commanderInfo?.sessionId ?? this.commanderHandle.agent.session.id,
          status: this.commanderHandle.agent.status,
          model: this.commanderInfo?.model ?? null,
          presetId: this.commanderInfo?.presetId ?? null,
          createdFrom: this.commanderInfo?.createdFrom ?? null,
          cwd: this.commanderInfo?.cwd ?? null,
        };
    return {
      ok: true,
      at: Date.now(),
      plugin: {
        name: '@local/echelon',
        version: '0.1.0',
        milestone: 'M0',
      },
      storage: {
        ok: true,
        domain: DOMAIN_NAME,
        version: DOMAIN_VERSION,
        bootCount: global.bootCount,
        lastBootAt: global.lastBootAt,
        commanderSessionId: global.commanderSessionId,
        bootRecord: bootRecord === null ? null : bootRecord.value,
        selfTestRecord: selfTestRecord === null ? null : selfTestRecord.value,
      },
      commander,
      selfTest: {
        inProgress: this.activeSelfTests > 0,
        autoEnabled: this.autoSelfTestEnabled(),
        last: global.lastSelfTest ?? null,
      },
      messages,
      limits: {
        maxChatChars: MAX_CHAT_CHARS,
        recentMessages: MAX_RECENT_MESSAGES,
      },
    };
  }

  async dispose() {
    if (this.closed) return;
    this.closed = true;
    const handle = this.commanderHandle;
    this.commanderHandle = null;
    if (handle !== null) {
      try {
        handle.agent.cancel({ kind: 'disposed' });
      } catch (error) {
        this.warn(`agent cancel during dispose failed: ${errorMessage(error)}`);
      }
      try {
        await handle.dispose();
      } catch (error) {
        this.warn(`agent dispose failed: ${errorMessage(error)}`);
      }
    }
    const domain = this.domain;
    this.domain = null;
    if (domain !== null) {
      try {
        await domain.close();
      } catch (error) {
        this.warn(`storage close failed: ${errorMessage(error)}`);
      }
    }
  }
}
