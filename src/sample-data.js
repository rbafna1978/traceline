// The fictional "GlucoFlow 2.3" insulin pump firmware release used for demos.
// Pure data + planning: no Forge calls, so the plan is unit tested against the real trace engine.
// It plants one case of every gap rule (G7 needs a real merged PR, so it is not planted):
//   G1: R10 has no test; R12's only test hangs off a risk, not the requirement
//   G2: R11's test T31 has not passed        G3: risk K43 mitigates nothing
//   G4: R8 has no design page                G5: changes C63, C64 trace to nothing
//   G6: requirement R9 is still open
// Expected result: 12 requirements, 9 traced, score 75%.

export const SAMPLE_LABEL = 'traceline-sample';
export const SAMPLE_VERSION = 'GlucoFlow 2.3';

const REQUIREMENTS = [
  'Deliver basal insulin at the programmed rate within ±5%',
  'Stop delivery within 2 seconds when an occlusion is detected',
  'Cap any single bolus at the configured maximum dose',
  'Alarm when the reservoir falls below 10 units',
  'Log every delivery event with a tamper-evident timestamp',
  'Pair with the GlucoFlow app over Bluetooth LE with bonding',
  'Reject firmware images without a valid signature',
  'Show remaining battery life on the home screen',
  'Pause delivery when the sensor reports a low glucose reading',
  'Resume basal delivery automatically after a pause expires',
  'Keep delivery history for at least 90 days',
  'Require PIN confirmation for boluses above 10 units',
];

// Requirement number -> its test number. R10 and R12 have none on purpose.
const REQ_TESTS = { 1: 21, 2: 22, 3: 23, 4: 24, 5: 25, 6: 26, 7: 27, 8: 28, 9: 29, 11: 31 };

const TESTS = {
  21: 'Verify basal rate accuracy over 24 hours',
  22: 'Verify occlusion stop time under back-pressure',
  23: 'Verify bolus cap rejects over-limit requests',
  24: 'Verify low-reservoir alarm threshold',
  25: 'Verify delivery log integrity after power loss',
  26: 'Verify BLE bonding and re-pairing',
  27: 'Verify unsigned firmware is rejected',
  28: 'Verify battery indicator accuracy',
  29: 'Verify low-glucose suspend trigger',
  31: 'Verify 90-day history retention', // not passed (G2)
  33: 'Verify PIN prompt appears for large boluses', // linked only to risk K42 (G1 on R12)
};

const RISKS = {
  41: { summary: 'Risk: over-delivery from a stuck motor driver', links: [2] },
  42: { summary: 'Risk: accidental large bolus from a mis-tap', links: [12], tests: [33] },
  43: { summary: 'Risk: Bluetooth interference drops alarms', links: [] }, // G3
  44: { summary: 'Risk: corrupted log hides a delivery error', links: [5] },
};

const CHANGES = {
  61: { summary: 'Refactor basal scheduler timer', links: [1] },
  62: { summary: 'Add reservoir level smoothing filter', links: [4] },
  63: { summary: 'Update splash screen artwork', links: [] }, // G5
  64: { summary: 'Bump BLE stack to 5.4', links: [] }, // G5
};

// Three design pages; every requirement except R8 links one (G4 on R8).
const PAGES = [
  { ref: 'P1', title: 'GlucoFlow 2.3 — Delivery engine design', reqs: [1, 2, 3, 9, 10, 12] },
  { ref: 'P2', title: 'GlucoFlow 2.3 — Alarms and logging design', reqs: [4, 5, 11] },
  { ref: 'P3', title: 'GlucoFlow 2.3 — Connectivity and security design', reqs: [6, 7] },
];

/**
 * Picks the issue type and link type the sample will use in this project.
 * Task/Bug are read as "change" by the role detector, so unlabeled changes stay changes; labels set the other roles.
 * @param {{name: string, subtask: boolean}[]} issueTypes  the project's issue types
 * @param {string[]} linkTypeNames  the site's issue link type names
 */
export function planSample(issueTypes, linkTypeNames) {
  const names = issueTypes.filter((t) => !t.subtask).map((t) => t.name);
  const safe = names.filter((n) => !/^(story|epic|feature|requirement|risk|hazard|test|test case|verification)$/i.test(n));
  const type = ['Task', 'Bug'].find((n) => safe.includes(n)) ?? safe[0];
  if (!type) throw new Error('This project needs a Task or Bug issue type for the sample');
  const linkType = linkTypeNames.includes('Relates') ? 'Relates' : linkTypeNames[0];

  const issue = (ref, summary, role, { inRelease = true, done = true } = {}) => ({
    ref,
    summary,
    type,
    labels: role ? [role, SAMPLE_LABEL] : [SAMPLE_LABEL],
    inRelease,
    done,
  });

  const issues = [
    ...REQUIREMENTS.map((s, i) => issue(`R${i + 1}`, s, 'trace-requirement', { done: i + 1 !== 9 })),
    ...Object.entries(TESTS).map(([n, s]) => issue(`T${n}`, s, 'trace-test', { inRelease: false, done: n !== '31' })),
    ...Object.entries(RISKS).map(([n, r]) => issue(`K${n}`, r.summary, 'trace-risk')),
    ...Object.entries(CHANGES).map(([n, c]) => issue(`C${n}`, c.summary, null)),
  ];

  const links = [
    ...Object.entries(REQ_TESTS).map(([r, t]) => [`R${r}`, `T${t}`]),
    ...Object.entries(RISKS).flatMap(([n, r]) => [...r.links.map((x) => [`K${n}`, `R${x}`]), ...(r.tests ?? []).map((t) => [`K${n}`, `T${t}`])]),
    ...Object.entries(CHANGES).flatMap(([n, c]) => c.links.map((x) => [`C${n}`, `R${x}`])),
  ];

  const pageLinks = PAGES.flatMap((p) => p.reqs.map((r) => [`R${r}`, p.ref]));

  return { version: SAMPLE_VERSION, linkType, issues, links, pages: PAGES.map(({ ref, title }) => ({ ref, title })), pageLinks };
}
