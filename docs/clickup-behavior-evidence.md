# Project management behavior: evidence and delivery scope

Reviewed 9 November 2026. Existing Relay styling and company/project permissions are retained.

## Sources and observation limits

**Component inspection update:** the earlier unmapped module fetch described below has been superseded. Resolving ClickUp's live import map enabled a successful four-module REA analysis with zero parse failures. See [clickup-component-inspection.md](clickup-component-inspection.md) for the actual component families, measured values and bounded evidence report. Backend and product-wide coverage remain unverified.

- Repository: https://github.com/morluto/rea — inspection tooling, not ClickUp application source.
- Dependency behavior: https://help.clickup.com/hc/en-us/articles/6309155073303-Intro-to-Dependency-Relationships
- Automation model: https://help.clickup.com/hc/en-us/articles/6312102752791-Intro-to-Automations
- Notification delivery/settings: https://help.clickup.com/hc/en-us/articles/6325918957335-Notification-settings
- Live user-provided ClickUp test workspace: observed List grouped by Status; assignee, due date, priority, status and comments columns; Board/Calendar/Gantt/Table choices; task detail status/assignees/dates/time/tags; separate Comments, Activity and Related Items panels. No ClickUp account data was copied into Relay.

REA 6.7.0 was acquired temporarily from the official `rea-agents` npm package. No global agent configuration or MCP registration was changed. The bootstrap script observed in the browser was `https://app-cdn.clickup.com/main-87c1d6ba98.js`. Its static import points to `./main8.js`. An unauthenticated fetch of that relative module returned HTML rather than JavaScript. REA analyzed the two downloaded artifacts, reported one parse failure and **partial** graph coverage. Evidence ID: `ev_7a60cab31919626efe795e3803970e72d0d0807998e947f74d8cccc7f364d08c`. Temporary evidence: `C:/Users/onlyf/AppData/Local/Temp/relay-clickup-rea-evidence.json`.

Consequently this is not evidence of ClickUp's internal architecture or feature implementation. The implementation below relies on documented and observed user behavior. Backend architecture, complete API semantics, and product-wide equivalence remain unverified. No authenticated CDP endpoint was exposed or security setting weakened for inspection.

## Implemented in Relay

| Workflow | Implemented behavior | Deliberate local behavior / limits |
| --- | --- | --- |
| My Work | Personal stage assignments and personal work tasks in List and Board views, project/status filters, clickable task details | Existing BA → Dev → QA → signoff model retained; board is navigable, not drag-and-drop |
| Inbox | Persistent recipient-specific notifications, unread count, read/all-read, one-hour snooze, resolved history, source links | In-app delivery; no email/mobile push |
| Update nudges | Server sweep every minute, preferred IST hour on weekdays, once per assignment/day, no update today or overdue target | Server must run; no missed-day backfill; no holidays calendar; approved leave suppresses prompts |
| Shared work | Tagged colleagues get a popup and Inbox acceptance action; repeat acceptance doesn't duplicate task; common standup/status templates remain reusable | Shared participation is opt-in; hours and attendance are never copied |
| Dependencies | Explicit within-project waiting-on links, cycle rejection, revision checks, notifications on added/unblocked state | Completion means QA signoff Approved in Relay; blocked feature approval is rejected rather than offering ClickUp's configurable warning override; no automatic rescheduling |
| Leadership | Waiting feature → upstream dependency → current responsible stage owner, latest note/date, calendar days since link, approved absence indication | Prioritizes reported blocked stage then active stage; owner counts are unique dependent features, not employee productivity scores |
| Team availability | Pending/approved leave ranges and half-day labels visible in People and My Work; teammates sharing a project receive generic availability notifications | Medical category and reason are excluded; pending requests are clearly tentative; approval is still required |

## Remaining product scope — not claimed complete

This change is a working project-management foundation, not a complete ClickUp clone. Product-wide parity still includes configurable Spaces/Folders/Lists, generic tasks/subtasks/checklists, task conversations and assigned comments, multi-assignee semantics, custom status workflows, drag-and-drop changes, Calendar/Gantt/workload views, recurring task scheduling, a configurable trigger/condition/action automation editor, Docs/Whiteboards/Forms/Goals, full text search, attachments, integrations, hosted auth/database and durable external notification delivery. Each needs its own observed acceptance flow before equivalence can be claimed.

Existing project tracker data and DSR histories are retained. No real company task, assignment or leave was generated for the demo. Browser mutations used the isolated port-4174 fixture only.
