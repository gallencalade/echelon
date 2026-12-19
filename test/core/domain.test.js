import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_MAX_DEPTH,
  DEFAULT_MAX_FANOUT,
  DEFAULT_REVIEW_POLICY,
  DEFAULT_STAGE_SEQUENCE,
  EXECUTION_TALENTS,
  ROLE_IDS,
  ROLES,
  SUPERVISION_TALENTS,
  TALENT_BY_ID,
  TALENTS,
} from '../../src/core/index.js';

test('Echelon exposes seven execution talents and three supervision talents', () => {
  assert.deepEqual(
    EXECUTION_TALENTS.map((talent) => talent.id),
    [
      'code',
      'empirical-insight',
      'abstract-modeling',
      'visual-aesthetics',
      'literary-writing',
      'planning-coordination',
      'language-communication',
    ],
  );
  assert.deepEqual(
    SUPERVISION_TALENTS.map((talent) => talent.id),
    ['principle', 'consistency', 'completeness'],
  );
  assert.equal(TALENTS.length, 10);
  assert.equal(Object.isFrozen(EXECUTION_TALENTS), true);
  assert.equal(Object.isFrozen(SUPERVISION_TALENTS), true);
});

test('self-consistency is a consistency subcheck, not a separate talent', () => {
  assert.equal(TALENT_BY_ID['self-consistency'], undefined);
  assert.equal(TALENT_BY_ID['semantic-blind-review'], undefined);
  assert.deepEqual(TALENT_BY_ID.consistency.subchecks, [
    'internal-self-consistency',
    'cross-location-consistency',
  ]);
});

test('organization defaults stay in the Echelon domain layer', () => {
  assert.equal(DEFAULT_MAX_FANOUT, 7);
  assert.equal(DEFAULT_MAX_DEPTH, 4);
  assert.deepEqual(DEFAULT_STAGE_SEQUENCE.map((stage) => stage.id), ['S1', 'S2', 'S3', 'S4', 'S5']);
  assert.equal(DEFAULT_REVIEW_POLICY.structuralChecksRequired, true);
  assert.equal(DEFAULT_REVIEW_POLICY.levels.L1.enabled, true);
  assert.equal(DEFAULT_REVIEW_POLICY.levels.L2.enabled, true);
  assert.equal(DEFAULT_REVIEW_POLICY.levels.L3.enabled, false);
  assert.equal(DEFAULT_REVIEW_POLICY.levels.L4.enabled, false);
  assert.equal(DEFAULT_REVIEW_POLICY.levels.administrator.enabled, true);
  assert.equal(ROLES.length, 5);
  assert.equal(ROLE_IDS.INSPECTOR, 'inspector');
});
