// In-memory GlucoFlow 2.3 release with exactly one planted case per gap rule.
// Expected: 12 requirements, 9 traced (score 75), 4 blockers, 5 warnings.
//   G1: GF-10 (no test), GF-12 (test reaches it only through a risk)
//   G2: GF-11 (GF-31 not passed)
//   G3: GF-43 (risk with no requirement)
//   G4: GF-8  (no design page)
//   G5: GF-63, GF-64 (changes not traced to a requirement)
//   G6: GF-9  (requirement not done)
//   G7: GF-64 (merged PR, no requirement)

const V = '10100';
const url = (k) => `https://example.atlassian.net/browse/${k}`;
const mk = (key, label, { done = true, inRelease = false, parentKey = null, links = [], status } = {}) => ({
  key,
  summary: `Summary of ${key}`,
  type: 'Task',
  status: status ?? (done ? 'Done' : 'In Progress'),
  statusCategory: done ? 'done' : 'indeterminate',
  labels: label ? [label] : [],
  fixVersionIds: inRelease ? [V] : [],
  parentKey,
  links: links.map((k) => ({ key: k, linkType: 'Relates' })),
  url: url(key),
});

const REQ = 'trace-requirement';
const RISK = 'trace-risk';
const TEST = 'trace-test';

const reqTests = { 2: 22, 3: 23, 4: 24, 5: 25, 6: 26, 7: 27, 8: 28, 9: 29, 11: 31 };

const requirements = Array.from({ length: 12 }, (_, i) => {
  const n = i + 1;
  const links = [];
  if (reqTests[n]) links.push(`GF-${reqTests[n]}`);
  if (n === 5) links.push('GF-25'); // duplicate link, must appear once
  if (n === 2) links.push('GF-41');
  if (n === 3) links.push('GF-44');
  if (n === 4) links.push('GF-62');
  if (n === 12) links.push('GF-42');
  return mk(`GF-${n}`, REQ, { inRelease: true, done: n !== 9, links });
});

const tests = [
  ...[21, 22, 23, 24, 26, 27, 28, 29, 33].map((n) => mk(`GF-${n}`, TEST)),
  mk('GF-25', TEST, { links: ['GF-5'] }), // links back to GF-5: bidirectional duplicate
  mk('GF-31', TEST, { done: false }),
];

const risks = [
  mk('GF-41', RISK, { inRelease: true, links: ['GF-2'] }),
  mk('GF-42', RISK, { inRelease: true, links: ['GF-12', 'GF-33'] }),
  mk('GF-43', RISK, { inRelease: true }),
  mk('GF-44', RISK, { links: ['GF-3'] }), // not in release: shown in GF-3 row, not checked by G3
];

const changes = [
  mk('GF-61', null, { inRelease: true, parentKey: 'GF-1', links: ['GF-21'] }), // child of GF-1, its test rolls up
  mk('GF-62', null, { inRelease: true, links: ['GF-4'] }),
  mk('GF-63', null, { inRelease: true }),
  mk('GF-64', null, { inRelease: true }),
];

const page = (n) => [{ title: `Design ${n}`, url: `https://example.atlassian.net/wiki/pages/${n}` }];
const pages = {};
for (const n of [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12]) pages[`GF-${n}`] = page(n);

export const glucoflow = {
  version: { id: V, name: 'GlucoFlow 2.3' },
  projectKey: 'GF',
  issues: [...requirements, ...tests, ...risks, ...changes],
  inReleaseKeys: [...requirements, ...risks, ...changes].filter((i) => i.fixVersionIds.includes(V)).map((i) => i.key),
  pages,
  prs: {
    'GF-62': [{ title: 'PR #117', url: 'https://bitbucket.org/x/pr/117', state: 'MERGED' }],
    'GF-64': [{ title: 'PR #118', url: 'https://bitbucket.org/x/pr/118', state: 'MERGED' }],
  },
};

// Role map where every issue is typed "Task" and roles come from labels.
export const glucoRoleMap = { task: 'change' };
