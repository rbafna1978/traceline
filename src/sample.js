// Creates and removes the GlucoFlow 2.3 demo release inside the current project, as the current user.
// The shape of the sample lives in sample-data.js (unit tested); this file only talks to Jira and Confluence.
import { kvs } from '@forge/kvs';
import { searchAll } from './jira.js';
import { planSample, SAMPLE_LABEL, SAMPLE_VERSION } from './sample-data.js';
import { confluenceRequest, jiraRequest } from './service.js';

const json = (method, body) => ({ method, body: JSON.stringify(body) });

/** Runs async fn over items, `size` at a time, so we stay under Jira's rate limits. */
async function inBatches(items, size, fn) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(fn));
}

/**
 * Moves an issue to the first transition that lands in a "done" status. Returns false instead of
 * throwing when the workflow has none or refuses (for example a required resolution screen).
 */
async function transitionToDone(key) {
  try {
    const { transitions } = await jiraRequest(`/rest/api/3/issue/${key}/transitions`);
    const done = transitions.find((t) => t.to?.statusCategory?.key === 'done');
    if (!done) return false;
    await jiraRequest(`/rest/api/3/issue/${key}/transitions`, json('POST', { transition: { id: done.id } }));
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {string} projectKey
 * @param {string} spaceKey  Confluence space for the three design pages
 * @returns {Promise<{versionId: string, created: number}>}
 */
export async function createSample(projectKey, spaceKey) {
  if (!spaceKey) throw new Error('Choose a Confluence space for the sample design pages');
  const [project, linkTypes, spaces] = await Promise.all([
    jiraRequest(`/rest/api/3/project/${encodeURIComponent(projectKey)}`),
    jiraRequest('/rest/api/3/issueLinkType'),
    confluenceRequest(`/wiki/api/v2/spaces?keys=${encodeURIComponent(spaceKey)}`),
  ]);
  if (project.versions?.some((v) => v.name === SAMPLE_VERSION)) {
    throw new Error(`${projectKey} already has a ${SAMPLE_VERSION} release. Remove the sample first.`);
  }
  const space = spaces.results[0];
  if (!space) throw new Error(`Confluence space ${spaceKey} was not found or you can't see it`);

  const plan = planSample(project.issueTypes, linkTypes.issueLinkTypes.map((t) => t.name));

  // 1. The release and the design pages.
  const version = await jiraRequest('/rest/api/3/version', json('POST', { name: SAMPLE_VERSION, projectId: Number(project.id) }));
  // Pages in parallel: the whole sample has to finish inside Forge's 25-second resolver limit.
  const pages = {};
  await Promise.all(plan.pages.map(async (p) => {
    const page = await confluenceRequest('/wiki/api/v2/pages', {
      method: 'POST',
      body: {
        spaceId: space.id,
        status: 'current',
        title: p.title,
        body: { representation: 'storage', value: '<p>Fictional design document created by the Traceline sample.</p>' },
      },
    });
    pages[p.ref] = { id: page.id, url: page._links.base + page._links.webui, title: p.title };
  }));
  // Remember what we made, so "Remove sample" can clean up even if a later step fails.
  await kvs.set(`sample:${projectKey}`, { versionId: version.id, pageIds: Object.values(pages).map((p) => p.id) });

  // 2. All issues in one bulk call (Jira allows 50; the sample has 31).
  const bulk = await jiraRequest(
    '/rest/api/3/issue/bulk',
    json('POST', {
      issueUpdates: plan.issues.map((i) => ({
        fields: {
          project: { id: project.id },
          summary: i.summary,
          issuetype: { name: i.type },
          labels: i.labels,
          ...(i.inRelease && { fixVersions: [{ id: version.id }] }),
        },
      })),
    }),
  );
  if (bulk.errors?.length) throw new Error(`Jira refused ${bulk.errors.length} sample issues: ${JSON.stringify(bulk.errors[0].elementErrors)}`);
  const keyOf = Object.fromEntries(plan.issues.map((i, n) => [i.ref, bulk.issues[n].key]));

  // 3. Links, design-page remote links and Done transitions, as three concurrent streams.
  let notDone = 0;
  await Promise.all([
    inBatches(plan.links, 8, ([a, b]) =>
      jiraRequest('/rest/api/3/issueLink', json('POST', { type: { name: plan.linkType }, inwardIssue: { key: keyOf[a] }, outwardIssue: { key: keyOf[b] } })),
    ),
    inBatches(plan.pageLinks, 8, ([ref, pageRef]) =>
      jiraRequest(`/rest/api/3/issue/${keyOf[ref]}/remotelink`, json('POST', { object: { url: pages[pageRef].url, title: pages[pageRef].title } })),
    ),
    inBatches(plan.issues.filter((i) => i.done), 8, async (i) => { if (!(await transitionToDone(keyOf[i.ref]))) notDone += 1; }),
  ]);

  return { versionId: version.id, created: plan.issues.length, notDone };
}

/** Deletes every issue labeled traceline-sample in the project, the sample release and its design pages. */
export async function removeSample(projectKey) {
  const issues = await searchAll(`project = "${projectKey}" AND labels = "${SAMPLE_LABEL}"`, ['summary'], jiraRequest);
  await inBatches(issues, 8, (i) => jiraRequest(`/rest/api/3/issue/${i.key}?deleteSubtasks=true`, { method: 'DELETE' }));

  const saved = (await kvs.get(`sample:${projectKey}`)) ?? {};
  const project = await jiraRequest(`/rest/api/3/project/${encodeURIComponent(projectKey)}`);
  const version = project.versions?.find((v) => v.id === saved.versionId || v.name === SAMPLE_VERSION);
  if (version) await jiraRequest(`/rest/api/3/version/${version.id}`, { method: 'DELETE' });
  for (const id of saved.pageIds ?? []) {
    await confluenceRequest(`/wiki/api/v2/pages/${id}`, { method: 'DELETE' }).catch(() => {}); // already gone is fine
  }
  await kvs.delete(`sample:${projectKey}`);
  return { deleted: issues.length };
}
