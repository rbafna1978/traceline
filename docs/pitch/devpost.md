# Devpost submission: Traceline

Paste each section into the matching Devpost field.

## Project name

Traceline

## Tagline (one line)

Live release traceability for Jira: every requirement, risk and test, checked before you ship.

## Category

Apps for Specialized Industries

## Bonus prize

Best app with Atlassian MCP

## Built with

forge, jira, confluence, rovo, rovo-agents, atlassian-mcp, javascript, react, vite, node.js

## Links

- Repository: https://github.com/rbafna1978/traceline
- Installation link: (paste from the developer console, Traceline → Distribution)
- Video: (YouTube link after upload)

---

## Inspiration

Teams that build medical devices, cars, aircraft or payment systems have to prove that every requirement in a release was tested and every known risk has a control. Auditors call this a traceability matrix. In most teams it lives in a spreadsheet that someone rebuilds by hand before each audit, copying issue keys out of Jira one at a time. It is out of date the day it is finished, and the gaps it should catch (a requirement with no test, a risk nobody handled) are exactly the rows people miss when they are tired.

The links already exist in Jira. Nobody was reading them as a whole.

## What it does

Traceline reads a Jira release (fix version) and builds the matrix live from the issue links people already make.

- **Release Evidence page (Jira project page).** Pick a release and see the share of requirements that are fully traced, a ready or not-ready verdict, every gap grouped by rule, and the full matrix: requirement → risks, design pages, tests, changes.
- **Traceability panel (Jira work item).** On any work item: its role, the release score, its own gaps and everything linked to it.
- **Publish evidence (Confluence).** One click writes a dated, read-only snapshot page into a Confluence space, under a parent page per release, with the publisher mentioned. That page is the evidence you hand to an auditor.
- **Traceline Auditor (Rovo agent).** Ask "Are we ready to ship Dosaro 2.3?" and it answers with the verdict, the score and each blocker by issue key. It never invents keys and never calls a release compliant.
- **MCP tools.** The same four actions are exposed through the Atlassian MCP server, so a coding agent in a terminal or IDE can ask the same question and get the same answer.
- **Sample release.** One click creates "Dosaro 2.3", a fictional insulin pump firmware release with one example of every gap, so anyone can try it in under a minute. One click removes it.

Seven rules decide the verdict:

| Rule | Severity | Meaning |
| --- | --- | --- |
| G1 | Blocker | Requirement has no linked test |
| G2 | Blocker | A linked test has not passed |
| G3 | Blocker | Risk in the release has no mitigating requirement |
| G4 | Warning | Requirement has no linked Confluence design page |
| G5 | Warning | Change in the release is not traced to a requirement |
| G6 | Warning | Requirement itself is not done |
| G7 | Warning | Merged pull request with no requirement (skipped until PR state is available) |

A release is ready when it has requirements and zero blockers. It needs no setup: roles come from labels (`trace-requirement`, `trace-risk`, `trace-test`) or issue types, and Stories count as requirements when a project has no Requirement type.

## How I built it

- **Forge, Runs on Atlassian.** The app has no servers of its own and declares no external network access. Jira and Confluence data never leave Atlassian.
- **Every call runs as the user** (`asUser()`), so nobody sees an issue or page they could not open themselves. Items a user cannot see are counted and left out.
- **A pure engine.** The rules live in plain JavaScript with no Forge imports (`src/engine`), tested with Node's built-in test runner against a fixture release that plants one case per rule. 46 tests run in CI on every pull request.
- **One service layer for every surface.** The Jira page, the issue panel, the Rovo agent and the MCP tools all call the same functions, so they can never disagree. I checked this live: the page, the agent and an external MCP client all reported the same 75% and the same four blockers.
- **Custom UI** in React with Atlassian design tokens, so it follows the user's light or dark theme.
- **One installation.** The manifest declares Jira as required and Confluence as optional, so a site gets one installation, one agent and one set of tools.

## Challenges I ran into

- **Consent loops.** Any REST call that needs a scope the manifest lacks sends the user into an endless "Allow access" loop. I hit it twice (a user lookup and creating a release) and fixed both by removing the call or adding the one scope it needed.
- **Empty response bodies.** Creating an issue link returns 201 with no body, which crashed JSON parsing halfway through building the sample. A small `readJson` helper, written test-first, fixed it.
- **Throttling made false gaps.** On a big release, Jira rate limits made some design-link lookups fail, and the first version reported those as "no design document". Lookups now run in batches, and a failed lookup is shown as "couldn't check" instead of a gap, because evidence must never claim something it did not see.
- **The 25-second limit.** Building the 31-item sample (issues, links, design pages, transitions) had to fit in one resolver call. Creating pages in parallel and running links and transitions as concurrent batches got it well under the limit.
- **Two agents.** Installing in Jira and Confluence first produced two separate installations and two copies of the agent. Declaring app compatibility fixed it.
- **Teamwork Graph.** I planned to use it for pull request data, but the queries I needed were not available yet, so G7 stays switched off and the page says so instead of guessing.

## Accomplishments I'm proud of

- The same answer everywhere: page, issue panel, Rovo agent and an external MCP client, checked live.
- A security review found a way for one project's user to change another project's verdict. I removed the feature that allowed it before shipping.
- A judge can go from install link to a full, realistic release audit in about a minute with the sample.

## What I learned

- In evidence software, "unknown" and "missing" are different answers, and mixing them up is the worst bug you can ship.
- Forge's rules (scopes, timeouts, installation model) shape the design more than the UI does, so I spiked every surface on day one before writing features.

## What's next

- Pull request checks (G7) once pull request state is available from Atlassian's APIs.
- A project settings page for custom role mapping, with a project-admin permission check.
- Release-over-release comparison: what got better or worse since the last snapshot.
- Requirements that live in Confluence pages, not only Jira.

---

## How Traceline meets the technology requirement

Traceline is a Forge app (`manifest.yml`, runtime nodejs24.x) that integrates with Jira, Confluence and Rovo:

- `jira:projectPage` and `jira:issuePanel` (Custom UI) read releases, issues, issue links and remote links through the Jira REST API as the user.
- It writes Confluence pages through the Confluence REST API v2 for evidence snapshots and sample design pages.
- `rovo:agent` "Traceline Auditor" with four `action` modules and a reusable `rovo:skill`.
- `rovo:mcp` exposes the four actions as tools on the Atlassian MCP server.
- Forge KVS storage keeps the last Confluence space used per project.

## Bonus prize write-up: Best app with Atlassian MCP

Traceline's `rovo:mcp` module exposes four tools through the Atlassian MCP server:

| Tool | Inputs | Returns |
| --- | --- | --- |
| `get-release-trace` | projectKey, versionName | Verdict, score, counts, gaps and the matrix as issue keys |
| `find-release-gaps` | projectKey, versionName | Verdict, score and gaps only |
| `get-issue-trace` | issueKey | One work item's role, links and gaps |
| `publish-release-evidence` | projectKey, versionName, spaceKey | URL of a new Confluence evidence page |

Responses are compact JSON built for agents: keys instead of URLs, lists capped at 50 with a note, and a plain `{error}` that tells the agent what to ask for next. The repository includes `docs/skill.md`, an open guide that shows an admin how to enable the tools and a developer how to connect a client, plus a skill file users can add to their own agents.

I tested it end to end from a terminal-based MCP client: it signed in through Atlassian OAuth, called `find-release-gaps` for the sample release in my test project, and returned "Not ready to release, 75%" with the same four blockers the Jira page showed. A release manager in Jira, a Rovo chat and a developer's coding agent all get one source of truth.

The same actions also power the Rovo agent and the reusable `rovo:skill`, so the app qualifies for Best Agents too. I'm entering it for MCP.

---

## Testing instructions for judges

Needs a Jira Cloud site with Confluence and Rovo, and a **company-managed software project** (team-managed projects may block creating the sample release).

1. Open the installation link and install Traceline on your site. It installs in Jira and connects to Confluence as one installation.
2. If Confluence was not connected during install, connect it from Atlassian Administration → Apps → Sites → your site → Connected apps → Traceline.
3. In your Jira project, open the **Release Evidence** tab (under "More" if hidden). Click **Allow access** the first time.
4. Pick a Confluence space in the page, then click **Try the Dosaro sample release** and confirm. In about 20 seconds you see 75% traced, 4 blockers and 4 warnings, with every gap listed.
5. Click any work item key, for example the risk listed under "Risks without a mitigation", and open the **Traceability** panel on it.
6. Back on the page, click **Publish evidence** and open the Confluence page from the success message.
7. Open Rovo, choose **Traceline Auditor** and ask: "Are we ready to ship Dosaro 2.3 in project <your project key>?"
8. Optional, MCP: an org admin enables tools in Connected apps → Traceline → Tools → Enable tools. Then connect any MCP client to `https://mcp.atlassian.com/forge/0f09b5ac-7a91-449d-ba48-700c0f47ecdb` (steps in `docs/skill.md`).
9. When done, click **Remove sample data**. It deletes the 31 sample work items, the release and the three design pages. Evidence pages you published stay.
