// Glue between Forge and the pure engine. Resolvers, Rovo actions and MCP tools all call these functions,
// so the UI, the agent and external agents always see the same answer.
import api, { assumeTrustedRoute } from '@forge/api';
import { kvs } from '@forge/kvs';
import { detectRoleMap, roleOf } from './engine/roles.js';
import { buildTrace } from './engine/trace.js';
import { fetchReleaseIssues, getProjectIssueTypes, listVersions as jiraListVersions } from './jira.js';
import { fetchLinkedArtifacts } from './links.js';

// Every product call runs as the current user, so nobody sees an issue or page they could not open themselves.
// Paths are built by our own code with encodeURIComponent / numeric ids, hence assumeTrustedRoute.
export async function jiraRequest(path, { method = 'GET', body } = {}) {
  const res = await api.asUser().requestJira(assumeTrustedRoute(path), {
    method,
    headers: { Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }) },
    ...(body && { body }),
  });
  if (!res.ok) throw new Error(`Jira ${method} ${path.split('?')[0]} failed: ${res.status}`);
  return res.status === 204 ? null : res.json();
}

async function twgRequest(query, variables) {
  const res = await api.asUser().requestTeamworkGraph(query, variables);
  return res.json();
}

async function siteUrl() {
  const info = await jiraRequest('/rest/api/3/serverInfo');
  return info.baseUrl;
}

const DEFAULT_CONFIG = { roleOverrides: {}, disabledRules: [], spaceKey: '' };

export async function getConfig(projectKey) {
  return { ...DEFAULT_CONFIG, ...((await kvs.get(`config:${projectKey}`)) ?? {}) };
}

export async function setConfig(projectKey, config) {
  const merged = { ...(await getConfig(projectKey)), ...config };
  await kvs.set(`config:${projectKey}`, merged);
  return merged;
}

export const listVersions = (projectKey) => jiraListVersions(projectKey, jiraRequest);

/** Resolves a version by id or by (case-insensitive) name, for agents that only know the name. */
export async function findVersion(projectKey, versionIdOrName) {
  const versions = await listVersions(projectKey);
  const needle = String(versionIdOrName ?? '').trim().toLowerCase();
  return versions.find((v) => v.id === needle || v.name.toLowerCase() === needle) ?? (needle ? null : versions[0] ?? null);
}

/**
 * Full trace for one release.
 * @param {string} projectKey
 * @param {string} versionId
 * @param {{cloudId: string}} context Forge invocation context
 */
export async function getReleaseTrace(projectKey, versionId, context) {
  const [base, types, config, versions] = await Promise.all([
    siteUrl(),
    getProjectIssueTypes(projectKey, jiraRequest),
    getConfig(projectKey),
    listVersions(projectKey),
  ]);
  const version = versions.find((v) => v.id === String(versionId));
  if (!version) throw new Error(`Release ${versionId} was not found in ${projectKey}`);

  const roleMap = detectRoleMap(types, config.roleOverrides);
  const { issues, inReleaseKeys, unavailableKeys } = await fetchReleaseIssues(projectKey, version.id, jiraRequest, base);
  // Only requirements and their children can carry design pages; only in-release issues can carry PRs that matter.
  const artifactIssues = issues.filter((i) => inReleaseKeys.includes(i.key) || roleOf(i, roleMap) === 'requirement');
  const { pages, prs } = await fetchLinkedArtifacts(artifactIssues, { request: jiraRequest, twg: twgRequest, cloudId: context.cloudId });

  const trace = buildTrace({ version, projectKey, issues, inReleaseKeys, pages, prs }, roleMap);
  const disabled = new Set(config.disabledRules);
  return {
    ...trace,
    gaps: trace.gaps.filter((g) => !disabled.has(g.rule)),
    version,
    projectKey,
    unavailableKeys,
    generatedAt: new Date().toISOString(),
  };
}

/** Trace for one issue: its role, the release row it belongs to, and the gaps that mention it. */
export async function getIssueTrace(issueKey, context) {
  const issue = await jiraRequest(`/rest/api/3/issue/${encodeURIComponent(issueKey)}?fields=fixVersions,project,issuetype,labels`);
  const projectKey = issue.fields.project.key;
  const [types, config] = await Promise.all([getProjectIssueTypes(projectKey, jiraRequest), getConfig(projectKey)]);
  const role = roleOf({ type: issue.fields.issuetype?.name, labels: issue.fields.labels }, detectRoleMap(types, config.roleOverrides));
  const versionId = issue.fields.fixVersions?.[0]?.id;
  if (!versionId) return { issueKey, projectKey, role, version: null, row: null, gaps: [] };

  const trace = await getReleaseTrace(projectKey, versionId, context);
  const mentions = (r) =>
    [r.requirement, ...r.risks, ...r.tests, ...r.changes].some((ref) => ref.key === issueKey);
  return {
    issueKey,
    projectKey,
    role,
    version: trace.version,
    score: trace.score,
    row: trace.rows.find(mentions) ?? null,
    gaps: trace.gaps.filter((g) => g.issueKey === issueKey),
  };
}
