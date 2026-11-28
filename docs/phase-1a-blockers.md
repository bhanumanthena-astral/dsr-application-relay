# Phase 1A: person-tagged blockers

## Records and migration

`blockers` and `blockerEvents` are company-scoped collections in the existing version-2 workspace document. `blockerSettings` is keyed by company ID. Both `FileStore.load()` and `PostgresStore.load()` add missing collections idempotently and persist the migrated document. No historical feature or DSR row is rewritten. The Postgres adapter retains its private single-row JSONB schema; this is a document migration, not a new relational table.

Each blocker stores a work-item reference, blocked person, current and historical tagged people, severity, category, description, needed-by date, optional upstream feature and links, state, actor-stamped events, start/end interval, acknowledgment and resolution times, and an individual revision. A 1B calculation can use these intervals without another data migration. Historical untagged waits will remain **unattributed**. Phase 1B will exclude those waits from the blocked employee's delivery inputs by default and add a company override.

### Dry run on a Supabase copy

1. Create a disposable Supabase project and restore a backup of the source database into it. Confirm the copy contains `relay_private.workspace`; leave the source project untouched.
2. In PowerShell set `$env:RELAY_DATABASE_URL` to the **copy's** Session pooler URI. Set `$env:RELAY_DATABASE_CA_FILE` if your connection requires a CA certificate.
3. Before migration, save the copy's workspace document: `psql "$env:RELAY_DATABASE_URL" -Atc "SELECT document FROM relay_private.workspace WHERE id=1" > before-1a.json`. Keep this file private.
4. Run `node scripts/check-postgres.mjs` twice. The first load applies the migration; the second checks repeat loading. Save the result with the same `psql` command to `after-1a.json`.
5. Compare the parsed JSON documents. The expected differences are three new empty fields (`blockers`, `blockerEvents`, `blockerSettings`) and one workspace revision increment. Confirm the table still has one row and exercise blocker flows against the copy.

Rollback on the disposable copy: stop all app processes and restore the pre-migration database backup. Alternatively, restore `before-1a.json` into the copy's single workspace row in a transaction. Never use the copy's backup to restore production.

## Permissions

All actions and reads check `companyId` on the server. The blocked employee, current and historical tagged people, both reporting managers, project lead and project Scrum Masters can view relevant blockers. Company leadership and admins can view company blockers. Company-wide visibility is off by default and can be enabled by Company Admin. The blocked employee, their manager and leadership/admin can edit, cancel, confirm and manually escalate. Current tagged people, their reporting manager and leadership/admin can acknowledge, mark in progress, resolve, reassign or reject. Project leads and Scrum Masters can see blockers; they can act when they also have one of those relationships. Leadership/admin can flag or dismiss with a reason. Comments and clarification replies are available to viewers. Opening a blocker detail, escalation, flagging and dismissal are audited; transitions are event-logged. Private blockers are removed from feature activity in other members' workspace responses.

## Lifecycle and SLA

Open → Acknowledged → In Progress (optional) → Resolved (pending confirmation) → Closed. Reassigned, Rejected and Escalated are nonterminal states; Cancelled is terminal. A tagged person or authorized manager resolving a blocker cannot close it directly. The blocked person confirms or the worker auto-closes after the configured days. Invalid transitions return 409.

Defaults: critical 4 working hours, high 9, medium 18, low 27; 09:00–18:00 IST Monday–Friday, reminder at 50% and 100%, auto-close after 3 calendar days, 10 new blockers per creator per IST day, minimum 12-character description. Approved leave pauses the response timer when **all** currently tagged people are away. The worker runs once per minute while the server runs. Escalation follows active reporting managers inside the same company, then company leadership. Critical blockers immediately notify leadership; other severities use the company's threshold. Each leadership member gets at most one daily digest notification per company and IST date.

The working-time clock does not yet apply a company holiday policy or half-day leave fractions. Phase 4 will add those policies. Existing leave dates are used for full-day pausing. The ranked queue uses calendar days open × severity weight × people affected; it is a triage view, not a performance rating. The worker scans open blockers, and workspace reads sort only open blockers for the queue. Full history is not recomputed for queue ranking. The 30/90-day response summary is bounded to recent blockers.

## Concurrency and API

The existing `POST /api/action` route accepts `blocker.create`, `blocker.edit`, `blocker.transition`, `blocker.comment`, `blocker.view`, and `blocker.settings`. `GET /api/workspace` returns only visible blocker rows and events. No new HTTP route is needed. The Postgres store serializes workspace writes with `SELECT ... FOR UPDATE` on its one JSONB row; the local store serializes writes with its promise queue. Edits and state transitions compare the **blocker's** revision. New blocker creation and append-only comments do not compare the workspace revision, so independent creates and replies can succeed in sequence. Client refreshes may still be needed after a status conflict.

## Manual QA

1. Create two employees with different reporting managers and one leader. Raise a blocker from a feature and a DSR task, tagging both employees. Check Inbox fan-out, read/snooze, and manager visibility. Verify another company cannot see it.
2. Acknowledge, reply twice from separate sessions, resolve, and confirm. Try an old revision for a transition and an invalid transition; both must fail without losing replies.
3. Reassign, reject, flag and dismiss with reasons. Check event history and leadership queue. Put all tagged people on approved leave; verify the warning and paused SLA. Remove leave and verify reminders/escalation after the configured working time.
4. Use the optional day-end blocker fields. Confirm the daily review and blocker save together. Check feature Board/List indicator and that open blockers prevent QA signoff.
5. Change company settings, restart the server, and confirm persistence with either local JSON or Supabase Postgres.
