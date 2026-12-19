// Turns normalized release data into a traceability matrix, gap list and readiness score.
// Pure function: no Forge or network calls, so every rule is unit-tested.
import { roleOf } from './roles.js';

/**
 * @typedef {{key?: string, title: string, url: string, statusCategory?: string, unavailable?: true}} Ref
 * @typedef {{requirement: Ref, risks: Ref[], designs: Ref[], tests: (Ref & {passed: boolean})[], changes: Ref[], gapRules: string[]}} Row
 * @typedef {{rule: string, severity: 'blocker'|'warning', issueKey: string, message: string, url: string}} Gap
 * @typedef {{version: {id: string, name: string}, projectKey: string, issues: import('./roles.js').Issue[],
 *   inReleaseKeys: string[], pages: Object<string, Ref[]>, prs: Object<string, (Ref & {state: string})[]> | null}} ReleaseData
 * @typedef {{rows: Row[], gaps: Gap[], score: number|null, ready: boolean,
 *   counts: {requirements: number, blockers: number, warnings: number}, prsAvailable: boolean}} TraceResult
 */

// Rule id -> severity, exactly as in the design spec.
const SEVERITY = { G1: 'blocker', G2: 'blocker', G3: 'blocker', G4: 'warning', G5: 'warning', G6: 'warning', G7: 'warning' };

const refOf = (issue) => ({ key: issue.key, title: issue.summary, url: issue.url, statusCategory: issue.statusCategory });

/**
 * @param {ReleaseData} data
 * @param {Object<string, import('./roles.js').Role>} roleMap
 * @returns {TraceResult}
 */
export function buildTrace(data, roleMap) {
  const byKey = new Map(data.issues.map((i) => [i.key, i]));
  const role = (key) => (byKey.has(key) ? roleOf(byKey.get(key), roleMap) : null);
  const inRelease = new Set(data.inReleaseKeys);

  // Undirected link graph: links are stored on either side, so add both directions and dedupe with Sets.
  const neighbours = new Map();
  const connect = (a, b) => {
    if (!byKey.has(a) || !byKey.has(b) || a === b) return; // ignore links to issues we could not load
    if (!neighbours.has(a)) neighbours.set(a, new Set());
    if (!neighbours.has(b)) neighbours.set(b, new Set());
    neighbours.get(a).add(b);
    neighbours.get(b).add(a);
  };
  for (const issue of data.issues) for (const link of issue.links) connect(issue.key, link.key);
  const linked = (key) => [...(neighbours.get(key) ?? [])];

  // Children of each issue (parent/child is not an issue link in Jira, so track it separately).
  const children = new Map();
  for (const issue of data.issues) {
    if (issue.parentKey && byKey.has(issue.parentKey)) {
      if (!children.has(issue.parentKey)) children.set(issue.parentKey, []);
      children.get(issue.parentKey).push(issue.key);
    }
  }

  const gaps = [];
  const addGap = (rule, issueKey, message) =>
    gaps.push({ rule, severity: SEVERITY[rule], issueKey, message, url: byKey.get(issueKey)?.url });

  let unknownDesigns = 0;
  const requirementKeys = data.inReleaseKeys.filter((k) => role(k) === 'requirement');
  const rows = requirementKeys.map((reqKey) => {
    const req = byKey.get(reqKey);
    const kids = children.get(reqKey) ?? [];
    // The requirement's own links plus its children's links "roll up" to it. No further hops.
    const reach = new Set([...linked(reqKey), ...kids, ...kids.flatMap(linked)]);
    reach.delete(reqKey);
    const ofRole = (r) => [...reach].filter((k) => role(k) === r).sort().map((k) => byKey.get(k));

    const tests = ofRole('test').map((t) => ({ ...refOf(t), passed: t.statusCategory === 'done' }));
    const designLists = [reqKey, ...kids].map((k) => (data.pages && k in data.pages ? data.pages[k] : []));
    const designs = designLists.flatMap((d) => d ?? []);
    // A failed lookup (null) means "unknown", never "missing": count it instead of raising G4.
    const designsUnknown = designs.length === 0 && designLists.includes(null);
    if (designsUnknown) unknownDesigns += 1;
    const before = gaps.length;

    if (tests.length === 0) addGap('G1', reqKey, `${reqKey} has no linked test`);
    const failing = tests.filter((t) => !t.passed).map((t) => t.key);
    if (failing.length) addGap('G2', reqKey, `${reqKey} has tests that have not passed: ${failing.join(', ')}`);
    if (designs.length === 0 && !designsUnknown) addGap('G4', reqKey, `${reqKey} has no linked design document`);
    if (req.statusCategory !== 'done') addGap('G6', reqKey, `${reqKey} is not done`);

    return {
      requirement: refOf(req),
      risks: ofRole('risk').map(refOf),
      designs,
      tests,
      changes: ofRole('change').map(refOf),
      gapRules: gaps.slice(before).map((g) => g.rule),
    };
  });

  const touchesRequirement = (key) =>
    linked(key).some((k) => role(k) === 'requirement') || role(byKey.get(key).parentKey) === 'requirement';

  for (const key of data.inReleaseKeys) {
    const r = role(key);
    if (r === 'risk' && !linked(key).some((k) => role(k) === 'requirement')) {
      addGap('G3', key, `Risk ${key} has no mitigating requirement`);
    }
    if (r === 'change' && !touchesRequirement(key)) {
      addGap('G5', key, `${key} is in the release but not traced to a requirement`);
      const merged = (data.prs?.[key] ?? []).some((p) => String(p.state).toUpperCase() === 'MERGED');
      if (merged) addGap('G7', key, `${key} has a merged pull request but no linked requirement`);
    }
  }

  const blockers = gaps.filter((g) => g.severity === 'blocker').length;
  const traced = rows.filter((row) => !row.gapRules.some((rule) => SEVERITY[rule] === 'blocker')).length;
  return {
    rows,
    gaps,
    score: rows.length ? Math.round((traced / rows.length) * 100) : null,
    ready: rows.length > 0 && blockers === 0,
    counts: { requirements: rows.length, blockers, warnings: gaps.length - blockers },
    prsAvailable: data.prs != null,
    designsUnknown: unknownDesigns,
  };
}
