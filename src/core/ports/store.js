/**
 * State-facing port owned by the Echelon core. The DSH adapter currently
 * implements it with storageDomain; standalone deployments can implement the
 * same contract with another durable store.
 *
 * @typedef {'protagonist' | 'commander'} ChatRole
 *
 * @typedef {object} TokenUsage
 * @property {number} inputTokens
 * @property {number} outputTokens
 * @property {number} cacheReadTokens
 * @property {number} cacheWriteTokens
 * @property {number} reasoningTokens
 * @property {number} totalTokens
 *
 * @typedef {object} ChatMessage
 * @property {string} id
 * @property {ChatRole} role
 * @property {string} text
 * @property {number} at
 * @property {string[]} [toolNames]
 * @property {TokenUsage} [usage]
 *
 * @typedef {object} SelfTestResult
 * @property {boolean} ok
 * @property {number} at
 * @property {'auto' | 'manual'} source
 * @property {string} reply
 * @property {string[]} toolNames
 * @property {TokenUsage | null} usage
 * @property {string | null} error
 *
 * @typedef {object} StoreDescription
 * @property {boolean} ok
 * @property {string} domain
 * @property {number} version
 * @property {number} bootCount
 * @property {number} lastBootAt
 * @property {string | null} commanderSessionId
 * @property {string | null} bootRecord
 * @property {string | null} selfTestRecord
 *
 * @typedef {object} StorePort
 * @property {() => Promise<void>} open
 * @property {() => Promise<void>} close
 * @property {() => Promise<{ sessionId: string | null }>} readCommanderState
 * @property {(sessionId: string) => Promise<void>} writeCommanderSession
 * @property {() => Promise<SelfTestResult | null>} readLastSelfTest
 * @property {(result: SelfTestResult) => Promise<void>} writeLastSelfTest
 * @property {(message: ChatMessage) => Promise<void>} appendMessage
 * @property {(limit: number) => Promise<ChatMessage[]>} listRecentMessages
 * @property {() => Promise<StoreDescription>} describe
 */

export const STORE_PORT_VERSION = 1;

/**
 * @param {StorePort} port
 * @returns {StorePort}
 */
export function assertStorePort(port) {
  if (port === null || typeof port !== 'object') {
    throw new TypeError('EchelonCore requires a store port object.');
  }
  const methods = [
    'open',
    'close',
    'readCommanderState',
    'writeCommanderSession',
    'readLastSelfTest',
    'writeLastSelfTest',
    'appendMessage',
    'listRecentMessages',
    'describe',
  ];
  for (const method of methods) {
    if (typeof port[method] !== 'function') {
      throw new TypeError(`EchelonCore store port is missing method: ${method}`);
    }
  }
  return port;
}
