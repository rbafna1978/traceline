// Reads release data from the Jira REST API and normalizes it for the trace engine.
// Every function takes `request(path, {method, body}) -> parsed JSON` so tests can pass a fake.

const FIELDS = ['summary', 'issuetype', 'status', 'labels', 'fixVersions', 'parent', 'issuelinks'];
const CHUNK = 100; // keep JQL `in (...)` lists well under URL/JQL limits

const quote = (k) => `"${String(k).replace(/"/g, '')}"`;

/**
 * @param {any} raw one issue from /rest/api/3/search/jql
 * @param {string} siteUrl e.g. https://acme.atlassian.net
 * @returns {import('./engine/roles.js').Issue}
 */
export function normalizeIssue(raw, siteUrl) {
  const f = raw.fields ?? {};
  return {
    id: raw.id,
    key: raw.key,
    summary: f.summary ?? raw.key,
    type: f.issuetype?.name ?? '',
    status: f.status?.name ?? '',
    statusCategory: f.status?.statusCategory?.key ?? 'new',
    labels: f.labels ?? [],
    fixVersionIds: (f.fixVersions ?? []).map((v) => v.id),
    parentKey: f.parent?.key ?? null,
    links: (f.issuelinks ?? [])
      .map((l) => ({ key: (l.outwardIssue ?? l.inwardIssue)?.key, linkType: l.type?.name ?? '' }))
      .filter((l) => l.key),
    url: `${siteUrl}/browse/${raw.key}`,
  };
}

/** Runs a JQL search and follows nextPageToken until every page is loaded. */
export async function searchAll(jql, fields, request) {
  const all = [];
  let nextPageToken;
  do {
    const page = await request('/rest/api/3/search/jql', {
      method: 'POST',
      body: JSON.stringify({ jql, fields, maxResults: 100, ...(nextPageToken && { nextPageToken }) }),
    });
    all.push(...(page.issues ?? []));
    nextPageToken = page.isLast ? undefined : page.nextPageToken;
  } while (nextPageToken);
  return all;
}

/** Versions of a project, unreleased first so the picker opens on the release in progress. */
export async function listVersions(projectKey, request) {
  const versions = await request(`/rest/api/3/project/${encodeURIComponent(projectKey)}/versions`, { method: 'GET' });
  return versions
    .filter((v) => !v.archived)
    .map((v) => ({ id: v.id, name: v.name, released: !!v.released, releaseDate: v.releaseDate ?? null }))
    .sort((a, b) => Number(a.released) - Number(b.released));
}

/** Names of the issue types available in a project (used to auto-detect roles). */
export async function getProjectIssueTypes(projectKey, request) {
  const project = await request(`/rest/api/3/project/${encodeURIComponent(projectKey)}`, { method: 'GET' });
  return (project.issueTypes ?? []).map((t) => t.name);
}

/**
 * Loads the release (issues with this fix version) plus one hop: issues linked to them and their children.
 * Uses the version id, never its name, so quotes or odd characters in names cannot break the JQL.
 * @returns {Promise<{issues: import('./engine/roles.js').Issue[], inReleaseKeys: string[], unavailableKeys: string[]}>}
 */
export async function fetchReleaseIssues(projectKey, versionId, request, siteUrl) {
  const versionNum = String(versionId).replace(/\D/g, '');
  const release = (await searchAll(`project = ${quote(projectKey)} AND fixVersion = ${versionNum}`, FIELDS, request)).map((r) =>
    normalizeIssue(r, siteUrl),
  );
  const loaded = new Map(release.map((i) => [i.key, i]));
  const inReleaseKeys = release.map((i) => i.key);
  const wanted = [...new Set(release.flatMap((i) => i.links.map((l) => l.key)))].filter((k) => !loaded.has(k));

  // One query per chunk fetching both the linked keys and the children of in-release issues.
  const chunks = Math.max(Math.ceil(wanted.length / CHUNK), Math.ceil(inReleaseKeys.length / CHUNK));
  for (let c = 0; c < chunks; c++) {
    const keys = wanted.slice(c * CHUNK, (c + 1) * CHUNK);
    const parents = inReleaseKeys.slice(c * CHUNK, (c + 1) * CHUNK);
    const clauses = [];
    if (keys.length) clauses.push(`key in (${keys.map(quote).join(', ')})`);
    if (parents.length) clauses.push(`parent in (${parents.map(quote).join(', ')})`);
    for (const raw of await searchAll(clauses.join(' OR '), FIELDS, request)) {
      if (!loaded.has(raw.key)) loaded.set(raw.key, normalizeIssue(raw, siteUrl));
    }
  }
  return { issues: [...loaded.values()], inReleaseKeys, unavailableKeys: wanted.filter((k) => !loaded.has(k)) };
}
