// SPIKE (Task 0): throwaway code proving each Forge surface works on the dev site.
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';

const resolver = new Resolver();

const HIERARCHY = `query traceline_workHierarchy($id: ID!) {
  jiraWorkItemHierarchy(id: $id, kinds: [LINKED]) {
    edges { node { __typename ... on JiraWorkItem { id } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

const SCHEMA = `query traceline_schemaFields {
  item: __type(name: "JiraWorkItem") { fields { name } }
  pr: __type(name: "ExternalPullRequest") { fields { name } }
}`;

const DEV = `query traceline_devArtifacts($id: ID!) {
  jiraWorkItemDevelopmentArtifacts(id: $id) {
    edges { node { __typename ... on ExternalPullRequest { id title containerId } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

// Runs one TWG query as the user and returns status + raw body, so the spike shows exactly what we get.
async function twg(query, variables) {
  const res = await api.asUser().requestTeamworkGraph(query, variables);
  const body = typeof res.json === 'function' ? await res.json() : res;
  return { status: res.status, body };
}

resolver.define('spikeTwg', async ({ payload, context }) => {
  const issueRes = await api.asUser().requestJira(route`/rest/api/3/issue/${payload.issueKey}?fields=summary`);
  const issue = await issueRes.json();
  const ari = `ari:cloud:jira:${context.cloudId}:issue/${issue.id}`;
  const result = {
    ari,
    hierarchy: await twg(HIERARCHY, { id: ari }).catch((e) => ({ error: String(e) })),
    dev: await twg(DEV, { id: ari }).catch((e) => ({ error: String(e) })),
    children: await twg(HIERARCHY.replace('[LINKED]', '[CHILD]'), { id: ari }).catch((e) => ({ error: String(e) })),
  };
  console.log('SPIKE_TWG ' + JSON.stringify(result));
  return result;
});

resolver.define('getText', () => 'Hello, world!');

export const handler = resolver.getDefinitions();

// Rovo action / MCP tool: proves invocation and shows what payload + context look like.
export const spikePing = async (payload, context) => ({
  ok: true,
  ts: new Date().toISOString(),
  note: payload?.note ?? null,
  payloadKeys: Object.keys(payload ?? {}),
  accountId: context?.principal?.accountId ?? context?.accountId ?? null,
});
