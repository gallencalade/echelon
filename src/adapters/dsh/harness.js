import { randomUUID } from 'node:crypto';

const COMMANDER_SECTION_NAME = 'echelon:m0_commander';
const COMMANDER_SECTION_ORDER = 10;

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

function toDshTool(toolSpec) {
  if (!toolSpec || typeof toolSpec.name !== 'string' || typeof toolSpec.execute !== 'function') {
    throw new TypeError('Invalid harness-neutral tool spec.');
  }
  return {
    name: toolSpec.name,
    description: typeof toolSpec.description === 'string' ? toolSpec.description : '',
    parameters: toolSpec.parameters ?? { type: 'object', properties: {} },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: String(value) }],
    },
    execute(args) {
      return toolSpec.execute(args);
    },
  };
}

/**
 * DSH implementation of the Echelon harness port.
 * The adapter owns DSH-specific agent/preset/prompt/tool setup.
 */
export function createDshHarness(ctx) {
  function warn(message) {
    try {
      ctx.logger?.warn?.(`echelon: ${message}`);
    } catch {
      // Logging must not break the harness adapter.
    }
  }

  return {
    resolveDefaultModel() {
      const selection = ctx.agentDefaultModel?.currentSelection?.();
      if (!selection || typeof selection.provider !== 'string' || typeof selection.model !== 'string') {
        return null;
      }
      const result = { provider: selection.provider, model: selection.model };
      if (typeof selection.reasoningEffort === 'string' && selection.reasoningEffort.length > 0) {
        result.reasoningEffort = selection.reasoningEffort;
      }
      return result;
    },

    async openCommanderSession(input) {
      const requestedSessionId = typeof input?.sessionId === 'string' && input.sessionId.length > 0
        ? input.sessionId
        : null;
      const model = input.model;
      const instructions = typeof input.instructions === 'string' ? input.instructions : '';
      const toolSpecs = Array.isArray(input.tools) ? input.tools : [];
      const restrictNativeTools = input.restrictNativeTools !== false;

      const preset = await ctx.agentPresets.resolve();
      const presetId = preset.id;
      const setup = async (agentCtx, agent) => {
        const headerPreset = agent?.session?.header?.agentPreset;
        const effectivePresetId = typeof headerPreset === 'string' && headerPreset.length > 0
          ? headerPreset
          : presetId;
        await ctx.agentPresets.mount(agentCtx, effectivePresetId);

        if (instructions.length > 0) {
          const systemPrompt = agentCtx.systemPrompt;
          if (systemPrompt === null || systemPrompt === undefined || typeof systemPrompt.section !== 'function') {
            throw new Error('agent scope does not expose systemPrompt.section');
          }
          systemPrompt.section({
            name: COMMANDER_SECTION_NAME,
            order: COMMANDER_SECTION_ORDER,
            text: instructions,
          });
        }

        const tools = agentCtx.tools;
        if (toolSpecs.length > 0) {
          if (tools === null || tools === undefined || typeof tools.register !== 'function') {
            throw new Error('agent scope does not expose tools.register');
          }
          for (const toolSpec of toolSpecs) {
            tools.register(toDshTool(toolSpec));
          }
        }
        if (restrictNativeTools && tools !== null && tools !== undefined && typeof tools.restrict === 'function') {
          tools.restrict({ allow: [] });
        }
      };

      let handle = null;
      let createdFrom = 'created';
      if (requestedSessionId !== null) {
        try {
          handle = await ctx.agents.resume({
            resumeSessionId: requestedSessionId,
            agentOptions: model,
            setup,
          });
          createdFrom = 'resumed';
        } catch (error) {
          warn(`could not resume commander session ${requestedSessionId}: ${errorMessage(error)}`);
        }
      }
      if (handle === null) {
        const sessionId = `session-${randomUUID()}`;
        const cwd = ctx.workingDirectory?.defaultDirectory ?? null;
        handle = await ctx.agents.create({
          sessionId,
          agentOptions: model,
          meta: {
            cwd,
            agentPreset: presetId,
          },
          setup,
        });
      }

      const session = handle.agent.session;
      const sessionId = session?.id;
      if (typeof sessionId !== 'string' || sessionId.length === 0) {
        throw new Error('DSH returned a commander session without an id.');
      }

      return {
        sessionId,
        createdFrom,
        model,
        metadata: {
          presetId: session?.header?.agentPreset ?? presetId,
          cwd: session?.header?.cwd ?? ctx.workingDirectory?.defaultDirectory ?? null,
        },
        getStatus() {
          return typeof handle.agent.status === 'string' ? handle.agent.status : null;
        },
        async runTurn(text) {
          const beforeCount = session.snapshotEvents().length;
          handle.agent.followup(createUserMessage(text));
          await handle.agent.whenIdle();
          const events = session.snapshotEvents().slice(beforeCount);
          return summarizeTurn(events);
        },
        async dispose() {
          try {
            handle.agent.cancel({ kind: 'disposed' });
          } catch (error) {
            warn(`commander agent cancel during dispose failed: ${errorMessage(error)}`);
          }
          try {
            await handle.dispose();
          } catch (error) {
            warn(`commander agent dispose failed: ${errorMessage(error)}`);
          }
        },
      };
    },
  };
}
