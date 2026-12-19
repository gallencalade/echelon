import { EXECUTION_TALENTS } from './talents.js';
import { ROLE_IDS } from './roles.js';

export const DEFAULT_MAX_FANOUT = EXECUTION_TALENTS.length;
export const DEFAULT_MAX_DEPTH = 4;
export const DEFAULT_DEBATE_ROUNDS_PER_LEVEL = 4;

export const DEFAULT_STAGE_SEQUENCE = Object.freeze([
  Object.freeze({ id: 'S1', name: '预研分析' }),
  Object.freeze({ id: 'S2', name: '方案设计' }),
  Object.freeze({ id: 'S3', name: '编码研发' }),
  Object.freeze({ id: 'S4', name: '集成测试' }),
  Object.freeze({ id: 'S5', name: '复盘' }),
]);

export const DEFAULT_REVIEW_POLICY = Object.freeze({
  structuralChecksRequired: true,
  levels: Object.freeze({
    L1: Object.freeze({ enabled: true, rounds: 'until-zero' }),
    L2: Object.freeze({ enabled: true, rounds: 4 }),
    L3: Object.freeze({ enabled: false, rounds: 0 }),
    L4: Object.freeze({ enabled: false, rounds: 0 }),
    [ROLE_IDS.ADMINISTRATOR]: Object.freeze({ enabled: true, rounds: 'until-zero' }),
  }),
});

export const DEFAULT_RETROSPECTIVE_POLICY = Object.freeze({
  levels: Object.freeze(['L1', ROLE_IDS.ADMINISTRATOR]),
});
