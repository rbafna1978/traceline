# Video script: Traceline (target 4:30, hard limit 5:00)

About 430 words of voiceover (about 3.5 minutes spoken), leaving room for pauses on screen. Record the screen first, then read the voiceover over it.

**Before recording**
- Use the production install (no "Dev" badge) on project MSD with the Dosaro 2.3 sample loaded.
- Delete the two old GlucoFlow evidence pages in the Employee Onboarding space, so no other product name shows.
- Close unrelated tabs and turn off notifications. Use light theme, browser zoom 110%.
- Rules: upload to YouTube as public, no copyrighted music, no third-party logos. For the MCP scene, keep the terminal plain (hide app names and banners) and call it "an MCP client in my terminal".

---

## 1. The problem (0:00 to 0:30)

**Screen:** a spreadsheet with columns Requirement, Test, Risk, filled with issue keys, then cut to a Jira backlog.

**Voiceover:**
If you build an insulin pump, a car or a payment system, you have to prove that every requirement in a release was tested and every known risk has a control. Today that proof is a spreadsheet someone rebuilds by hand before each audit, copying issue keys out of Jira. It's out of date the day it's finished. But the links are already in Jira. Traceline reads them.

## 2. Try it in one click (0:30 to 1:05)

**Screen:** Release Evidence tab in a project with no releases. Click "Try the Dosaro sample release", show the confirmation, click Create sample, wait, results appear.

**Voiceover:**
This is Traceline on a Jira project. To show every kind of gap, I'll create the sample: Dosaro 2.3, a fictional insulin pump firmware release. It adds 31 work items (requirements, risks, tests and changes) plus three design pages in Confluence. About twenty seconds later, Traceline has read the whole release.

## 3. The verdict (1:05 to 1:50)

**Screen:** hover the 75% score, the "Not ready to release" badge, the Blockers 4 and Warnings 4 tiles. Scroll through the gap groups slowly.

**Voiceover:**
Seventy-five percent of requirements are fully traced, and the verdict is not ready to release. There are four blockers. Two requirements have no test at all. One has a test that hasn't passed. And one risk, Bluetooth interference dropping alarms, has no requirement that controls it. That's the gap an auditor would find, and now we found it first. Below are warnings: a requirement with no design page, two changes nobody asked for, and a requirement that's still open.

## 4. The matrix and the panel (1:50 to 2:25)

**Screen:** scroll to the matrix. Expand "Show more" on one cell. Click a requirement key, open the Traceability panel on the work item.

**Voiceover:**
Here's the matrix itself: each requirement with its risks, design pages, tests and changes, built live from issue links. Nobody maintains it. Open any work item and the Traceability panel shows the same picture from that item's side: its role, the release score and its own gaps.

## 5. Evidence in Confluence (2:25 to 3:00)

**Screen:** back on the page, choose the Confluence space, click Publish evidence, open the link, scroll the Confluence page.

**Voiceover:**
When it's time for the audit, one click publishes evidence. Traceline writes a dated snapshot to Confluence, with the verdict, every gap and the full matrix, and who published it. Every snapshot is a new page, so you keep a history of each release.

## 6. Ask Rovo (3:00 to 3:40)

**Screen:** open Rovo, choose Traceline Auditor, type "Are we ready to ship Dosaro 2.3 in project MSD?", let the answer finish.

**Voiceover:**
Not everyone wants a dashboard. In Rovo, I ask the Traceline Auditor if we're ready to ship. It calls the same checks and answers with issue keys: not ready, and why. It only reports what the checks return. It never invents a key, and it never calls a release compliant.

## 7. Any agent, through MCP (3:40 to 4:15)

**Screen:** plain terminal with an MCP client connected to the traceline server. Ask it to run find-release-gaps for MSD, Dosaro 2.3. Show the result.

**Voiceover:**
The same checks are exposed as tools on the Atlassian MCP server. Here, an MCP client in my terminal calls find-release-gaps and gets the same seventy-five percent and the same four blockers. A release manager in Jira, a chat in Rovo and a developer's coding agent all get one answer.

## 8. Close (4:15 to 4:35)

**Screen:** back to the Release Evidence page, then the GitHub README.

**Voiceover:**
Traceline runs entirely on Atlassian. Every call runs as you, so it only sees what you can see, and no data leaves your site. It needs no setup: install it, open a release, and you know if you're ready to ship. Traceline. Trace every release.
