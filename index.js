import { registerDshFrontend } from './src/adapters/dsh/frontend.js';
import { createDshHarness } from './src/adapters/dsh/harness.js';
import { createDshStore } from './src/adapters/dsh/store.js';
import { EchelonCore } from './src/core/index.js';

export const inject = [
  'connection',
  'storageDomain',
  'agents',
  'agentPresets',
  'agentDefaultModel',
  'workingDirectory',
];

/**
 * DSH bundle entry: compose the Echelon core with DSH implementations of its
 * store, harness, and frontend ports. All role/talent/orchestration rules live
 * in src/core; this file only wires DSH adapters together.
 */
export function apply(ctx, config) {
  const store = createDshStore(ctx);
  const harness = createDshHarness(ctx);
  const core = new EchelonCore({
    store,
    harness,
    autoSelfTest: config?.m0?.autoSelfTest ?? config?.autoSelfTest,
    logger: ctx.logger,
  });
  ctx.effect(() => () => core.dispose(), 'echelon: core service');
  registerDshFrontend(ctx, { core, store });
  void core.start();
}
