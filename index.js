import { EchelonM0Error, EchelonM0Service } from './src/host/m0-service.js';

export const inject = [
  'connection',
  'storageDomain',
  'agents',
  'agentPresets',
  'agentDefaultModel',
  'workingDirectory',
];

const STATE_PATH = '/api/echelon/state';
const CHAT_PATH = '/api/echelon/chat';
const SELF_TEST_PATH = '/api/echelon/self-test';

function logError(ctx, scope, error) {
  const message = error instanceof Error ? error.message : String(error);
  try {
    ctx.logger?.warn?.(`echelon: ${scope}: ${message}`);
  } catch {
    // Logging is best-effort.
  }
}

function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function statusForError(error) {
  if (error instanceof EchelonM0Error) {
    if (
      error.code === 'invalid-body'
      || error.code === 'invalid-message'
      || error.code === 'invalid-message-id'
      || error.code === 'message-too-long'
    ) return 400;
    if (error.code === 'commander-turn-failed' || error.code === 'empty-reply') return 502;
    if (error.code === 'service-closed' || error.code === 'model-default-missing') return 503;
  }
  return 500;
}

function errorResponse(error) {
  return jsonResponse({
    error: {
      code: error instanceof EchelonM0Error ? error.code : 'm0-internal-error',
      message: error instanceof Error ? error.message : String(error),
    },
  }, statusForError(error));
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    throw new EchelonM0Error('invalid-body', 'The request body must be valid JSON.');
  }
}

async function handleState(service) {
  return jsonResponse(await service.getState());
}

async function handleChat(service, request) {
  const body = await readJsonBody(request);
  if (body === null || typeof body !== 'object' || typeof body.text !== 'string') {
    throw new EchelonM0Error('invalid-message', 'The request body must contain a string "text" field.');
  }
  const result = await service.chat(body.text, body.id);
  return jsonResponse({ ok: true, ...result });
}

async function handleSelfTest(service) {
  const selfTest = await service.runSelfTest('manual');
  return jsonResponse({ ok: true, selfTest });
}

/**
 * Host half of the M0 spike. Registers three protagonist-only Connection Fetch
 * routes and starts the storage/commander initialization in the background.
 */
export function apply(ctx, config) {
  const service = new EchelonM0Service(ctx, config);
  ctx.effect(() => () => service.dispose(), 'echelon: M0 service');

  ctx.effect(() => ctx.connection.fetch.register({
    path: STATE_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        return await handleState(service);
      } catch (error) {
        logError(ctx, 'state route', error);
        return errorResponse(error);
      }
    },
  }), 'echelon: M0 state route');

  ctx.effect(() => ctx.connection.fetch.register({
    path: CHAT_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        return await handleChat(service, request);
      } catch (error) {
        logError(ctx, 'chat route', error);
        return errorResponse(error);
      }
    },
  }), 'echelon: M0 chat route');

  ctx.effect(() => ctx.connection.fetch.register({
    path: SELF_TEST_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async () => {
      try {
        return await handleSelfTest(service);
      } catch (error) {
        logError(ctx, 'self-test route', error);
        return errorResponse(error);
      }
    },
  }), 'echelon: M0 self-test route');

  void service.start();
}
