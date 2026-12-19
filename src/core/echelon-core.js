import { randomUUID } from 'node:crypto';
import {
  COMMANDER_M0_SYSTEM_PROMPT,
  SELF_TEST_PROMPT,
  SELF_TEST_TOOL_NAME,
  createSelfTestTool,
} from './diagnostics/m0-commander.js';
import { EchelonError, errorMessage } from './errors.js';
import { assertHarnessPort } from './ports/harness.js';
import { assertStorePort } from './ports/store.js';

export const MAX_CHAT_CHARS = 12000;
export const MAX_RECENT_MESSAGES = 60;
const MESSAGE_ID_RE = /^[A-Za-z0-9._:-]{1,128}$/;

function arrayOrEmpty(value) {
  return Array.isArray(value) ? value : [];
}

function failureOrNull(value) {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Harness/frontend-independent Echelon core.
 *
 * This first vertical slice provides the persistent Commander conversation and
 * the M0 diagnostic self-test. DSH-specific agent, storage, and HTTP details
 * live behind injected ports.
 */
export class EchelonCore {
  constructor({ harness, store, autoSelfTest, logger } = {}) {
    this.harness = assertHarnessPort(harness);
    this.store = assertStorePort(store);
    this.autoSelfTest = autoSelfTest;
    this.logger = logger ?? null;

    this.storeReady = false;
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
      this.logger?.warn?.(`echelon: ${message}`);
    } catch {
      // Logging must not break the core.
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
    if (this.closed || !this.storeReady) return;
    if ((await this.store.readLastSelfTest()) !== null) return;
    this.autoSelfTestPromise = this.runSelfTest('auto').catch((error) => {
      this.warn(`automatic self-test failed: ${errorMessage(error)}`);
    });
  }

  autoSelfTestEnabled() {
    return this.autoSelfTest !== false;
  }

  ensureStore() {
    if (this.storeReady) return Promise.resolve();
    if (this.storePromise !== null) return this.storePromise;
    if (this.closed) {
      return Promise.reject(new EchelonError('service-closed', 'The Echelon core service is closed.'));
    }
    const pending = Promise.resolve(this.store.open()).then(() => {
      this.storeReady = true;
    });
    this.storePromise = pending;
    pending.catch(() => {
      if (this.storePromise === pending) this.storePromise = null;
    });
    return pending;
  }

  async resolveDefaultModel() {
    const selection = await this.harness.resolveDefaultModel();
    if (!selection || typeof selection.provider !== 'string' || typeof selection.model !== 'string') {
      throw new EchelonError(
        'model-default-missing',
        'No default model selection is available from the active harness. Configure a default model and retry.',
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
    if (this.closed) {
      throw new EchelonError('service-closed', 'The Echelon core service is closed.');
    }
    await this.ensureStore();
    const { sessionId: existingSessionId } = await this.store.readCommanderState();
    const selection = await this.resolveDefaultModel();
    const handle = await this.harness.openCommanderSession({
      sessionId: existingSessionId,
      model: selection,
      instructions: COMMANDER_M0_SYSTEM_PROMPT,
      tools: [
        createSelfTestTool(() => {
          this.pingInvocationCount += 1;
        }),
      ],
      restrictNativeTools: true,
    });
    if (!handle || typeof handle.sessionId !== 'string' || handle.sessionId.length === 0) {
      throw new Error('The active harness did not return a valid commander session.');
    }
    if (typeof handle.runTurn !== 'function' || typeof handle.dispose !== 'function') {
      if (typeof handle.dispose === 'function') {
        try {
          await handle.dispose();
        } catch {
          // Preserve the incomplete-handle error.
        }
      }
      throw new Error('The active harness returned an incomplete commander session handle.');
    }

    try {
      if (
        existingSessionId === null
        || existingSessionId === undefined
        || handle.createdFrom === 'created'
        || handle.sessionId !== existingSessionId
      ) {
        await this.store.writeCommanderSession(handle.sessionId);
      }
    } catch (error) {
      try {
        await handle.dispose();
      } catch {
        // Preserve the original persistence error.
      }
      throw error;
    }

    this.commanderHandle = handle;
    this.commanderError = null;
    this.commanderInfo = {
      sessionId: handle.sessionId,
      createdFrom: handle.createdFrom ?? 'created',
      model: handle.model ?? selection,
      metadata: handle.metadata ?? {},
    };
    return handle;
  }

  enqueueTurn(task) {
    const next = this.turnQueue.then(task, task);
    this.turnQueue = next.then(() => undefined, () => undefined);
    return next;
  }

  async runTurn(text) {
    const handle = await this.ensureCommander();
    return handle.runTurn(text);
  }

  async chat(text, requestedMessageId) {
    const message = typeof text === 'string' ? text.trim() : '';
    if (message.length === 0) {
      throw new EchelonError('invalid-message', 'Message text must not be empty.');
    }
    if (message.length > MAX_CHAT_CHARS) {
      throw new EchelonError('message-too-long', `Message text is limited to ${MAX_CHAT_CHARS} characters.`);
    }
    let protagonistId;
    if (requestedMessageId === undefined || requestedMessageId === null) {
      protagonistId = randomUUID();
    } else if (
      typeof requestedMessageId !== 'string'
      || !MESSAGE_ID_RE.test(requestedMessageId)
    ) {
      throw new EchelonError(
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
    await this.store.appendMessage(protagonistMessage);
    const result = await this.enqueueTurn(() => this.runTurn(message));
    const failure = failureOrNull(result?.failure);
    if (failure !== null) {
      throw new EchelonError('commander-turn-failed', failure);
    }
    const reply = typeof result?.reply === 'string' ? result.reply : '';
    if (reply.length === 0) {
      throw new EchelonError('empty-reply', 'The Commander returned no assistant text.');
    }
    const toolNames = arrayOrEmpty(result?.toolNames);
    const commanderMessage = {
      id: randomUUID(),
      role: 'commander',
      text: reply,
      at: Date.now(),
      ...(toolNames.length > 0 ? { toolNames } : {}),
      ...(result?.usage !== undefined && result?.usage !== null ? { usage: result.usage } : {}),
    };
    await this.store.appendMessage(commanderMessage);
    return {
      protagonistMessage,
      commanderMessage,
      toolNames,
      usage: result?.usage ?? null,
    };
  }

  async storeSelfTest(selfTest) {
    await this.ensureStore();
    await this.store.writeLastSelfTest(selfTest);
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

    const toolNames = arrayOrEmpty(result?.toolNames);
    const failedToolNames = arrayOrEmpty(result?.failedToolNames);
    const reply = typeof result?.reply === 'string' ? result.reply : '';
    const normalizedToolNames = toolNames.includes(SELF_TEST_TOOL_NAME) || !pingInvoked
      ? toolNames
      : [...toolNames, SELF_TEST_TOOL_NAME];
    const toolFailed = failedToolNames.includes(SELF_TEST_TOOL_NAME);
    let error = failureOrNull(result?.failure);
    if (error === null) {
      if (!pingInvoked && !normalizedToolNames.includes(SELF_TEST_TOOL_NAME)) {
        error = `${SELF_TEST_TOOL_NAME} was not called`;
      } else if (toolFailed) {
        error = `${SELF_TEST_TOOL_NAME} returned an error`;
      } else if (reply.length === 0) {
        error = 'The Commander returned no assistant text';
      } else if (!reply.toLowerCase().includes('pong')) {
        error = 'The assistant reply did not include the tool output';
      }
    }
    const selfTest = {
      ok: error === null,
      at: Date.now(),
      source,
      reply,
      toolNames: normalizedToolNames,
      usage: result?.usage ?? null,
      error,
    };
    await this.storeSelfTest(selfTest);
    return selfTest;
  }

  commanderStatus(handle) {
    if (typeof handle.getStatus !== 'function') return null;
    try {
      return handle.getStatus();
    } catch {
      return null;
    }
  }

  async getState() {
    await this.ensureStore();
    try {
      await this.ensureCommander();
    } catch (error) {
      this.commanderError = error;
    }
    const lastSelfTest = (await this.store.readLastSelfTest()) ?? null;
    const messages = await this.store.listRecentMessages(MAX_RECENT_MESSAGES);
    const handle = this.commanderHandle;
    const info = this.commanderInfo ?? {};
    const commander = handle === null
      ? {
          ok: false,
          error: this.commanderError === null ? 'Not initialized' : errorMessage(this.commanderError),
        }
      : {
          ...(info.metadata ?? {}),
          ok: true,
          sessionId: info.sessionId ?? handle.sessionId,
          status: this.commanderStatus(handle),
          model: info.model ?? handle.model ?? null,
          createdFrom: info.createdFrom ?? handle.createdFrom ?? null,
        };
    return {
      ok: true,
      at: Date.now(),
      commander,
      selfTest: {
        inProgress: this.activeSelfTests > 0,
        autoEnabled: this.autoSelfTestEnabled(),
        last: lastSelfTest,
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
    this.commanderPromise = null;
    this.commanderInfo = null;
    if (handle !== null) {
      try {
        await handle.dispose();
      } catch (error) {
        this.warn(`commander session dispose failed: ${errorMessage(error)}`);
      }
    }
    if (this.storeReady) {
      this.storeReady = false;
      try {
        await this.store.close();
      } catch (error) {
        this.warn(`store close failed: ${errorMessage(error)}`);
      }
    }
  }
}
