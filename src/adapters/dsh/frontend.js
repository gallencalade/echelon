import { EchelonError, errorMessage } from '../../core/errors.js';

const STATE_PATH = '/api/echelon/state';
const CHAT_PATH = '/api/echelon/chat';
const SELF_TEST_PATH = '/api/echelon/self-test';

const DEFAULT_PRODUCT = Object.freeze({
  name: '@local/echelon',
  version: '0.1.0',
  milestone: 'M0',
});

function logError(ctx, scope, error) {
  try {
    ctx.logger?.warn?.(`echelon: ${scope}: ${errorMessage(error)}`);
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
  if (error instanceof EchelonError) {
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
      code: error instanceof EchelonError ? error.code : 'core-internal-error',
      message: errorMessage(error),
    },
  }, statusForError(error));
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    throw new EchelonError('invalid-body', 'The request body must be valid JSON.');
  }
}

async function handleState(core, store, product) {
  const [state, storage] = await Promise.all([core.getState(), store.describe()]);
  return jsonResponse({
    ...state,
    plugin: product,
    storage,
  });
}

async function handleChat(core, request) {
  const body = await readJsonBody(request);
  if (body === null || typeof body !== 'object' || typeof body.text !== 'string') {
    throw new EchelonError('invalid-message', 'The request body must contain a string "text" field.');
  }
  const result = await core.chat(body.text, body.id);
  return jsonResponse({ ok: true, ...result });
}

async function handleSelfTest(core) {
  const selfTest = await core.runSelfTest('manual');
  return jsonResponse({ ok: true, selfTest });
}

/**
 * Registers the authenticated DSH Connection Fetch routes for the Echelon
 * frontend. All business handling is delegated to the core; this adapter only
 * translates HTTP, authentication-scoped routing, and response shape.
 */
export function registerDshFrontend(ctx, { core, store, product = DEFAULT_PRODUCT }) {
  ctx.effect(() => ctx.connection.fetch.register({
    path: STATE_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async () => {
      try {
        return await handleState(core, store, product);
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
        return await handleChat(core, request);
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
        return await handleSelfTest(core);
      } catch (error) {
        logError(ctx, 'self-test route', error);
        return errorResponse(error);
      }
    },
  }), 'echelon: M0 self-test route');
}
