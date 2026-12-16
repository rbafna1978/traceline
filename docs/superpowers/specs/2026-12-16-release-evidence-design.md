# Release Evidence — Design (Codegeist 2026)

Working name: **Traceline**. Category: Apps for Specialized Industries. Solo entry; voiceover by the entrant.

## Intent and why

Software teams in regulated industries (medical devices under IEC 62304 / FDA, automotive under ISO 26262, fintech under SOC 2) must prove for every release that each requirement is linked to its risks, its design, its tests and its approvals. Today that proof is a spreadsheet built by hand from Jira and Confluence in the weeks before an audit, and it is stale the moment it is finished.

Traceline builds that traceability live from what the team already records in Jira, Confluence and Bitbucket, shows the gaps while there is still time to fix them, and produces the evidence document auditors ask for in one click.

The why for us: win a Codegeist grand prize in this category, plus one bonus. All judging criteria are equal (tech, design, impact, innovation, presentation), and judges install the app on their own site.

## Who it is for

- **Release / quality lead** — "Can we ship 2.3? What's missing?"
- **Engineer** — "What does my ticket still need before it counts as traced?"
- **Auditor / regulatory affairs** — "Give me the evidence for release 2.3."

## Goals

1. For a Jira release (Fix Version), show a traceability matrix: Requirement → Risk(s) → Design doc(s) → Test(s) → Change(s), with a readiness score and a list of gaps.
2. Detect gaps with deterministic, explainable rules (below). Every gap says what's wrong, why it matters, and links to the item to fix.
3. Per-issue panel showing that issue's trace and its own gaps.
4. One click publishes a "Release Evidence" Confluence page: snapshot of matrix, gaps, score, timestamp, who generated it.
5. Rovo agent "Auditor" answering readiness and trace questions, backed by reusable Rovo actions other agents can call.
6. The same tools exposed via `rovo:mcp`, plus an open-source `skill.md` for Claude Code / Cursor users.
7. Teamwork Graph: consume cross-product relationships (Jira ↔ Confluence ↔ PRs) for the trace.
8. Works on a judge's own project with zero configuration when possible, and offers a one-click **sample project** so judges see the full story in under a minute.

## Non-goals

- Not an eQMS: no electronic signatures, no Part 11 compliance claims, no document control workflows.
- No test execution or test management; we read test results recorded in Jira.
- No external backend, no API keys, no own LLM calls (Rovo provides the language layer).
- No support for Jira Server/Data Center.

## Anti-goals (fails even if it "works")

- A demo that only works on our seeded data.
- Requiring a setup wizard before showing any value.
- The agent inventing trace links; all facts come from the rule engine.
- Claiming the app makes a team "compliant" or "certified".
- A page that takes more than ~3 s to show something on a 200-issue release.

## Constraints

- Forge platform only ("Runs on Atlassian"); Node runtime; Custom UI (React) for the pages.
- Integrates Jira (required), Confluence (evidence page), Bitbucket/dev-info (optional), Rovo, Teamwork Graph.
- Build window Dec 16–19 2026, submit by Dec 20; deadline Dec 22 12:00 PT.
- Minimal permission scopes; must pass Forge security review for the Marketplace bonus.

## Approaches considered

1. **Forge app with a deterministic rule engine + Custom UI + Rovo layer on top** — chosen. Trace and gaps are computed by tested code; Rovo agent and MCP call the same functions. Explainable, testable, scores well on "not a shallow wrapper".
2. **Rovo agent only, LLM infers the trace from search** — rejected. Non-deterministic, unverifiable for an audit, and exactly the "shallow wrapper" judges mark down.
3. **External backend (remote) doing graph analysis** — rejected. Breaks zero-config install, adds hosting, loses "Runs on Atlassian".

## Domain model

**Roles** an issue can play, mapped from issue type:

| Role | Default issue-type names (case-insensitive, auto-detected) |
|---|---|
| Requirement | Requirement, Story, Feature, Epic (if no Requirement type exists) |
| Risk | Risk, Hazard |
| Test | Test, Test Case, Verification |
| Change | anything else in the release (Task, Bug, Sub-task) |

Design docs = Confluence pages linked to an issue (remote links / smart links / TWG). Code changes = PRs linked to an issue (dev info / TWG).

Role detection order (first match wins): config override → label (`trace-requirement`, `trace-risk`, `trace-test`, works on any project with no admin setup) → issue-type name. If the project has a Requirement type, Story/Epic/Feature are Changes; if it has none, Story/Feature are Requirements and Epics are treated as grouping only. *(Builder's call.)*

**Release scope** *(builder's call)*: the release = issues with Fix Version = V. The trace then follows one hop out: Tests, Risks and Changes directly linked to an in-release Requirement count for it even without the Fix Version. G3 and G5 only check Risks/Changes that carry the Fix Version. Implemented as one JQL query by fix version + one batched query for linked keys.

**Relationships**: any Jira issue link between two roles counts; direction is ignored. Link type name is shown but not required to match. Parent/child also counts: a Requirement's child issues (sub-tasks, child stories) count as its Changes, and their links roll up to the Requirement. No transitive chains (a Test linked only to a Risk does not satisfy G1 for that Risk's Requirement). *(Builder's call.)*

**Identity** *(builder's call)*: all reads and writes run **as the user** (`asUser`), in the UI, Rovo actions and MCP tools, so nobody sees or publishes an issue or page they couldn't open themselves. Evidence pages therefore reflect the publisher's permissions; the page states who generated it.

**Test outcome**: a Test issue is "passed" when its status category is Done; anything else is "not run / failing".

**Config** (project settings page, stored in Forge storage): override role → issue-type mapping and which rules are on. Defaults must work without opening it.

## Gap rules (v1)

| ID | Rule | Severity |
|---|---|---|
| G1 | Requirement has no linked Test | Blocker |
| G2 | Requirement's linked Tests are not all passed | Blocker |
| G3 | Risk in release has no linked Requirement (no mitigation) | Blocker |
| G4 | Requirement has no linked design doc (Confluence page) | Warning |
| G5 | Change in release not linked to any Requirement (orphan change) | Warning |
| G6 | Requirement not in a Done status category | Warning |
| G7 | Change has a merged PR but no linked Requirement *(only if dev info available)* | Warning |

**Readiness score** = traced requirements ÷ all requirements in release, where "traced" = no blocker gaps. **Ready to release** = zero blockers.

## Surfaces

1. `jira:projectPage` "Release Evidence": release picker → score ring, blocker/warning counts, matrix (rows = requirements; columns = risks, design, tests, changes; cells green/red with links), gap list grouped by rule with "open issue" links, "Publish evidence to Confluence" button, "Create sample project" button when the project has no requirements.
2. `jira:issuePanel` "Trace": this issue's role, its links by role, its gaps.
3. Confluence publishing: each publish creates a **new, immutable snapshot page** "Release Evidence — {project} {version} — {timestamp}" under a parent page "Release Evidence — {project} {version}" (created on first publish) in a chosen space. Auditors get a fixed record per point in time; the parent lists all snapshots. Content: static table + gap list + metadata (generated by, time, score). *(Builder's call.)*
4. `rovo:agent` "Auditor" with actions: `get_release_trace(project, version)`, `find_gaps(project, version)`, `get_issue_trace(issueKey)`, `publish_evidence(project, version, spaceKey)`.
5. `rovo:mcp` exposing the same read tools (+ publish), and `skill.md` in the repo describing when to call them.
6. Teamwork Graph: read relationships to find Confluence pages and PRs linked to issues; fallback to Jira remote links and dev-status if TWG is unavailable on a site.

## Sample project ("GlucoFlow insulin pump firmware v2.3", fictional)

Created on demand from the project page **inside the current project** (no new project, no admin scopes): ~12 requirements, 5 risks, 14 tests, 8 changes, 3 Confluence design pages, a Fix Version "GlucoFlow 2.3", with deliberate gaps (one of each rule) so the demo shows every state. Uses whatever issue types exist plus role labels, so it needs no issue-type admin. Every sample issue carries the label `traceline-sample`; a "Remove sample data" button deletes them, the version and the pages. *(Builder's call.)*

## Demo story (video, ≤ 4:30)

Problem (30 s) → open release 2.3, score 72%, 4 blockers (60 s) → fix one gap live, score updates (40 s) → ask Rovo Auditor "are we ready to ship 2.3?" (40 s) → publish evidence to Confluence (30 s) → Claude Code via MCP checks traceability before a commit (40 s) → impact + architecture (30 s).

## Risks to verify first (Day-1 spike)

1. `rovo:mcp` module availability/shape on the provisioned dev site.
2. Teamwork Graph API access from Forge and what relationships it returns.
3. Creating issue types / Fix Versions / Confluence pages from an app (sample project).
4. Rovo agent invoking Forge actions on the dev site.

If a module is unavailable, drop that surface; the core (rule engine + project page + Confluence evidence + Rovo agent) must stand alone.

## Left to the builder

Exact UI layout and visual design (Atlassian design tokens), caching strategy, permission scopes, how the matrix handles very large releases (pagination/virtualization), file structure, test framework choice.
