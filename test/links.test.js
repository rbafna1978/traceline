import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRemoteLinks, normalizeTwgPullRequests, fetchLinkedArtifacts } from '../src/links.js';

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

test('normalizeTwgPullRequests keeps pull request nodes only', () => {
  const body = { data: { jiraWorkItemDevelopmentArtifacts: { edges: [
    { node: { __typename: 'ExternalPullRequest', id: 'ari:pr/1', title: 'Fix bolus rounding' } },
    { node: { __typename: 'ExternalRepository', id: 'ari:repo/1', name: 'pump' } },
  ] } } };
  assert.deepEqual(normalizeTwgPullRequests(body), [{ key: 'ari:pr/1', title: 'Fix bolus rounding', url: '', state: 'UNKNOWN' }]);
});

const issues = [{ key: 'GF-1', id: '101' }, { key: 'GF-2', id: '102' }];
const request = async (path) => (path.includes('GF-1') ? remote.slice(0, 1) : []);

test('TWG errors give prs null and pages still come from remote links', async () => {
  const twg = async () => ({ errors: [{ message: 'In evaluation not implemented yet' }] });
  const res = await fetchLinkedArtifacts(issues, { request, twg, cloudId: 'c1' });
  assert.equal(res.prs, null);
  assert.deepEqual(res.pages, { 'GF-1': [{ title: 'Pump dosing design', url: 'https://acme.atlassian.net/wiki/spaces/GF/pages/123' }], 'GF-2': [] });
});

test('a TWG call that throws also gives prs null', async () => {
  const twg = async () => { throw new Error('network'); };
  const res = await fetchLinkedArtifacts(issues, { request, twg, cloudId: 'c1' });
  assert.equal(res.prs, null);
});

test('working TWG returns pull requests per issue using the work item ARI', async () => {
  const seen = [];
  const twg = async (query, vars) => {
    seen.push(vars.id);
    return { data: { jiraWorkItemDevelopmentArtifacts: { edges: vars.id.endsWith('/101') ? [{ node: { __typename: 'ExternalPullRequest', id: 'p1', title: 'PR' } }] : [] } } };
  };
  const res = await fetchLinkedArtifacts(issues, { request, twg, cloudId: 'c1' });
  assert.deepEqual(seen, ['ari:cloud:jira:c1:issue/101', 'ari:cloud:jira:c1:issue/102']);
  assert.equal(res.prs['GF-1'][0].title, 'PR');
  assert.deepEqual(res.prs['GF-2'], []);
});
