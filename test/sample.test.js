import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planSample, SAMPLE_LABEL, SAMPLE_VERSION } from '../src/sample-data.js';
import { buildTrace } from '../src/engine/trace.js';
import { detectRoleMap } from '../src/engine/roles.js';

const types = [
  { name: 'Epic', subtask: false },
  { name: 'Story', subtask: false },
  { name: 'Task', subtask: false },
  { name: 'Subtask', subtask: true },
];
const plan = planSample(types, ['Blocks', 'Relates']);
const byLabel = (l) => plan.issues.filter((i) => i.labels.includes(l));

test('plan has the spec counts', () => {
  assert.equal(plan.version, 'GlucoFlow 2.3');
  assert.equal(SAMPLE_VERSION, 'GlucoFlow 2.3');
  assert.equal(byLabel('trace-requirement').length, 12);
  assert.equal(byLabel('trace-risk').length, 4);
  assert.equal(byLabel('trace-test').length, 11);
  assert.equal(plan.pages.length, 3);
});

test('every issue carries the sample label and a change-safe type', () => {
  for (const i of plan.issues) {
    assert.ok(i.labels.includes(SAMPLE_LABEL), i.ref);
    assert.equal(i.type, 'Task');
  }
  assert.equal(plan.linkType, 'Relates');
});

test('falls back to Bug and the first link type when Task and Relates are missing', () => {
  const p = planSample([{ name: 'Story', subtask: false }, { name: 'Bug', subtask: false }], ['Blocks']);
  assert.equal(p.issues[0].type, 'Bug');
  assert.equal(p.linkType, 'Blocks');
});

test('refuses a project with no change-safe issue type', () => {
  assert.throws(() => planSample([{ name: 'Story', subtask: false }], ['Relates']), /issue type/);
});

test('the planned release produces every gap rule except G7', () => {
  // Simulate what Jira will hold after createSample, then run the real engine on it.
  const issues = plan.issues.map((i) => ({
    key: i.ref,
    summary: i.summary,
    type: i.type,
    status: i.done ? 'Done' : 'In Progress',
    statusCategory: i.done ? 'done' : 'indeterminate',
    labels: i.labels,
    fixVersionIds: i.inRelease ? ['v'] : [],
    parentKey: null,
    links: plan.links.filter((l) => l.includes(i.ref)).map(([a, b]) => ({ key: a === i.ref ? b : a, linkType: 'Relates' })),
    url: `https://x/browse/${i.ref}`,
  }));
  const pages = {};
  for (const [ref, pageRef] of plan.pageLinks) (pages[ref] ??= []).push({ title: pageRef, url: `https://x/wiki/${pageRef}` });
  const trace = buildTrace(
    { version: { id: 'v', name: plan.version }, projectKey: 'X', issues, inReleaseKeys: issues.filter((i) => i.fixVersionIds.length).map((i) => i.key), pages, prs: null },
    detectRoleMap(types.map((t) => t.name), {}),
  );
  const rules = new Set(trace.gaps.map((g) => g.rule));
  for (const r of ['G1', 'G2', 'G3', 'G4', 'G5', 'G6']) assert.ok(rules.has(r), r);
  assert.equal(trace.counts.requirements, 12);
  assert.equal(trace.score, 75);
});
