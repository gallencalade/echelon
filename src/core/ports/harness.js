/**
 * Harness-facing port. The core owns role/talent rules and orchestration;
 * a harness adapter only runs an agent session with the supplied
 * instructions, model, and tools.
 *
 * @typedef {object} ModelRef
 * @property {string} provider
 * @property {string} model
 * @property {string} [reasoningEffort]
 *
 * @typedef {object} ToolSpec
 * @property {string} name
 * @property {string} description
 * @property {object} parameters
 * @property {(args: unknown) => string | Promise<string>} execute
 *
 * @typedef {object} TurnResult
 * @property {string} reply
 * @property {string[]} toolNames
 * @property {string[]} failedToolNames
 * @property {object | null | undefined} usage
 * @property {string | null} failure
 *
 * @typedef {object} OpenCommanderSessionInput
 * @property {string | null} [sessionId]
 * @property {ModelRef} model
 * @property {string} instructions
 * @property {ToolSpec[]} tools
 * @property {boolean} [restrictNativeTools]
 *
 * @typedef {object} CommanderSessionHandle
 * @property {string} sessionId
 * @property {'created' | 'resumed'} createdFrom
 * @property {ModelRef} model
 * @property {Record<string, unknown>} [metadata]
 * @property {() => string | null} [getStatus]
 * @property {(text: string) => Promise<TurnResult>} runTurn
 * @property {() => Promise<void>} dispose
 *
 * @typedef {object} HarnessPort
 * @property {() => ModelRef | null | Promise<ModelRef | null>} resolveDefaultModel
 * @property {(input: OpenCommanderSessionInput) => Promise<CommanderSessionHandle>} openCommanderSession
 */

export const HARNESS_PORT_VERSION = 1;

/**
 * @param {HarnessPort} port
 * @returns {HarnessPort}
 */
export function assertHarnessPort(port) {
  if (port === null || typeof port !== 'object') {
    throw new TypeError('EchelonCore requires a harness port object.');
  }
  for (const method of ['resolveDefaultModel', 'openCommanderSession']) {
    if (typeof port[method] !== 'function') {
      throw new TypeError(`EchelonCore harness port is missing method: ${method}`);
    }
  }
  return port;
}
