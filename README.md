# Traceline

**Is this release ready to ship? Traceline answers from your Jira links, not from a spreadsheet.**

Teams that build regulated or safety-critical software (medical devices, automotive, aerospace, fintech)
must show that every requirement in a release is covered by a passing test, and every known risk has
a mitigation. Today that proof is a traceability matrix someone rebuilds by hand before each audit.
It is out of date the day it is finished.

Traceline builds that matrix live from Jira, flags every gap, and publishes a dated evidence snapshot
to Confluence in one click. The same checks are available to Rovo and, through MCP, to any coding agent.

Built for [Atlassian Codegeist 2026](https://codegeist2026.devpost.com/) on Forge.

## What it does

| Where | What you get |
| --- | --- |
| **Jira project page** "Release Evidence" | Pick a release. See the share of requirements traced, blocker and warning counts, every gap grouped by rule, and the traceability matrix (requirement → risks, design pages, tests, changes). |
| **Jira issue panel** "Traceability" | On any work item: its role, its release score, its own gaps and everything linked to it. |
| **Confluence** | "Publish evidence" creates an immutable snapshot page under a per-release parent page, credited to the person who published it. |
| **Rovo agent** "Traceline Auditor" | Ask "Are we ready to ship GlucoFlow 2.3?" and get the verdict, score and blockers by issue key. |
| **MCP tools** | The same four actions for Claude Code, Cursor or any MCP client. See [docs/skill.md](docs/skill.md). |
| **Sample release** | One click creates a fictional insulin-pump release ("GlucoFlow 2.3") with one example of every gap, and one click removes it. |

### Gap rules

| Rule | Severity | Meaning |
| --- | --- | --- |
| G1 | Blocker | Requirement has no linked test |
| G2 | Blocker | A linked test has not passed (is not done) |
| G3 | Blocker | Risk in the release has no mitigating requirement |
| G4 | Warning | Requirement has no linked Confluence design page |
| G5 | Warning | Change in the release is not traced to a requirement |
| G6 | Warning | Requirement itself is not done |
| G7 | Warning | Merged pull request with no linked requirement (planned: skipped until pull request state is available) |

A release is **ready** when it has at least one requirement and zero blockers. The score is the share
of requirements with no blocker.

### How roles are decided (zero configuration)

1. A label wins: `trace-requirement`, `trace-risk`, `trace-test`.
2. Otherwise the issue type: Requirement, Risk / Hazard, Test / Test case / Verification.
3. If the project has no Requirement type, Stories are requirements and Epics group them.
4. Everything else in the release is a change.

## Try it in two minutes

1. Install Traceline in Jira (install link on the Devpost page), then connect it to Confluence on the same site
   (Atlassian Administration → Connected apps → Traceline). It is one installation shared by both.
2. Open any Jira software project → **Release Evidence** tab. Click **Allow access** the first time.
3. Click **Try the GlucoFlow sample release** and confirm. About 20 seconds later you see 75% traced,
   4 blockers and 4 warnings.
4. Click **Publish evidence**, then open the Confluence page from the success message.
5. Open Rovo, pick **Traceline Auditor**, and ask "Are we ready to ship GlucoFlow 2.3?".
6. When done, click **Remove sample data**.

## Security and data

- Every Jira and Confluence call runs **as the current user** (`asUser()`), so nobody sees an issue or
  page they couldn't open themselves. Items a user can't see are counted and left out, never leaked.
- No data leaves Atlassian: the app declares no external egress.
- Forge storage holds only per-project settings (last Confluence space used, sample bookkeeping).
- Scopes and why each is needed:

| Scope | Used for |
| --- | --- |
| `read:jira-work` | Read releases, issues, links and remote links |
| `write:jira-work` | Create and remove the sample work items and links |
| `manage:jira-project` | Create and remove the sample release (fix version) |
| `read:space:confluence`, `read:page:confluence` | Pick a space, find the evidence parent page |
| `write:page:confluence` | Publish evidence snapshots and sample design pages |
| `delete:page:confluence` | Remove the sample design pages |
| `storage:app` | Per-project settings |

## Architecture

```
Jira project page / issue panel (Custom UI, React, Atlassian design tokens)
        │ invoke()
        ▼
src/index.js  resolvers ─┐
src/actions.js Rovo actions + MCP tools ─┤
                         ▼
               src/service.js  (asUser Jira, Confluence, Teamwork Graph calls)
                  │                    │
     src/jira.js, src/links.js    src/evidence.js, src/sample.js
                  │
                  ▼
     src/engine/roles.js + src/engine/trace.js   ← pure, unit tested
```

The engine is pure JavaScript with no Forge imports, so every rule is tested against a fixture
release (`test/fixtures/glucoflow.js`). The UI, the Rovo agent and the MCP tools all call the same
service functions, so they always give the same answer.

## Develop

Requirements: Node 24.22 or newer, the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/),
and an Atlassian developer site.

```bash
npm install
npm install --prefix static/app
npm test            # unit tests (node:test, no framework)
npm run build       # builds the Custom UI into static/app/build
npm run lint        # forge lint
```

To run your own copy, register it under your account first (`forge register`), then:

```bash
npm run deploy:dev
forge install --site <your-site>.atlassian.net --product jira -e development
forge install --site <your-site>.atlassian.net --product confluence -e development
```

### Repository layout

```
manifest.yml               Forge modules, scopes, Rovo metadata
src/                       Backend (resolvers, Rovo actions, services)
src/engine/                Pure traceability engine
static/app/                Custom UI (Vite + React)
skills/traceline-auditor/  Rovo skill instructions
test/                      Unit tests and fixtures
docs/                      Design spec, implementation plan, MCP guide, spike findings
```

### Contributing

- Branch from `main` as `feat/…`, `fix/…` or `docs/…`; open a pull request; CI runs tests and the UI build.
- Commit messages use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- New engine behaviour starts with a failing test in `test/`.

## Limits

- One hop of links plus parent and child rollup; no transitive chains.
- Up to 50 requirements per response for Rovo and MCP (the page shows all).
- G7 is skipped until pull request state is available from Atlassian's APIs; the page says so.
- If Jira throttles a design-link lookup, that requirement is reported as "couldn't check" rather than as a G4 gap.

## License

[MIT](LICENSE)
