// Shrinks a TraceResult into the small JSON that Rovo and MCP tools return.
// Agents only need keys, titles and verdicts; URLs and nested objects would just burn their context.

const MAX_ROWS = 50;

const keys = (items) => items.map((i) => i.key ?? i.title);

/** @returns {object} compact, agent-friendly trace */
export function compactTrace(trace) {
  // ponytail: rows past 50 are dropped with a note; page through releases if customers have bigger ones.
  const rows = trace.rows.slice(0, MAX_ROWS).map((r) => ({
    requirement: r.requirement.key,
    title: r.requirement.title,
    tests: r.tests.map((t) => `${t.key} (${t.passed ? 'passed' : 'not passed'})`),
    risks: keys(r.risks),
    designs: keys(r.designs),
    changes: keys(r.changes),
    gaps: r.gapRules,
  }));
  return {
    project: trace.projectKey,
    release: trace.version.name,
    verdict: trace.ready ? 'Ready to release' : 'Not ready to release',
    scorePercent: trace.score,
    counts: trace.counts,
    gaps: trace.gaps.slice(0, MAX_ROWS).map(({ rule, severity, issueKey, message }) => ({ rule, severity, issueKey, message })),
    rows,
    ...(trace.gaps.length > MAX_ROWS && { gapsNote: `Showing ${MAX_ROWS} of ${trace.gaps.length} gaps` }),
    ...(trace.rows.length > MAX_ROWS && { note: `Showing ${MAX_ROWS} of ${trace.rows.length} requirements` }),
    generatedAt: trace.generatedAt,
  };
}

/** Rovo action context carries the site as an installation ARI ("ari:cloud:jira::site/<cloudId>"). */
export const cloudIdOf = (context) => context?.cloudId ?? context?.installContext?.split('/').pop();
