// Finds design documents (Confluence pages) linked to Jira issues through Jira remote links.
// Pull requests are not fetched: Teamwork Graph gives no PR state yet, so rule G7 could never fire
// (prs: null tells the engine and the UI that PR data is unavailable).

/** Keeps https remote links that point at Confluence pages. */
export function normalizeRemoteLinks(rawLinks) {
  return (rawLinks ?? [])
    .map((l) => l.object ?? {})
    .filter((o) => typeof o.url === 'string' && o.url.startsWith('https://') && o.url.includes('/wiki/'))
    .map((o) => ({ title: o.title ?? o.url, url: o.url }));
}

// Small batches keep big releases under Jira's rate limit instead of firing hundreds of calls at once.
const BATCH = 10;

/**
 * @param {{key: string}[]} issues
 * @param {{request: Function}} deps
 * @returns {Promise<{pages: Object<string, any[]|null>, prs: null}>} pages[key] is null when the
 *   lookup failed, so the engine reports "unknown" instead of a false "no design document" gap.
 */
export async function fetchLinkedArtifacts(issues, { request }) {
  const pages = {};
  for (let i = 0; i < issues.length; i += BATCH) {
    await Promise.all(
      issues.slice(i, i + BATCH).map((issue) =>
        request(`/rest/api/3/issue/${encodeURIComponent(issue.key)}/remotelink`, { method: 'GET' })
          .then((raw) => { pages[issue.key] = normalizeRemoteLinks(raw); })
          .catch(() => { pages[issue.key] = null; }),
      ),
    );
  }
  return { pages, prs: null };
}
