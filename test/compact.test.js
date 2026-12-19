import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactTrace, cloudIdOf } from '../src/compact.js';

const ref = (key) => ({ key, title: `T ${key}`, url: `https://x/browse/${key}`, statusCategory: 'done' });
const trace = {
  version: { id: '1', name: 'GlucoFlow 2.3' },
  projectKey: 'GF',
  score: 75,
  ready: false,
  counts: { requirements: 60, blockers: 1, warnings: 0 },
  gaps: [{ rule: 'G1', severity: 'blocker', issueKey: 'GF-1', message: 'GF-1 has no linked test', url: 'u' }],
  rows: Array.from({ length: 60 }, (_, i) => ({
    requirement: ref(`GF-${i + 1}`),
    risks: [],
    designs: [{ title: 'Design', url: 'https://x/wiki/1' }],
    tests: [{ ...ref('GF-900'), passed: true }],
    changes: [ref('GF-800')],
    gapRules: i === 0 ? ['G1'] : [],
  })),
  generatedAt: '2026-12-19T00:00:00.000Z',
};

test('rows become key lists and are capped at 50 with a note', () => {
  const c = compactTrace(trace);
  assert.equal(c.rows.length, 50);
  assert.deepEqual(c.rows[0], { requirement: 'GF-1', title: 'T GF-1', tests: ['GF-900 (passed)'], risks: [], designs: ['Design'], changes: ['GF-800'], gaps: ['G1'] });
  assert.match(c.note, /50 of 60/);
  assert.equal(c.verdict, 'Not ready to release');
  assert.equal(c.gaps[0].message, 'GF-1 has no linked test');
});

test('cloudId comes from context or from the installation ARI', () => {
  assert.equal(cloudIdOf({ cloudId: 'abc' }), 'abc');
  assert.equal(cloudIdOf({ installContext: 'ari:cloud:jira::site/d343f19a' }), 'd343f19a');
});

test('gaps are capped at 50 for agents, with the total kept', () => {
  const many = { ...trace, gaps: Array.from({ length: 70 }, (_, i) => ({ rule: 'G4', severity: 'warning', issueKey: `GF-${i}`, message: 'm' })) };
  const c = compactTrace(many);
  assert.equal(c.gaps.length, 50);
  assert.match(c.gapsNote, /50 of 70/);
});
