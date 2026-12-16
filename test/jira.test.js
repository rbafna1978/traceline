import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeIssue, searchAll, fetchReleaseIssues } from '../src/jira.js';

const raw = JSON.parse(readFileSync(new URL('./fixtures/raw-issues.json', import.meta.url)));
const SITE = 'https://one-atlas-tbji.atlassian.net';

test('normalizeIssue maps a real Jira search response', () => {
  assert.deepEqual(normalizeIssue(raw[0], SITE), {
    id: '10169',
    key: 'MOBL-17',
    summary: 'Add security to mobile devices',
    type: 'Story',
    status: 'Accepted',
    statusCategory: 'indeterminate',
    labels: [],
    fixVersionIds: ['10003'],
    parentKey: 'MOBL-1',
    links: [{ key: 'MOB-8', linkType: 'Polaris work item link' }],
    url: `${SITE}/browse/MOBL-17`,
  });
});

test('normalizeIssue reads inward links and a missing parent', () => {
  const i = normalizeIssue(raw[1], SITE);
  assert.deepEqual(i.links, [{ key: 'MOBL-12', linkType: 'Blocks' }]);
  assert.equal(i.parentKey, null);
  assert.equal(i.statusCategory, 'new');
});

test('searchAll follows nextPageToken until the last page', async () => {
  const calls = [];
  const request = async (path, opts) => {
    const body = JSON.parse(opts.body);
    calls.push(body.nextPageToken ?? null);
    const page = calls.length;
    const issues = Array.from({ length: page < 3 ? 100 : 50 }, (_, i) => ({ key: `P${page}-${i}` }));
    return page < 3 ? { issues, nextPageToken: `t${page}` } : { issues, isLast: true };
  };
  const all = await searchAll('project = X', ['summary'], request);
  assert.equal(all.length, 250);
  assert.deepEqual(calls, [null, 't1', 't2']);
});

test('fetchReleaseIssues loads one hop of links and reports keys it could not load', async () => {
  const request = async (path, opts) => {
    const { jql } = JSON.parse(opts.body);
    if (jql.startsWith('project = "MOBL" AND fixVersion = 10003')) return { issues: [raw[0]], isLast: true };
    // second query: linked keys and children; MOB-8 is not visible to this user
    assert.match(jql, /key in \("MOB-8"\)/);
    assert.match(jql, /parent in \("MOBL-17"\)/);
    return { issues: [], isLast: true };
  };
  const res = await fetchReleaseIssues('MOBL', '10003', request, SITE);
  assert.deepEqual(res.inReleaseKeys, ['MOBL-17']);
  assert.deepEqual(res.issues.map((i) => i.key), ['MOBL-17']);
  assert.deepEqual(res.unavailableKeys, ['MOB-8']);
});
