import { DOMAIN_NAME, DOMAIN_VERSION, domainSpec } from './store-schema.js';

const MAX_STORED_REPLY_CHARS = 4000;

/**
 * DSH storageDomain implementation of the Echelon core store port.
 * The persisted shape remains compatible with the original Echelon M0 domain.
 */
export function createDshStore(ctx) {
  let domain = null;
  let openPromise = null;
  let closed = false;

  function open() {
    if (domain !== null) return Promise.resolve();
    if (openPromise !== null) return openPromise;
    if (closed) return Promise.reject(new Error('The DSH store adapter is closed.'));
    const pending = (async () => {
      const nextDomain = await ctx.storageDomain.open(domainSpec);
      try {
        const current = nextDomain.global.get();
        const now = Date.now();
        const nextGlobal = {
          ...current,
          bootCount: (typeof current.bootCount === 'number' ? current.bootCount : 0) + 1,
          lastBootAt: now,
        };
        await nextDomain.global.set(nextGlobal);
        await nextDomain.table('kv').put('m0_boot', {
          value: JSON.stringify({
            bootCount: nextGlobal.bootCount,
            at: now,
            commanderSessionId: nextGlobal.commanderSessionId,
          }),
          updatedAt: now,
        });
        domain = nextDomain;
      } catch (error) {
        await nextDomain.close().catch(() => {});
        throw error;
      }
    })();
    openPromise = pending;
    pending.catch(() => {
      if (openPromise === pending) openPromise = null;
    });
    return pending;
  }

  async function activeDomain() {
    await open();
    return domain;
  }

  return {
    open,

    async close() {
      if (closed) return;
      closed = true;
      const current = domain;
      domain = null;
      openPromise = null;
      if (current !== null) {
        await current.close();
      }
    },

    async readCommanderState() {
      const d = await activeDomain();
      return { sessionId: d.global.get().commanderSessionId ?? null };
    },

    async writeCommanderSession(sessionId) {
      const d = await activeDomain();
      await d.global.set({
        ...d.global.get(),
        commanderSessionId: sessionId,
      });
    },

    async readLastSelfTest() {
      const d = await activeDomain();
      return d.global.get().lastSelfTest ?? null;
    },

    async writeLastSelfTest(selfTest) {
      const d = await activeDomain();
      await d.global.set({
        ...d.global.get(),
        lastSelfTest: selfTest,
      });
      const reply = typeof selfTest.reply === 'string' ? selfTest.reply : '';
      await d.table('kv').put('m0_selftest', {
        value: JSON.stringify({
          ok: selfTest.ok,
          at: selfTest.at,
          source: selfTest.source,
          toolNames: selfTest.toolNames,
          usage: selfTest.usage,
          error: selfTest.error,
          reply: reply.slice(0, MAX_STORED_REPLY_CHARS),
        }),
        updatedAt: selfTest.at,
      });
    },

    async appendMessage(message) {
      const d = await activeDomain();
      await d.table('chat_messages').put(message.id, message);
    },

    async listRecentMessages(limit) {
      const d = await activeDomain();
      if (limit <= 0) return [];
      return [...d.table('chat_messages').entries()]
        .map(([, message]) => message)
        .sort((left, right) => {
          if (left.at !== right.at) return left.at - right.at;
          return left.id.localeCompare(right.id);
        })
        .slice(-limit);
    },

    async describe() {
      const d = await activeDomain();
      const current = d.global.get();
      const bootRecord = d.table('kv').get('m0_boot') ?? null;
      const selfTestRecord = d.table('kv').get('m0_selftest') ?? null;
      return {
        ok: true,
        domain: DOMAIN_NAME,
        version: DOMAIN_VERSION,
        bootCount: current.bootCount,
        lastBootAt: current.lastBootAt,
        commanderSessionId: current.commanderSessionId,
        bootRecord: bootRecord === null ? null : bootRecord.value,
        selfTestRecord: selfTestRecord === null ? null : selfTestRecord.value,
      };
    },
  };
}
