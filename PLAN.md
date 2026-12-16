# Codegeist 2026 — Win Plan

## 1. What the rules actually reward

| Fact | Implication |
|---|---|
| Deadline **Tue Dec 22, 12:00 PM PT** (1:30 AM IST Dec 23). Today is Dec 16. | Our 3-day build = Dec 16–19. Dec 20–22 is buffer, not build time. |
| Must be a **Forge app** integrating Jira / Confluence / JSM / Bitbucket / TWG / Rovo | Stage 1 is pass/fail on this. Nothing hosted outside Forge for the core. |
| **3 categories × (1st $15k, 2nd $8k, 3rd $5k)** | We compete only within our category. Pick the least crowded one we can tell a credible story in. |
| One submission can win **1 grand prize + 1 bonus** | Build so we qualify for all 4 bonuses (Rovo agent, rovo:mcp, Teamwork Graph, Marketplace submission). Only one pays, but more shots. |
| Judging: 5 criteria × 20% (Tech, Design, Impact, Innovation, Presentation) | Video is 20% on its own and shapes the other 80%. Budget a full half-day for it. |
| "not a shallow wrapper or single hardcoded demo path" | Judges install it themselves. It must work on *their* data, not only on our seeded site. |
| Judges need an **install link + setup instructions** | Zero-config install. Anything needing an API key is a risk. |
| Video < 5 min, public YouTube, no copyrighted music | Use royalty-free / no music. |
| 11,122 registrants | Generic "AI summarizer for Jira" ideas will be everywhere. Novelty is the tiebreaker. |

## 2. Idea options (pick one)

All three use the theme's own words: "who's doing what, what's already been decided, what needs to happen next."

### A. Tripwire — decision-drift guard (Category: Software Teams)
Teams make decisions (ADRs in Confluence, "Decision" fields in Jira, comments) and then quietly violate them months later.
- Jira issue panel + Bitbucket merge check: "This ticket/PR contradicts DEC-14 'No new Postgres tables in the billing service' (decided by Priya, Mar 3). Override with reason, or link a superseding decision."
- Rovo agent "Tripwire" answers "why is it like this?" and "what did we decide about X?".
- Writes decisions into Teamwork Graph; exposes `check_against_decisions` via rovo:mcp so Claude/Cursor check *before* writing code.
- Risk: Software Teams is the most crowded category, and Atlassian's own MCP plugin already ships a "decision-trace" skill (Q&A only, not proactive gating). Our angle has to be the proactive gate.

### B. Audit Trail / Release Evidence — regulated change control (Category: Specialized Industries) ⭐ recommended
Medical-device, fintech and automotive software teams must prove every release is traceable: requirement → risk → design → test → approval (FDA 21 CFR 820 / IEC 62304, ISO 26262, SOC 2). Today this is a spreadsheet someone builds by hand for weeks before an audit.
- Jira **release gate**: on a Fix Version, shows a live traceability matrix built from Jira links + Confluence pages + Bitbucket PRs, red-flags gaps ("REQ-42 has no verifying test", "PR #118 merged without linked requirement", "risk RSK-7 has no mitigation").
- Rovo agent "Auditor": "Are we ready to release 2.3?", "Show me everything that touched dosage calculation." Rovo actions other agents can call (`get_trace`, `find_gaps`).
- One click → generates an audit-ready **Confluence "Release Evidence" page** (the artifact auditors ask for).
- rovo:mcp server: "is this change traceable?" from the IDE. Teamwork Graph: consumes cross-product links for the trace.
- Why it wins: less crowded category, a specific, painful, expensive problem (impact), very visual (matrix + red gaps = great video), non-trivial graph logic (tech), and works on any Jira project with issue links, so judges can test on their own data.

### C. Handover — context transfer when someone leaves or goes on leave (Category: Business Teams)
Agent assembles everything a person owns (open issues, pending decisions, stakeholders, docs) into a handover page and proposes reassignments.
- Nice and broadly relevant, but less technically deep and easier for others to think of.

**My pick: B.** It scores on all five criteria and fits the "Specialized Industries — turn insider knowledge into solutions" brief exactly. If you have real domain experience in one of these (or in a different field), tell me; an authentic story beats mine.

## 3. Architecture (for B; A is structurally similar)

```
Forge app (Node 22 runtime, one manifest)
├── jira:projectPage        "Release Evidence" — matrix + gaps per Fix Version  (Custom UI, React, Atlaskit tokens)
├── jira:issuePanel         per-issue trace + gaps
├── rovo:agent              "Auditor" agent with prompt + actions
├── rovo:action (x3)        get_trace, find_gaps, publish_evidence  (reusable by other agents)
├── rovo:mcp                same 3 tools for Claude Code / Cursor + open-source skill.md
├── confluence:* (API)      writes the Release Evidence page
├── Teamwork Graph API      reads cross-product links (Jira ↔ Confluence ↔ Bitbucket PRs)
├── trigger (issue events)  re-scores trace on change
└── Forge storage (KVS)     config: which issue types = requirement/risk/test; cache
```
- Trace engine = one pure function: `(issues, links, pages, prs, config) → { matrix, gaps, score }`. Unit-tested; this is the "non-trivial" core.
- Configurable issue-type mapping, with sensible auto-detect, so it works on judges' projects without setup.
- No external servers, no API keys → "Runs on Atlassian" eligible, zero-config install.

## 4. Schedule

### Day 1 — Wed Dec 16 (today, from go-ahead)
1. **You:** Forge login + site provision (section 6). **Me in parallel:** repo, git, install recommended plugins.
2. **Spike (2–3 h, the biggest risk):** hello-world Forge app on the dev site proving each module actually works on our site: `rovo:agent`, `rovo:action`, `rovo:mcp`, Teamwork Graph API read, Custom UI project page. Anything that fails → drop or replace before we design around it.
3. Lock design doc (brainstorming skill), then implementation plan (writing-plans skill).
4. Build trace engine with tests (TDD), Jira/Confluence/TWG data fetchers.

### Day 2 — Thu Dec 17
5. Custom UI: release matrix, gap list, issue panel (ui-ux-pro-max + atlassian-design skills, Atlaskit tokens so it looks native).
6. Rovo agent + 3 actions + rovo:mcp + skill.md.
7. Confluence "Release Evidence" page generator.
8. Seed script: a realistic demo project ("insulin-pump firmware v2.3": ~40 requirements/risks/tests/PRs with deliberate gaps).
9. End-of-day: full flow works on the dev site.

### Day 3 — Fri Dec 18
10. Hardening: second clean site / project install test ("judge simulation"), empty states, errors, permissions.
11. Reviews: code-review, security-review, forge-security-review, accessibility-review, ponytail-review.
12. `forge deploy -e production`, distribution → install link. Marketplace listing submission (bonus).
13. Video: script (≤ 4:30), screen capture, voiceover, edit with ffmpeg. Devpost write-up, README, architecture diagram, thumbnail.

### Buffer — Dec 19–22
Fix whatever the judge-simulation found, re-record if needed, **submit by Sat Dec 20** (don't wait for the deadline; Devpost and Forge both get slow near it).

## 5. Compulsory skills & plugins (every phase)

| Phase | Skills / plugins |
|---|---|
| Ideation & design | superpowers:brainstorming, engineering:system-design, engineering:architecture |
| Planning & execution | superpowers:writing-plans, superpowers:subagent-driven-development, superpowers:dispatching-parallel-agents, superpowers:executing-plans |
| Forge build | **Atlassian Forge Skills** plugin (forge-app-builder, forge-debugger, forge-connector, forge-cost-optimizer) — to install |
| Atlassian data / demo seeding | **Atlassian MCP** plugin (atlassian-design, teamwork-graph-context, assess-release) + **Teamwork Graph CLI** — to install; engineering:atlassian connector (needs /mcp auth) |
| Code | superpowers:test-driven-development, ponytail (keep it lean), modern-web-guidance, superpowers:systematic-debugging |
| UI | ui-ux-pro-max:ui-ux-pro-max, ui-ux-pro-max:ui-styling, design:design-critique, design:ux-copy, dataviz (matrix/score) |
| Quality gates | engineering:code-review / code-review, security-review, forge-security-review, design:accessibility-review, engineering:testing-strategy, superpowers:verification-before-completion |
| Ship | engineering:deploy-checklist, engineering:documentation (README, setup guide) |
| Pitch | ui-ux-pro-max:slides + banner-design (title cards, thumbnail), remove-ai-writing-signs (Devpost text), design:ux-copy |

Rule for this project: before each phase, the matching skills above are invoked; no phase is marked done without verification-before-completion.

## 6. What I need from you

1. **Pick the idea** (A / B / C / your own) and tell me any domain experience you have.
2. **Solo or team?** (affects nothing technical, but Devpost needs teammates added.)
3. **Join the hackathon on Devpost** (link on the overview page) — I can't register accounts for you.
4. **Atlassian setup** (I can't enter your API token):
   ```
   npm install -g @forge/cli
   ```
   then create a token at id.atlassian.com → Security → API tokens, and run `forge login` and `forge site provision` yourself. Tell me the site URL.
5. **Install plugins**: Atlassian Forge Skills, Atlassian MCP, Teamwork Graph CLI (cards shown in chat), and authorize the Atlassian connector via `/mcp`.
6. **Video**: will you record the voiceover yourself (best for Presentation score), or should I script it for a TTS voice? You'll need to upload to YouTube.
7. **Marketplace bonus**: needs an Atlassian Marketplace partner (vendor) profile, which you create and accept terms for. Want to go for it?
8. **GitHub**: public repo for the code? (`gh` is installed; GitHub plugin currently fails to connect but `gh` CLI works if you're logged in.)
