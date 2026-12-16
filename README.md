# Relay — project and team workspace

## Start locally

Use Node.js 24+. Run `npm install` once, then `npm start`. The start command builds the React frontend with Vite and serves the result at http://127.0.0.1:4173. The server binds only to the local machine.

For frontend development, run `npm run server` and `npm run dev` in separate terminals, then open http://127.0.0.1:5173. Vite proxies API requests to the local Node server. `npm run build` checks the production bundle.

React owns startup, setup, sign-in, and error screens. The existing workspace screens still run as a compatibility island inside React while their DOM-driven modules are migrated. The server API and authorization checks remain the source of truth.

First launch creates your Super Admin account. There is no default production password. Create a company, add its Company Admin in Employee → Add member, then create Managers/Scrum Masters and employees. Employees require a reporting person; any active person in the same company can be selected. Create projects, assign the team, and choose manual, spreadsheet, or AI-assisted tracker creation.

Super Admin administers all companies. Company Admins stay company-scoped. Managers manage their own projects. Assigned employees can create trackers and update their own assigned stages. CEO, CTO, and Leadership inspect company-wide delivery with read-only project drilldown. Requests, feedback, and conversations have server-side company and recipient checks.

## Browser-only demo on Cloudflare

`npm run build:demo` builds `demo/dist`: static files with no API server, database, or SuperTokens. Sign-in, permissions and saving run in the visitor's browser (IndexedDB), using the same domain code as the server. Run `npm run dev:demo` to try it locally.

- Each browser has its own copy of the data. Nothing is shared between people or devices.
- Demo accounts and their password are in `src/demo/accounts.js` and are public in the built site. Use sample data only.
- Sample data is in `src/demo/seed.js`. Reset demo data on the sign-in page restores it.
- AI drafting and original-workspace import are unavailable.

Pushing to `main` deploys it through the Cloudflare Pages project connected to this repository. Pages sets `CF_PAGES=1`, which makes `npm run build` produce the demo in `dist`. `.github/workflows/cloudflare-demo.yml` is a manual alternative that needs the `CLOUDFLARE_API_TOKEN` repository secret. The database-backed workflow (`cloudflare.yml`) runs only when started manually. Normal builds contain no demo code.

## Working modules

- Dashboard and leadership overview derived from accessible work items.
- Employee search, grid/list views, reporting managers, project assignments, and feature counts.
- Projects, team assignment, multiple trackers, dropdown/text/number/date fields, list/board views, search/filters, pagination, and CSV export.
- BA, Development, QA, QA signoff with notes, owners and activity. Approval requires completed QA and a signoff owner. Saves detect stale feature revisions.
- CSV and `.xlsx` import with worksheet selection, column mapping, editable preview, and publication. Limits: 5 MB, 2,000 rows, 50 columns. Unmapped columns become text fields preserving source values. Blank module cells inherit the preceding module. Status text is not inferred as proof of completion. Convert legacy `.xls` to `.xlsx` first.
- Requests with designated reviewers, decisions, and responses.
- Feedback with recipient replies and status.
- Project channels and direct messages. This local implementation refreshes messages when revisiting or sending; no push delivery or background notifications.
- Dedicated login/setup page and account-dependent navigation.
- Timesheet and Leave display the supplied custom copy and original HD therapy/vacation illustrations in responsive status pages. No Payments module.

## Persistence and authentication

For a Supabase Postgres development deployment, set `RELAY_DATABASE_URL` in the server-only `.env` to the connection string copied from Supabase's Connect dialog (use the session pooler on IPv4-only hosts). If the pooler uses Supabase's private CA, download its certificate from Database Settings and set `RELAY_DATABASE_CA_FILE` to that file's path. The server verifies TLS, stores data in the private `relay_private` schema, and uses a database transaction with a row lock for each workspace mutation. Do not expose the connection string to the browser. A fresh database starts empty. To move existing local data, stop the server, retain a secure copy of `data/workspace.json`, then run `node --env-file=.env scripts/import-workspace-postgres.mjs data/workspace.json`. The import refuses a nonempty database. This document store is intended for one Relay server process; it is not a relational schema or a multi-instance deployment.

Supabase Free has no automatic backups and can pause after low activity. Use it for development and pilot testing; arrange backups and a non-pausing plan before relying on Relay for company timesheets. SuperTokens Managed integration is a separate authentication cutover and is not enabled by `RELAY_DATABASE_URL`.

Without `RELAY_DATABASE_URL`, data is stored at `data/workspace.json`, outside public routes. With it, Relay uses the private Supabase Postgres schema described above. Without SuperTokens credentials, passwords use salted scrypt hashes and local HttpOnly / SameSite=Strict sessions. With both SuperTokens connection variables, Relay uses SuperTokens sessions. Existing password accounts migrate on their next successful sign-in; their local hash is removed. Public email/password sign-up is disabled. Google and OTP identities remain outside Relay until the Super Admin approves a verified sign-in request in Settings. API mutations check origin and a custom request header. Login attempts are throttled. Permissions are checked on the server.

Account isolation requires server-side persistence; browser localStorage cannot enforce it. Original `relay.workspace.v1` data is left untouched. Super Admin → Settings → Import v1 data can import that browser data or a v1 backup into an empty company after creating its manager. Imported owner labels must be reassigned to actual project members. Settings exports company workspace JSON without password hashes or sessions. This is a portable data extract, not full account recovery. Back up the server file securely for complete local recovery.

## AI setup

Add a new line to the app-local .env file: OPENROUTER_API_KEY=your_actual_key. The file initially contains only a comment. The default model is google/gemma-4-26b-a4b-it:free, chosen for interactive tracker drafting. Optionally set OPENROUTER_MODEL to a specific available model ID ending in :free. Paid model IDs are rejected; there is no paid fallback.

Only the app-local .env is read for AI credentials. Inherited OpenAI and OpenRouter environment keys are never used. Configuration is reread for each request: saving .env is sufficient, then refresh Settings to update its status. A detected key is labelled “Key present · unverified”, not a verified connection.

Requirements entered in the builder are sent through OpenRouter to the selected model provider. No directory or other project data is attached. Gemma uses JSON-object output plus application-side schema validation; it does not claim provider-side JSON-schema enforcement. The free router uses strict JSON-schema requests when selected. All responses are validated before preview. The actual selected model ID is retained on the draft. Free providers have rate limits and variable availability. Missing keys, rejections, incomplete output, and invalid JSON produce errors rather than fake generated templates. Manual/import creation remains available.

No live OpenRouter request has been made because the user has not yet supplied their key. Tests mock the provider response. Never commit .env.

## Project management workflows

Phase 1A adds person-tagged blockers on features and My Tasks/DSR items. A blocker names the people being waited on, a reason category, severity and what is needed. Tagged people and both reporting managers receive Inbox notices. The blocked employee confirms resolution; an unanswered resolved blocker auto-closes after the company setting. Leadership has an Unblock Queue and daily digest. Company Admin can set response SLAs, alert threshold, backup people, visibility, rate limit and auto-close window in Settings. The optional 6 PM daily review question can raise a blocker. See [docs/phase-1a-blockers.md](docs/phase-1a-blockers.md) for permissions, state changes, timing, migration, and manual QA.

Dashboard blocker counts, their drill-through records, queue status rules and the planned role views are documented in [docs/dashboards.md](docs/dashboards.md). Relay has no COO role.

My Work brings personal project-stage assignments and personal work tasks into a shared List/Board experience. Inbox stores update reminders, shared-task invitations, dependency changes, leave approvals and generic team availability notices, with read and snooze actions. Personal reminder settings use IST hours on weekdays. A server worker checks every minute while the server runs; approved leave suppresses update nudges. These are in-app reminders, with no email or mobile push configured.

Open a feature → Dependencies to select other features it waits on in the same project. Circular links and stale edits are rejected. A feature cannot receive final QA approval while its linked upstream features remain unsigned. Leadership shows explicit waiting relationships, upstream responsible stage owners, latest notes and days since linking. People shows tentative/approved availability without medical categories or reasons. Existing local data gains workflow collections automatically through normal transactions.

Evidence and the precise remaining product scope are recorded in [docs/clickup-behavior-evidence.md](docs/clickup-behavior-evidence.md). This implementation does not claim complete ClickUp equivalence or access to its private backend.

## Verification commands

Run `npm test`. Coverage includes hashing, hierarchy boundaries, company isolation, assigned stage permissions, stale saves, signoff rules, interactions, CSV parsing, XLSX worksheets, structured drafts, HTTP sessions, setup lockout, request protection, and original v1 data. The dependency audit reports zero known vulnerabilities with the committed lockfile.

`node tests/preview-server.mjs` starts an isolated fixture on port 4174 with temporary data. Public test credentials: `review.owner@example.test` / `Relay-Review-Only-2026`. This account is never created in the real workspace. `node tests/live-ai-smoke.mjs` optionally checks the live API against that fixture and consumes provider usage.

## Before selling or hosting

This is a functioning local implementation, not a production certification. A hosted database/session adapter is needed before multi-instance Cloudflare deployment. Production work includes HTTPS, invitations and password recovery, MFA/SSO as needed, durable backups and recovery, audit retention, concurrency/load testing, import resource isolation, monitoring, and independent security review. No hosting, billing, email delivery, MCP, or scheduled reminder is deployed.

The prior Elite HR v2 super-admin source is not in this workspace. The hierarchy is implemented from the supplied requirements and can be reconciled once that source location is supplied.

## Design and licenses

The workspace uses the React Bits Dock for primary navigation, with project and tracker shortcuts in its Projects menu. Animate UI supplies the workspace icons. The interface uses a monochrome palette, native dialogs/forms, and ExcelJS. Google Fonts is optional with system fallbacks. Reference artwork is not shipped in the application.



Leadership daily brief: CEO, CTO, Delivery Manager, and Leadership accounts land on a separate daily dashboard. Filter recorded updates by IST date, project, and delivery stage. Stage snapshots preserve the author, owner, status, and notes at save time; older activity remains visible without inventing missing historical details. Imported rows are not counted as daily work. Today’s check-ins list assigned active stages without a recorded update; they are dashboard prompts, not automatic messages or attendance scores. Use Refresh updates to fetch the latest saved changes.
Daily work tracking: Open a feature and choose Log daily work to append a dated stage note and optional self-reported completion percentage. Entries never overwrite current feature status. Leadership’s Module journey groups daily work and tracker edits by project, module, and work date, with 7-day, 30-day, and all-history views. Submission time remains visible for backdated entries. Imported spreadsheet notes are retained without inventing historical daily logs.
Feature hours ledger: each daily row accepts editable work date, stage, reported status, note, and either multiple non-overlapping 24-hour sessions or daily decimal hours. Durations are stored in integer minutes. Feature, daily, employee and stage totals include only recorded durations; older untimed notes remain visible. Completed stages stop accepting timed rows until reopened. Logged hours are credited to the stage owner, with the recording actor retained separately. Saving an open stage prepares another blank today-dated row. Daily rows update that stage’s current status and notes using revision protection.

DSR and leave modules
---------------------
The Timesheet sidebar entry is now DSR. It follows the supplied Synexa workbook’s task register, including project/workstream, sub-project, app side, task type, work category, priority, status, estimated and actual dates/hours, comments, deliverables, and dated manager feedback. Each task has daily entries with native time pickers or decimal hours. Exact minutes are stored; the entry helper also shows a quarter-hour equivalent from the workbook reference. Reporting supports selected day, calendar month, and 21st–20th billing cycles. CSV exports include daily DSR rows and linked tracker rows. Existing tracker work is projected into DSR rather than duplicated.

Tagged colleagues receive an in-app invitation (checked every 30 seconds when no dialog is open). Accepting creates a personal task with independent time entries; it never copies attendance or logged hours. Daily standup and Status call are reusable common tasks. Suggestions appear on entering DSR and through Shared & common tasks. Duplicate common tasks and repeated invitation acceptance do not create duplicates. No external messages are sent.

The DSR register defaults to task, estimated hours, actual hours, Time Worked, and Task Time Breakdown columns; Show all workbook columns reveals the remaining metadata. Add/Edit Task includes dated, multi-session time rows saved atomically with the task. Ongoing or multi-day tasks show date pickers; completed single-day tasks use the task date with time pickers only. Estimated and manually entered actual hours use only the supplied conversion-reference choices. Sessions calculate actual hours automatically: exact minutes are retained, rounded to the nearest quarter-hour per task/work date, then summed. Calculated values such as 6.50 remain valid even when absent from the manual reference list. Completed tasks must be reopened before adding further work.

Employees view their own DSR; managers can view reports and members of projects they lead; admins and leadership can inspect company DSR. The supplied workbook was reviewed as a reference, not automatically imported into real employee accounts.

Leave supports full/half-day requests, an active company approver, pending/approved/declined/cancelled states, overlap checks and decision timestamps. Days are calendar days including weekends and holidays; balances, entitlements and holiday policies are not yet configured. Reasons are visible only to the employee, assigned reviewer and company admins; other leadership views receive a redacted reason. Existing local database files gain new collections on the first workforce action without changing existing project records. Hosted database migration remains separate work.

Signed-in workspace design: compact application rail, expandable project/list tree, workspace search (Ctrl/Cmd+K), status-grouped project lists, List/Board navigation, and task details with a separate activity column. The workspace defaults to dark mode and has a persistent light/dark switch in the top bar. All new styles are scoped to the signed-in body class. Login markup and auth-motion files remain unchanged.


Component inspection: docs/clickup-component-inspection.md records the live Angular/CDK component families, resolved public bundles inspected with REA, exact UI measurements and implementation limits. The task list now has working grouping, column selection and direct assignee/date/priority edits. The login hash remains unchanged.

## My Tasks and daily time review

My Tasks includes Assigned to me, Today & Overdue, and Personal List. Managers and leadership can assign tasks; employees can create their own. Add task offers check-in/check-out or the original manual DSR form. Existing assignments also offer both methods, with one shared dated history and cumulative worked time.

Starting a timer requires estimated hours. Check-out or completion pauses the timer, previews recorded time, and requires comments before saving. Continuing preserves In progress; completion closes the task. Timers persist across refresh and server restarts. Exact seconds are retained; DSR decimal totals retain the workbook's rounding to the nearest quarter-hour per task/day. Tracker work is projected into DSR without duplication. QA signoff still requires completed QA and resolved dependencies.

Both timer and manual ongoing work receive the same daily review at **6 PM IST** by default, configurable in Workday settings. Running timers pause at the cutoff; manual tasks ask the employee to confirm saved hours or enter missing time using the existing date/time pickers. Confirming previously logged hours never duplicates them. Employees must add daily comments and choose completion or continued work. Forgotten timers cannot accumulate overnight; sessions started after the cutoff pause at midnight. Pending reviews remain available in My Tasks and Inbox on return.

The local server must run for the minute-by-minute reminder worker; the app must be open to show a live popup. These are in-app reminders, not OS, email, or mobile push notifications. On restart, the server recovers paused timers and the latest elapsed manual workday review without inventing hours. Team time shows both recording methods, daily comments, estimates, and cumulative task totals within the manager's permitted team.

