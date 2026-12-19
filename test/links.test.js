import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRemoteLinks, fetchLinkedArtifacts } from '../src/links.js';

const remote = [
  { object: { title: 'Pump dosing design', url: 'https://acme.atlassian.net/wiki/spaces/GF/pages/123' } },
  { object: { title: 'Vendor site', url: 'https://example.com/spec' } },
  { application: { type: 'com.atlassian.confluence' }, object: { title: 'Linked via app', url: 'https://acme.atlassian.net/wiki/x/AbC' } },
];

test('normalizeRemoteLinks keeps only Confluence pages', () => {
  assert.deepEqual(normalizeRemoteLinks(remote), [
    { title: 'Pump dosing design', url: 'https://acme.atlassian.net/wiki/spaces/GF/pages/123' },
    { title: 'Linked via app', url: 'https://acme.atlassian.net/wiki/x/AbC' },
  ]);
});

test('normalizeRemoteLinks drops links that are not https', () => {
  assert.deepEqual(normalizeRemoteLinks([{ object: { title: 'x', url: 'javascript:alert(1)//wiki/' } }]), []);
});

const issues = [{ key: 'GF-1', id: '101' }, { key: 'GF-2', id: '102' }];
const request = async (path) => (path.includes('GF-1') ? remote.slice(0, 1) : []);

test('pages come from remote links and pull requests are not fetched', async () => {
  const res = await fetchLinkedArtifacts(issues, { request });
  assert.equal(res.prs, null);
  assert.deepEqual(res.pages, { 'GF-1': [{ title: 'Pump dosing design', url: 'https://acme.atlassian.net/wiki/spaces/GF/pages/123' }], 'GF-2': [] });
});

test('a failed remote-link call gives null (unknown) for that issue, not an empty list', async () => {
  const flaky = async (path) => { if (path.includes('GF-2')) throw new Error('429'); return []; };
  const res = await fetchLinkedArtifacts(issues, { request: flaky });
  assert.deepEqual(res.pages, { 'GF-1': [], 'GF-2': null });
});
