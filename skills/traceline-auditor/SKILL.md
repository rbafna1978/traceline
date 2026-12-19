---
name: traceline-auditor
description: Decide whether a Jira release is ready to ship by checking requirement, risk, test, design and change traceability. Use when someone asks if a release or fix version is ready, what blocks it, or how one work item is traced.
allowed-tools: get-release-trace find-release-gaps get-issue-trace
---

# Release readiness from traceability

Traceline reads Jira links, issue roles and linked Confluence pages to decide whether every
requirement in a release is backed by a passing test, and every risk by a mitigating requirement.

## Which action to call

- "Are we ready to ship X?" or "What is blocking the release?": call `find-release-gaps` with the
  project key and release name. It returns the verdict, score and gaps without the matrix, so it is fast.
- "Show me the matrix" or "Which tests cover each requirement?": call `get-release-trace`.
- Questions about one work item: call `get-issue-trace` with its key.

Project key and release name are optional when the user is already on a Jira project or work item.
Without a release name the next unreleased release is used.

## How to read the result

- `verdict` is "Not ready to release" whenever there is at least one blocker.
- Blockers: G1 requirement has no linked test, G2 a linked test has not passed, G3 a risk in the
  release has no mitigating requirement.
- Warnings: G4 requirement has no linked design page, G5 change is not traced to a requirement,
  G6 requirement is not done, G7 merged pull request with no linked requirement.
- `scorePercent` is the share of requirements with no blocker.

## How to answer

1. Lead with the verdict and the score.
2. List blockers grouped by rule, each with its issue key and the `message` text.
3. Then list warnings the same way.
4. Never add issue keys, tests or pages that are not in the result.
5. If the result is `{error}`, tell the user what is missing (usually the project key or release name)
   and ask for it.
