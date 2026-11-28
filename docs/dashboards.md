# Dashboard data contract (D0)

The current role home pages will be redesigned in D1–D3. D0 fixes the shared blocker definitions first. No COO login role exists in Relay, and none is being added. The CEO redesign will include company-wide individual drill-downs within the existing company boundary.

## Root cause

The previous Leadership tiles read `blockerQueue`, which included every state except Closed and Cancelled. Thus a Resolved blocker appeared under “Open blockers” and “People waiting”; “Needs action” also included Open, Rejected and Reassigned, so the buckets overlapped. The queue was derived from the current document on each workspace read, not from events or a stale cache. A resolve/confirm pair in activity can belong to a different blocker than the open row.

`metrics.mjs` now owns the current-state definitions. Open means Open, Acknowledged, In Progress or Escalated. Awaiting confirmation means Resolved. Rejected and Reassigned are excluded from Open. Leadership “Needs a decision” means Escalated or Rejected. People waiting is a distinct-person list derived from open blockers; its value is that list’s length. These are different questions, so the tiles are labelled as overlapping subsets where appropriate rather than presented as a partition of all blockers.

Each metric has an id, label, plain-language definition and drill filter in `BLOCKER_METRICS`. Tile values and drill-through rows both call `blockerMetricRows`. The Unblock Queue uses the same `isOpenBlocker` rule. Feature Board/List indicators and signoff use `blocksSignoff`: a pending confirmation or rejected blocker still holds the feature until Closed or Cancelled. This is deliberately stricter than the dashboard’s Open count.

All these values derive from the current, company-scoped workspace document after each transaction. No dashboard blocker cache exists. The same transaction that changes a blocker also updates an existing daily digest notification; the worker updates it after auto-close. The queue sorts only visible open blocker records. The metrics scan current blocker rows, not the full activity history.

## Planned role views

- **CEO:** company health and project risks first, then a clickable individual view showing each person’s assignments, blockers, updates and context. No raw activity count will be used alone as a performance judgment.
- **CTO:** delivery stages, QA/rework and dependency risk, with permitted drill-down to work and people.
- **Delivery Manager:** execution and unblock queue, scoped to projects and reporting relationships; no COO role or label.
- **Scrum Master / Manager / Leadership:** team commitments, stuck work, availability and check-ins, scoped by server permissions.
- **Employee:** today’s work, timer and review, “waiting on me,” “I’m waiting on,” and the same evidence about themselves that leaders can see.

The existing React shell and DOM-driven workspace can render these without a new chart or table dependency. D1 will use existing components and tokens, then verify layout and keyboard access in a real browser before adding any library.
