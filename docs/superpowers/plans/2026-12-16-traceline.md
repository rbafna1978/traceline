# Traceline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Forge app that computes live release traceability (requirement → risk → design → test → change) for a Jira Fix Version, flags gaps, publishes Confluence evidence snapshots, and exposes it all to Rovo and MCP.

**Architecture:** One Forge app. A pure, unit-tested engine (`src/engine/`) turns normalized Jira/Confluence/TWG data into a trace result. Thin fetch adapters feed it; resolvers (Custom UI), Rovo actions and MCP tools all call the same `getReleaseTrace()` service. One Custom UI React bundle serves both the project page and issue panel, branching on `moduleKey`.

**Tech Stack:** Forge (`@forge/api`, `@forge/resolver`, `@forge/bridge`, `@forge/kvs`), Node runtime `nodejs24.x`, React + Vite for Custom UI, Atlassian design tokens via `view.theme.enable()` (CSS vars, no Atlaskit component deps), `node:test` for tests (no test framework dep). ESM throughout.

**Spec:** `docs/superpowers/specs/2026-12-16-release-evidence-design.md`

## Global Constraints

- Forge only, no external backend, no API keys, no own LLM calls.
- All product API calls `asUser()`; never `asApp()` for reads that reach the user.
- Gap rule IDs, severities and messages exactly as the spec table (G1–G7). Score = traced reqs ÷ all reqs ×100, rounded; ready = zero blockers.
- Role labels: `trace-requirement`, `trace-risk`, `trace-test`. Sample label: `traceline-sample`. Sample version name: `GlucoFlow 2.3`.
- Evidence page titles: parent `Release Evidence — {projectKey} {versionName}`, snapshot `Release Evidence — {projectKey} {versionName} — {YYYY-MM-DD HH:mm} UTC`.
- JQL always uses version **id**, never name.
- `app.rovo` block required (tag ≤ 8 chars, description ≤ 100, keywords ≤ 50 chars total) because of `rovo:mcp`/`rovo:skill`.
- No claim of "compliance" or "certified" in any UI copy.
- Ponytail: no dependency without need; `ponytail:` comment on deliberate ceilings.
- Before each phase invoke the skills listed in PLAN.md §5; verification-before-completion before marking any task done.

## Review Focus

1. **Release with zero requirements** → `score: null`, UI shows empty state with "Create sample project", never `NaN%`. *(Task 2 test, Task 6 UI)*
2. **Link to an issue the user can't see / in another project** → shown as `unavailable` ref, never crashes, still counts as a link only if role is known. *(Task 3 test)*
3. **Release over 100 issues** → JQL paginated via `nextPageToken` until exhausted. *(Task 3 test)*
4. **Duplicate / bidirectional links** (A→B and B→A, or two link types) → each related issue appears once per row. *(Task 2 test)*
5. **Missing TWG scope / TWG unavailable** → returns `null` for PRs, G7 skipped, design docs fall back to remote links; UI shows "PR data unavailable". *(Task 4 test)*

---

### Task 0: Spike — prove every module on the dev site (no TDD, throwaway allowed)

Skills: forge-app-builder, forge-debugger.

**Files:** Create `spike/` (deleted after), `docs/spike-findings.md`.

- [ ] Confirm dev site: `forge site provision` prints URL; record it in `docs/spike-findings.md`.
- [ ] `forge create` (Custom UI Jira project page template) in `spike/`; add a `rovo:agent` with one `action` (GET, returns `{ok:true, ts}`), a `rovo:mcp` listing that action, and `app.rovo`.
- [ ] Add a resolver calling `api.asUser().requestTeamworkGraph()` with a curated/persisted query for a Jira issue's related Confluence pages and PRs; log raw result. Look up the real relationship names in the TWG relationship-types docs.
- [ ] `forge deploy -e development && forge install --demo-site`. Verify: page renders; Rovo chat finds the agent and the action runs; MCP endpoint lists the tool (admin enables third-party clients); TWG returns data or empty.
- [ ] Write `docs/spike-findings.md`: per module ✅/❌, exact working manifest snippet, TWG query + relationship names that worked, any scopes needed. **Any ❌ → drop that surface from later tasks and note it.**
- [ ] Delete `spike/`. Commit findings.

### Task 1: Repo scaffold + role detection

Skills: test-driven-development, ponytail.

**Files:**
- Create: `manifest.yml` (from spike's working snippet, app id from spike), `package.json` (`"type":"module"`, `"test":"node --test test/"`), `.gitignore`, `src/engine/roles.js`, `test/roles.test.js`

**Interfaces:**
- Produces: `detectRoleMap(projectIssueTypeNames: string[], override?: {[typeName]: Role}) → {[typeNameLower]: Role}`; `roleOf(issue: Issue, roleMap) → 'requirement'|'risk'|'test'|'change'|'grouping'`
- `Issue` (shared normalized type, define in a JSDoc typedef in `roles.js`): `{ key, summary, type, status, statusCategory: 'new'|'indeterminate'|'done', labels: string[], fixVersionIds: string[], parentKey: string|null, links: {key, linkType}[], url, unavailable?: true }`

- [ ] Tests:
  - `roleOf` with label `trace-risk` on a Story → `'risk'` (label beats type).
  - Project types `['Requirement','Story','Epic','Test','Risk']`: Story → `'change'`, Epic → `'change'`, Requirement → `'requirement'`.
  - Project types `['Story','Epic','Task','Bug']`: Story → `'requirement'`, Epic → `'grouping'`, Bug → `'change'`.
  - `Test Case`, `Verification` → `'test'`; `Hazard` → `'risk'`; matching is case-insensitive.
  - override `{Task:'requirement'}` beats both label-less type default.
- [ ] Run `npm test` → fail. Implement. Run → pass. Commit.

### Task 2: Trace engine + gap rules

Skills: test-driven-development.

**Files:** Create `src/engine/trace.js`, `test/trace.test.js`, `test/fixtures/glucoflow.js` (in-memory release with one of each gap — reused by Tasks 7 and 8).

**Interfaces:**
- Consumes: `roleOf`, `Issue`.
- Produces: `buildTrace(data: ReleaseData, roleMap) → TraceResult`
  - `ReleaseData = { version: {id, name}, projectKey, issues: Issue[], inReleaseKeys: string[], pages: {[issueKey]: Ref[]}, prs: {[issueKey]: (Ref & {state})[]} | null }`
  - `Ref = { key?, title, url, statusCategory?, unavailable? }`
  - `TraceResult = { rows: Row[], gaps: Gap[], score: number|null, ready: boolean, counts: {requirements, blockers, warnings}, prsAvailable: boolean }`
  - `Row = { requirement: Ref, risks: Ref[], designs: Ref[], tests: (Ref & {passed})[], changes: Ref[], gapRules: string[] }`
  - `Gap = { rule: 'G1'..'G7', severity: 'blocker'|'warning', issueKey, message }`
- Rules exactly per spec table; parent/child rollup and one-hop scope per spec "Release scope" and "Relationships". Messages, e.g. G1: `"{key} has no linked test"`, G2: `"{key} has tests that have not passed: {keys}"`, G3: `"Risk {key} has no mitigating requirement"`, G4: `"{key} has no linked design document"`, G5: `"{key} is in the release but not traced to a requirement"`, G6: `"{key} is not done"`, G7: `"{key} has a merged pull request but no linked requirement"`.

- [ ] Tests (one per rule using the fixture, asserting exact `rule`, `severity`, `issueKey`), plus:
  - fixture: `score === 75`-style exact value computed from fixture (write fixture so 9 of 12 reqs traced → `75`), `ready === false`, counts exact.
  - zero requirements → `score === null`, `ready === false`, `rows.length === 0`.
  - A↔B linked twice both directions → B appears once in row.
  - Test linked to a child Story of REQ counts for REQ (rollup); Test linked only to a Risk of REQ does **not** satisfy G1.
  - `prs === null` → no G7, `prsAvailable === false`.
  - Risk without fix version linked to in-release REQ appears in row but is not checked by G3.
- [ ] Fail → implement → pass → commit.

### Task 3: Jira fetch adapter

Skills: forge-connector, test-driven-development.

**Files:** Create `src/jira.js`, `test/jira.test.js`.

**Interfaces:**
- Produces:
  - `normalizeIssue(raw, siteUrl) → Issue` (pure; maps `fields.issuetype.name`, `status.statusCategory.key`, `issuelinks[].inwardIssue|outwardIssue`, `parent.key`, `fixVersions[].id`)
  - `searchAll(jql, fields, requestFn) → raw[]` (POST `/rest/api/3/search/jql`, loops `nextPageToken`; `requestFn` injected for tests)
  - `listVersions(projectKey) → {id, name, released, releaseDate}[]`
  - `getProjectIssueTypes(projectKey) → string[]`
  - `fetchReleaseIssues(projectKey, versionId) → {issues: Issue[], inReleaseKeys}` (query 1: `project = X AND fixVersion = <id>`; query 2: `key in (...)` for one-hop linked keys + children `parent in (...)`, chunked at 100 keys)
- [ ] Tests: `normalizeIssue` on a recorded raw JSON fixture (copy one real response from spike into `test/fixtures/raw-issue.json`); `searchAll` with a fake `requestFn` returning 3 pages → 250 issues; linked key missing from second query → `{key, unavailable: true}` Ref.
- [ ] Fail → implement → pass → commit.

### Task 4: Confluence pages + PRs adapter (TWG with fallback)

Skills: forge-connector, teamwork-graph-context.

**Files:** Create `src/links.js`, `test/links.test.js`.

**Interfaces:**
- Produces: `fetchLinkedArtifacts(issueKeys: string[]) → { pages: {[key]: Ref[]}, prs: {[key]: Ref[]} | null }`
  - Primary: TWG query from spike findings. Fallback for pages: `GET /rest/api/3/issue/{key}/remotelink`, keep entries whose `object.url` contains `/wiki/`. PRs: TWG only; on error/empty-because-no-scope → `prs: null`.
  - `normalizeRemoteLinks(raw[]) → Ref[]` (pure)
- [ ] Tests: `normalizeRemoteLinks` filters non-Confluence links; TWG function throwing → `prs === null` and pages from fallback.
- [ ] Fail → implement → pass → commit.

### Task 5: Service + resolvers

**Files:** Create `src/service.js`, `src/index.js`. Modify `manifest.yml` (function + resolver + scopes `read:jira-work`, `write:jira-work`, `read:confluence-content.all`, `write:confluence-content`, `read:page:confluence`, TWG `read:graph:*` from spike, `storage:app`).

**Interfaces:**
- Produces: `getReleaseTrace(projectKey, versionId) → TraceResult & {version, projectKey, generatedAt}`; `getIssueTrace(issueKey) → {role, row: Row|null, gaps: Gap[]}` (finds the issue's first fix version; if none, traces just that issue); `getConfig(projectKey)`/`setConfig(projectKey, cfg)` via `@forge/kvs` key `config:{projectKey}`.
- Resolver keys: `listVersions`, `getReleaseTrace`, `getIssueTrace`, `publishEvidence`, `createSample`, `removeSample`.
- [ ] `forge lint` clean. Deploy, call `getReleaseTrace` via `forge tunnel` on spike data; response matches `TraceResult` shape. Commit.

### Task 6: Custom UI — project page + issue panel

Skills: ui-ux-pro-max, atlassian-design, dataviz, design:ux-copy, modern-web-guidance. Then design:design-critique + design:accessibility-review on screenshots.

**Files:** Create `static/app/` (Vite React: `index.html`, `src/main.jsx`, `src/ReleasePage.jsx`, `src/IssuePanel.jsx`, `src/Matrix.jsx`, `src/styles.css`). Manifest: one resource `main` → `static/app/build`; `jira:projectPage` "Release Evidence"; `jira:issuePanel` "Trace".

- Project page: release `<select>` (unreleased first) → score ring (dataviz), blocker/warning counts, "Ready to release" / "Not ready" badge, matrix (rows = requirements; columns Risks, Design, Tests, Changes; red cell = gap, each item a link), gap list grouped by rule, buttons "Publish evidence to Confluence" (space key input, remembered in kvs) and "Create sample project" (only when `counts.requirements === 0`), "Remove sample data" (when sample label present). Loading skeleton, error banner with retry.
- Issue panel: role chip, linked items by role, its gaps, link to project page.
- [ ] Build (`npm run build` in `static/app`), deploy, open on dev site via browser; screenshot both empty and populated states. Run design-critique + accessibility-review; fix findings. Commit.

### Task 7: Evidence publisher

**Files:** Create `src/evidence.js`, `test/evidence.test.js`.

**Interfaces:**
- Produces: `renderEvidence(trace, {generatedBy, generatedAt}) → string` (Confluence storage format XHTML, pure); `publishEvidence(projectKey, versionId, spaceKey) → {url, title}` (find/create parent page by exact title in space via `/wiki/api/v2/pages?title=`, then create child snapshot; v2 API).
- [ ] Tests on `renderEvidence(glucoflowTrace)`: contains snapshot metadata, every requirement key, every gap message; HTML-escapes `<script>` in a summary; status macro colors green/red per row.
- [ ] Fail → implement → pass → publish once on dev site, open page → commit.

### Task 8: Sample project create/remove

**Files:** Create `src/sample.js`, `src/sample-data.js` (GlucoFlow content: ~12 reqs, 5 risks, 14 tests, 8 changes, 3 design pages, gaps exactly as `test/fixtures/glucoflow.js`), `test/sample.test.js`.

**Interfaces:**
- Produces: `createSample(projectKey, spaceKey) → {versionId, created: number}`; `removeSample(projectKey) → {deleted: number}`.
- Uses the project's existing issue types: picks first of Story/Task for all, roles via labels; creates version `GlucoFlow 2.3`, issues, links (`Relates` link type, or first available), remote links to created Confluence pages; transitions issues to Done where the fixture says done (first transition into statusCategory done).
- [ ] Test (pure): `planSample(availableTypes, linkTypes) → ops[]` produces counts above and every issue labeled `traceline-sample`. Then run on dev site in a fresh project: trace result rules match fixture (G1–G6 each present). Remove → zero `traceline-sample` issues, version gone. Commit.

### Task 9: Rovo agent, actions, skill, MCP

Skills: forge-app-builder.

**Files:** Create `src/actions.js`, `prompts/auditor.md`, `skills/traceline-auditor/SKILL.md`, `docs/skill.md` (open-source skill for Claude Code / Cursor pointing at `https://mcp.atlassian.com/forge/<appId>`). Modify `manifest.yml`.

**Interfaces:**
- Actions (keys ≤ 64 chars, all call service): `get-release-trace` (GET; inputs `projectKey`, `versionName` — resolve name→id via `listVersions`, case-insensitive; also accept `context.jira`), `find-release-gaps` (GET; same inputs; returns gaps + score only), `get-issue-trace` (GET; `issueKey`), `publish-release-evidence` (CREATE; + `spaceKey`).
- Action responses are compact JSON (max ~50 rows; `ponytail: truncate rows >50 with note`) so the agent doesn't hit the 5 MB limit.
- `rovo:agent` "Auditor": prompt from `prompts/auditor.md` — never invent links; only report what actions return; always cite issue keys; say "not ready" when any blocker. Conversation starters: "Are we ready to ship {version}?", "What is blocking the release?", "Show the trace for this issue", "Publish release evidence".
- `rovo:skill` `traceline-auditor` with `dependencies.tools` = the 3 GET actions.
- `rovo:mcp` key `traceline-mcp`, name `Traceline`, tools = all 4 actions. `app.rovo`: tag `trace`, short description, keywords `traceability, release, audit`.
- [ ] Deploy; in Rovo chat ask "Are we ready to ship GlucoFlow 2.3?" → answer lists blockers with keys matching UI. From Claude Code via MCP, call `find-release-gaps` → same gaps. Commit.

### Task 10: Config (P2 — cut first if behind schedule)

**Files:** Modify `static/app` (settings drawer on project page), `src/service.js`.
- Role override per issue type and per-rule on/off, saved via `setConfig`. `buildTrace` filters disabled rules.
- [ ] Test in `trace.test.js`: disabling G4 removes all G4 gaps and does not change score. Commit.

### Task 11: Judge simulation + reviews

Skills: code-review, security-review, forge-security-review, forge-cost-optimizer, ponytail-review, design:accessibility-review, engineering:testing-strategy, verification-before-completion.

- [ ] In a **new plain Scrum project** (Story/Epic/Bug only, no labels): page loads, shows Stories as requirements with gaps, no crash. Then with labels. Then sample create/remove.
- [ ] Run each review skill; fix every confirmed finding. `npm test` and `forge lint` clean. Commit.

### Task 12: Ship

Skills: engineering:deploy-checklist, engineering:documentation.

- [ ] `forge deploy -e production`; Developer console → Distribution → enable sharing → install link; install on dev site via the link and smoke test.
- [ ] README: what it is, install link, judge quick-start (3 steps: install → open project → Release Evidence → Create sample project), MCP setup, architecture diagram, scopes and why.
- [ ] Marketplace: user creates partner profile; submit listing; record review ticket URL.
- [ ] Push public GitHub repo (with user's OK). Commit.

### Task 13: Pitch

Skills: ui-ux-pro-max:slides, banner-design, remove-ai-writing-signs, design:ux-copy.

- [ ] Video script (≤ 4:30) per spec "Demo story" with timestamps and on-screen actions; title/outro cards and thumbnail; capture screen (user records voiceover); assemble with ffmpeg; no copyrighted music.
- [ ] Devpost text: problem, who, how it works, tech requirement explanation, bonus write-ups (Rovo agent, MCP, TWG, Marketplace), testing instructions. Run remove-ai-writing-signs.
- [ ] User uploads to YouTube (public) and submits on Devpost by **Dec 20**.
