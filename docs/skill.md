# Use Traceline from Claude Code, Cursor or any MCP client

Traceline exposes its release-readiness checks as MCP tools through Atlassian's Forge MCP gateway.
External coding agents can ask "is this release ready?" and get the same answer as the Jira page
and the Rovo agent, using the caller's own Jira permissions.

## 1. One-time setup (site admin)

External MCP access is off by default. A site or org admin turns it on per site in Atlassian
Administration: **Apps → Sites → your site → Connected apps → Traceline → View app details**, then
under **Tools** selects **Enable tools** ("Expose tools to MCP-compatible apps"). If Traceline is
installed in both Jira and Confluence, enable it on each installation.

## 2. Add the server

Endpoint:

```
https://mcp.atlassian.com/forge/0f09b5ac-7a91-449d-ba48-700c0f47ecdb
```

Claude Code:

```bash
claude mcp add --transport http traceline https://mcp.atlassian.com/forge/0f09b5ac-7a91-449d-ba48-700c0f47ecdb
```

Cursor (`.cursor/mcp.json`):

```json
{ "mcpServers": { "traceline": { "url": "https://mcp.atlassian.com/forge/0f09b5ac-7a91-449d-ba48-700c0f47ecdb" } } }
```

The first call opens an Atlassian sign-in; tools then run as you.

## 3. Tools

| Tool | Inputs | Returns |
| --- | --- | --- |
| `find-release-gaps` | `projectKey`, `versionName` (optional) | verdict, score, blockers and warnings |
| `get-release-trace` | `projectKey`, `versionName` (optional) | the above plus the requirement matrix (max 50 rows) |
| `get-issue-trace` | `issueKey` | one work item's role, links and gaps |
| `publish-release-evidence` | `projectKey`, `versionName`, `spaceKey` | URL of a new Confluence evidence snapshot |

`publish-release-evidence` creates a Confluence page as you. Unlike the Rovo agent, an MCP client may call it without asking you first, so tell your agent to confirm before publishing.

## 4. Agent skill (paste into your agent's skills or CLAUDE.md)

```markdown
---
name: release-readiness
description: Check whether a Jira release is traced and ready to ship before merging release branches or tagging.
---
Before tagging a release or merging a release branch, call the Traceline `find-release-gaps` tool
with the Jira project key and release name. If the verdict is "Not ready to release", stop and list
the blockers (G1 untested requirement, G2 failed test, G3 unmitigated risk) by issue key. Do not
tag the release until the user confirms. Never invent issue keys that the tool did not return.
```
