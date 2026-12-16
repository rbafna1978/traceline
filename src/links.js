// Finds design documents (Confluence pages) and pull requests linked to Jira issues.
// Pages: Jira remote links. PRs: Teamwork Graph curated query, which is in Preview and can fail;
// any TWG failure turns PR data off (prs: null) so the G7 rule is skipped instead of guessing.

// Operation names must look like `company_operation` (both parts >= 3 chars) for the TWG gateway.
const DEV_ARTIFACTS = `query traceline_devArtifacts($id: ID!) {
  jiraWorkItemDevelopmentArtifacts(id: $id) {
    edges { node { __typename ... on ExternalPullRequest { id title } } }
  }
}`;

/** Keeps remote links that point at Confluence pages. */
export function normalizeRemoteLinks(rawLinks) {
  return (rawLinks ?? [])
    .map((l) => l.object ?? {})
    .filter((o) => typeof o.url === 'string' && o.url.includes('/wiki/'))
    .map((o) => ({ title: o.title ?? o.url, url: o.url }));
}

/** Pull requests from a jiraWorkItemDevelopmentArtifacts response. TWG gives no URL or state yet. */
export function normalizeTwgPullRequests(body) {
  const edges = body?.data?.jiraWorkItemDevelopmentArtifacts?.edges ?? [];
  return edges
    .map((e) => e.node)
    .filter((n) => n?.__typename === 'ExternalPullRequest')
    .map((n) => ({ key: n.id, title: n.title ?? 'Pull request', url: '', state: 'UNKNOWN' }));
}

/**
 * @param {{key: string, id: string}[]} issues
 * @param {{request: Function, twg: (query: string, vars: object) => Promise<any>, cloudId: string}} deps
 * @returns {Promise<{pages: Object<string, any[]>, prs: Object<string, any[]>|null}>}
 */
export async function fetchLinkedArtifacts(issues, { request, twg, cloudId }) {
  // ponytail: one remote-link call per issue in parallel; batch or cache if releases exceed ~200 issues.
  const pageLists = await Promise.all(
    issues.map((i) =>
      request(`/rest/api/3/issue/${encodeURIComponent(i.key)}/remotelink`, { method: 'GET' })
        .then(normalizeRemoteLinks)
        .catch(() => []),
    ),
  );
  const pages = Object.fromEntries(issues.map((i, n) => [i.key, pageLists[n]]));

  // Sequential so the first TWG failure stops us before making one failing call per issue.
  let prs = {};
  for (const issue of issues) {
    let body;
    try {
      body = await twg(DEV_ARTIFACTS, { id: `ari:cloud:jira:${cloudId}:issue/${issue.id}` });
    } catch {
      prs = null;
      break;
    }
    if (body?.errors?.length) {
      prs = null;
      break;
    }
    prs[issue.key] = normalizeTwgPullRequests(body);
  }
  return { pages, prs };
}
