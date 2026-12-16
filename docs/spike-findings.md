# Spike findings (Task 0) — 2026-12-16

Site: https://one-atlas-tbji.atlassian.net (cloudId d343f19a-3075-4bdf-99a9-bc1e5f533b37)
App: traceline, id `0f09b5ac-7a91-449d-ba48-700c0f47ecdb`, dev env `48578e21-0c41-4188-b27d-d31eb4b16fef`
Toolchain: Node 24.24.0 (nvm default), Forge CLI 16.2.0, runtime `nodejs24.x`.

| Surface | Result | Notes |
|---|---|---|
| `jira:projectPage` Custom UI (Vite + React 18) | ✅ | Shows as "Release Evidence (Dev)" under project "More" tabs. URL `/jira/software/projects/<KEY>/apps/<appId>/<envId>`. |
| `rovo:agent` + `action` | ✅ | Agent "Traceline Auditor" found in Rovo agent picker; action ran and returned JSON, agent rendered it. |
| `rovo:mcp` + `app.rovo` | ✅ deploys | Manifest accepted. Live client test deferred to Task 9 (admin must enable third-party MCP clients; endpoint `https://mcp.atlassian.com/forge/0f09b5ac-7a91-449d-ba48-700c0f47ecdb`). |
| Teamwork Graph `requestTeamworkGraph` (asUser) | ⚠️ reachable, queries fail server-side | HTTP 200 with errors. `jiraWorkItemHierarchy` → "In evaluation not implemented yet" (OperationNotSupported), any kind. `jiraWorkItemDevelopmentArtifacts` → `PERMISSION_RATE_LIMITED` (retryable). `JiraWorkItem.title` does not exist. Introspection blocked. Operation names must be `company_operation`, both ≥ 3 chars. |
| Jira REST asUser | ✅ | No consent prompt needed for dev install. |

## Decisions
- **Ruling:** Jira REST (`issuelinks`, `parent`, remote links) is the primary link source. TWG is called as enrichment for PRs (`jiraWorkItemDevelopmentArtifacts`) and linked items; any error → `prs: null` and fallback, per spec. Retry TWG later in the week; if it starts working, it becomes primary for PRs.
- Demo project candidate on site: `MOBL` (Mobile Dev) has fix versions ("Version 1.0") and links — use for judge-simulation.
- Working manifest snippets: see `manifest.yml` at commit after this file.
