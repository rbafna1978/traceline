import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrace } from '../src/engine/trace.js';
import { renderEvidence, parentTitle, snapshotTitle } from '../src/evidence.js';
import { glucoflow, glucoRoleMap } from './fixtures/glucoflow.js';

// The service layer adds version, projectKey and generatedAt before rendering.
const trace = {
  ...buildTrace(glucoflow, glucoRoleMap),
  projectKey: 'GF',
  version: { id: '1', name: 'GlucoFlow 2.3' },
  unavailableKeys: [],
};
const meta = { accountId: '5b10a2844c20165700ede21g', generatedAt: '2026-12-17T09:05:00.000Z' };
const html = renderEvidence(trace, meta);

test('page titles follow the spec exactly', () => {
  assert.equal(parentTitle('GF', 'GlucoFlow 2.3'), 'Release Evidence — GF GlucoFlow 2.3');
  assert.equal(snapshotTitle('GF', 'GlucoFlow 2.3', '2026-12-17T09:05:00.000Z'), 'Release Evidence — GF GlucoFlow 2.3 — 2026-12-17 09:05 UTC');
});

test('snapshot metadata is on the page', () => {
  assert.match(html, /GlucoFlow 2\.3/);
  assert.match(html, /<ri:user ri:account-id="5b10a2844c20165700ede21g" \/>/);
  assert.match(html, /2026-12-17 09:05 UTC/);
  assert.match(html, /75%/);
});

test('every requirement key and every gap message appears', () => {
  for (const r of trace.rows) assert.ok(html.includes(r.requirement.key), r.requirement.key);
  for (const g of trace.gaps) assert.ok(html.includes(g.message), g.message);
});

test('user text is HTML-escaped', () => {
  const evil = structuredClone(trace);
  evil.rows[0].requirement.title = '<script>alert(1)</script>';
  const out = renderEvidence(evil, meta);
  assert.ok(!out.includes('<script>'));
  assert.ok(out.includes('&lt;script&gt;'));
});

test('status macro is green for traced rows and red for blocked rows', () => {
  const statusFor = (key) => {
    const rowHtml = html.split('<tr>').find((r) => r.includes(`>${key}<`));
    return rowHtml.match(/<ac:parameter ac:name="colour">(\w+)<\/ac:parameter>/)[1];
  };
  assert.equal(statusFor('GF-1'), 'Green');
  assert.equal(statusFor('GF-10'), 'Red');
});
