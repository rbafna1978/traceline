// Rovo action handlers. The same four actions power the Traceline Auditor agent, the
// traceline-auditor skill and the MCP tools external agents (Claude Code, Cursor) call.
// Each returns compact JSON or {error}, so the agent can explain what went wrong instead of guessing.
import * as service from './service.js';
import { cloudIdOf, compactTrace } from './compact.js';

/**
 * Normalizes what Rovo passes in. Inputs arrive on the payload; the page the user is on
 * (an issue or project in Jira) arrives as payload.context.jira.
 */
function read(payload, context) {
  const jira = payload?.context?.jira ?? {};
  return {
    projectKey: (payload?.projectKey ?? jira.projectKey ?? '').trim().toUpperCase(),
    issueKey: (payload?.issueKey ?? jira.issueKey ?? '').trim().toUpperCase(),
    versionName: payload?.versionName,
    spaceKey: payload?.spaceKey,
    ctx: { cloudId: cloudIdOf(context), accountId: context?.principal?.accountId ?? context?.accountId },
  };
}

/** Wraps a handler so every failure becomes a readable {error} for the agent. */
const safe = (fn) => async (payload, context) => {
  try {
    return await fn(read(payload, context));
  } catch (e) {
    return { error: e.message };
  }
};

async function traceFor({ projectKey, versionName, ctx }) {
  if (!projectKey) throw new Error('Tell me which Jira project (its key, for example GF) to check');
  const version = await service.findVersion(projectKey, versionName);
  if (!version) {
    const names = (await service.listVersions(projectKey)).map((v) => v.name);
    throw new Error(versionName
      ? `No release named "${versionName}" in ${projectKey}. Releases: ${names.join(', ') || 'none'}`
      : `${projectKey} has no releases yet`);
  }
  return service.getReleaseTrace(projectKey, version.id, ctx);
}

export const getReleaseTrace = safe(async (input) => compactTrace(await traceFor(input)));

export const findReleaseGaps = safe(async (input) => {
  const { rows, ...rest } = compactTrace(await traceFor(input));
  return rest;
});

export const getIssueTrace = safe(async ({ issueKey, ctx }) => {
  if (!issueKey) throw new Error('Tell me which work item (for example GF-12) to trace');
  const t = await service.getIssueTrace(issueKey, ctx);
  const keys = (items = []) => items.map((i) => i.key ?? i.title);
  return {
    issue: t.issueKey,
    role: t.role,
    release: t.version?.name ?? null,
    releaseScorePercent: t.score ?? null,
    requirement: t.row?.requirement.key ?? null,
    risks: keys(t.row?.risks),
    designs: keys(t.row?.designs),
    tests: (t.row?.tests ?? []).map((x) => `${x.key} (${x.passed ? 'passed' : 'not passed'})`),
    changes: keys(t.row?.changes),
    gaps: t.gaps.map(({ rule, severity, message }) => ({ rule, severity, message })),
  };
});

export const publishReleaseEvidence = safe(async (input) => {
  const config = await service.getConfig(input.projectKey);
  const spaceKey = input.spaceKey || config.spaceKey;
  if (!spaceKey) throw new Error('Tell me which Confluence space key to publish the evidence page to');
  const version = await service.findVersion(input.projectKey, input.versionName);
  if (!version) throw new Error(`No release named "${input.versionName}" in ${input.projectKey}`);
  return service.publishEvidence(input.projectKey, version.id, spaceKey, input.ctx);
});
