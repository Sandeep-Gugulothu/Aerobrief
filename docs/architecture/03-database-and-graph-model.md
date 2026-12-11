# AeroBrief graph model

Relate is the only database for the hackathon. The graph stores decisions and why they happened. Daily portfolio values are also in Relate and are derived from asset observations.

## Model

```text
Investor -[:EXPERIENCED]-> LifeEvent -[:LED_TO {basis, confidence}]-> Decision
Investor -[:MADE_DECISION]-> Decision
Investor -[:HAS_GOAL]-> Goal
Investor -[:HAS_PREFERENCE]-> Preference
LifeEvent -[:AFFECTS {impact}]-> Goal
Decision -[:INVOLVES {action, quantity, price_minor, amount_minor}]-> Asset
Decision -[:MOTIVATED_BY]-> Goal
Decision -[:INFLUENCED_BY]-> Preference
Decision -[:SUPPORTED_BY]-> Evidence
newer Decision -[:REVISES {reason}]-> older Decision
newer Preference -[:SUPERSEDES {changedAt}]-> older Preference
Preference -[:APPLIES_TO]-> Goal
Asset -[:OBSERVED_IN {value_minor, currency}]-> Snapshot
```

`Snapshot` has `id`, `userId`, `date`, `status`, and import metadata. It has no edge from Investor. Find it by `userId` and date. Do not connect snapshots to each other.

The app still uses the existing stored labels and keys (`User/user_id`, `PortfolioEvent/event_id`, `PortfolioSnapshot/snapshot_id/snapshot_date`) so current screens keep working. They represent Investor, LifeEvent, and Snapshot in this model.

## Rules

- Every node has a stable `id`. All nodes except shared Asset nodes have `userId`.
- One validated write path checks ownership on both ends of every edge and uses `MERGE` for retries.
- A LifeEvent is something that happened. A Decision is a choice. Only store `LED_TO` when its basis is known; time proximity is shown as “around that time.”
- Goals are archived. Preferences have `valid_from` and `valid_to`; decisions point to the version that applied then. Changes create a new version.
- A missing asset observation is not a sale. A sale needs a Decision.
- Totals are `sum(OBSERVED_IN.value_minor)` for that snapshot. Do not store totals or allocation percentages.
- Store money as integer paise and dates as `YYYY-MM-DD`.
- Match decisions to chart dates at query time. Show them as associated, never causal.
- The LLM selects a bounded retrieval function; it does not write Cypher.

## Retrieval

| Need | Start and follow |
|---|---|
| Decision context | Decision → Goal, Preference, Evidence; incoming `LED_TO` |
| Goal history | Goal ← `MOTIVATED_BY` ← Decision → `INVOLVES` → Asset |
| Event follow-up | LifeEvent → `LED_TO` → Decision; nearby decisions are computed and labeled separately |
| Portfolio range | Snapshots by `userId` and date; sum their `OBSERVED_IN` values |
| Allocation as of a date | Latest Snapshot on or before the date; sum each asset's value and divide by the total |
| Preference history | Preference versions → influenced Decisions and applicable Goals |

Always bound date ranges and result counts. Never load every daily snapshot into the graph explorer at once.

## Data ownership and hosting

The long-term direction is for each user to own their Relate store. AeroBrief should connect to that store and fetch only the data needed for the current view. Do not treat a file bundled with the app or copied to Vercel `/tmp` as user storage: serverless instances are temporary and do not share files. The current app uses an embedded local store; user-owned remote stores need a connection and access-control layer before deployment.

For the hackathon, keep the demo store in the repo so judges can inspect it. Consider moving snapshots to Postgres only when real history or query load makes it necessary. Keep the same user, asset, and date keys if that happens.
