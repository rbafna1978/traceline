import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrace } from '../src/engine/trace.js';
import { glucoflow, glucoRoleMap } from './fixtures/glucoflow.js';

const result = buildTrace(glucoflow, glucoRoleMap);
const gapsFor = (rule) => result.gaps.filter((g) => g.rule === rule).map((g) => g.issueKey).sort();
const row = (key) => result.rows.find((r) => r.requirement.key === key);

test('score, readiness and counts', () => {
  assert.equal(result.score, 75);
  assert.equal(result.ready, false);
  assert.deepEqual(result.counts, { requirements: 12, blockers: 4, warnings: 5 });
  assert.equal(result.prsAvailable, true);
});

test('G1 flags requirements without a test, and a test reached only through a risk does not count', () => {
  assert.deepEqual(gapsFor('G1'), ['GF-10', 'GF-12']);
  const g = result.gaps.find((x) => x.issueKey === 'GF-10');
  assert.equal(g.severity, 'blocker');
  assert.equal(g.message, 'GF-10 has no linked test');
});

test('G2 flags a requirement whose test has not passed', () => {
  const g = result.gaps.find((x) => x.rule === 'G2');
  assert.deepEqual([g.issueKey, g.severity, g.message], ['GF-11', 'blocker', 'GF-11 has tests that have not passed: GF-31']);
});

test('G3 flags an in-release risk with no requirement, ignoring out-of-release risks', () => {
  const g = result.gaps.filter((x) => x.rule === 'G3');
  assert.equal(g.length, 1);
  assert.deepEqual([g[0].issueKey, g[0].severity, g[0].message], ['GF-43', 'blocker', 'Risk GF-43 has no mitigating requirement']);
});

test('G4 flags a requirement with no design document as a warning', () => {
  const g = result.gaps.find((x) => x.rule === 'G4');
  assert.deepEqual([g.issueKey, g.severity, g.message], ['GF-8', 'warning', 'GF-8 has no linked design document']);
});

test('G5 flags in-release changes not traced to a requirement', () => {
  assert.deepEqual(gapsFor('G5'), ['GF-63', 'GF-64']);
  assert.equal(result.gaps.find((x) => x.rule === 'G5').message, 'GF-63 is in the release but not traced to a requirement');
});

test('G6 flags a requirement that is not done', () => {
  const g = result.gaps.find((x) => x.rule === 'G6');
  assert.deepEqual([g.issueKey, g.severity, g.message], ['GF-9', 'warning', 'GF-9 is not done']);
});

test('G7 flags a merged PR with no requirement', () => {
  const g = result.gaps.find((x) => x.rule === 'G7');
  assert.deepEqual([g.issueKey, g.severity, g.message], ['GF-64', 'warning', 'GF-64 has a merged pull request but no linked requirement']);
});

test('a child issue counts as a change and its test rolls up to the parent requirement', () => {
  const r = row('GF-1');
  assert.deepEqual(r.changes.map((c) => c.key), ['GF-61']);
  assert.deepEqual(r.tests.map((t) => [t.key, t.passed]), [['GF-21', true]]);
  assert.deepEqual(r.gapRules, []);
});

test('duplicate and bidirectional links appear once', () => {
  assert.deepEqual(row('GF-5').tests.map((t) => t.key), ['GF-25']);
});

test('an out-of-release risk linked to a requirement shows in its row', () => {
  assert.deepEqual(row('GF-3').risks.map((r) => r.key), ['GF-44']);
});

test('rows carry their gap rules and design pages', () => {
  assert.deepEqual(row('GF-11').gapRules, ['G2']);
  assert.equal(row('GF-2').designs[0].title, 'Design 2');
});

test('no PR data skips G7 and marks PRs unavailable', () => {
  const r = buildTrace({ ...glucoflow, prs: null }, glucoRoleMap);
  assert.equal(r.gaps.filter((g) => g.rule === 'G7').length, 0);
  assert.equal(r.prsAvailable, false);
});

test('a release with no requirements has a null score and is not ready', () => {
  const r = buildTrace({ ...glucoflow, issues: [], inReleaseKeys: [] }, glucoRoleMap);
  assert.equal(r.score, null);
  assert.equal(r.ready, false);
  assert.equal(r.rows.length, 0);
});

test('links to issues missing from the data are ignored', () => {
  const issues = glucoflow.issues.map((i) => (i.key === 'GF-6' ? { ...i, links: [...i.links, { key: 'OTHER-9', linkType: 'Relates' }] } : i));
  const r = buildTrace({ ...glucoflow, issues }, glucoRoleMap);
  assert.equal(r.score, 75);
});

test('each gap carries the URL of its work item', () => {
  const g = result.gaps.find((x) => x.issueKey === 'GF-10');
  assert.equal(g.url, 'https://example.atlassian.net/browse/GF-10');
});

test('unknown design links (failed fetch) skip G4 and are counted instead', () => {
  const r = buildTrace({ ...glucoflow, pages: { ...glucoflow.pages, 'GF-8': null } }, glucoRoleMap);
  assert.equal(r.gaps.some((g) => g.rule === 'G4' && g.issueKey === 'GF-8'), false);
  assert.equal(r.designsUnknown, 1);
  assert.equal(result.designsUnknown, 0);
});
