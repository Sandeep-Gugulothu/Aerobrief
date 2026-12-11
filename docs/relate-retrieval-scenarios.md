# Relate retrieval scenarios

For each question, the C++ engine selects a fixed retrieval plan. The server then runs parameterized Cypher against Relate, scoped to the signed-in user's ID. The model does not generate queries. Snapshot totals and allocation percentages are calculated from `OBSERVED_IN` records.

The server checks that the compiled native executable starts and understands the current `--classify-query` protocol before reporting C++ as available. If it is missing or stale, the same fixed plans run through the deterministic TypeScript fallback, and the response reports `ts-fallback`.

## 50 questions

| # | Question | Plan |
|---:|---|---|
| 1 | What's my portfolio worth now? | `portfolio_value` |
| 2 | What was my portfolio worth on a date? | `portfolio_value` |
| 3 | How has my portfolio changed over the last month? | `portfolio_history` |
| 4 | Show my allocation on a date. | `portfolio_allocation` |
| 5 | Which assets contribute most to my portfolio? | `portfolio_allocation` |
| 6 | What changed between two dates? | `portfolio_history` |
| 7 | Which assets fell the most recently? | `asset_history` |
| 8 | Which assets rose the most recently? | `asset_history` |
| 9 | What was my lowest portfolio value this year? | `portfolio_history` |
| 10 | Which decisions happened around a portfolio change? | `events` |
| 11 | What goals do I have? | `goals` |
| 12 | What is connected to this goal? | `goal_context` |
| 13 | What progress have I made toward my goal? | `goal_context` |
| 14 | Which assets are linked to this goal? | `goal_context` |
| 15 | What is the current value of assets linked to this goal? | `goal_context` |
| 16 | How much of my target is covered? | `goal_context` |
| 17 | Which decisions are recorded for this goal? | `goal_context` |
| 18 | What could put this goal at risk? | `goal_context` |
| 19 | What assets could fund this goal? | `goal_context` |
| 20 | Which goals have no linked investments? | `goals` |
| 21 | What assets do I own now? | `asset_context` |
| 22 | Tell me about this asset. | `asset_context` |
| 23 | What is this asset worth over time? | `asset_history` |
| 24 | What did I pay for this asset, and what is it worth now? | `asset_history` |
| 25 | When did I buy or add to this asset? | `asset_context` |
| 26 | Have I sold any of this asset? | `asset_context` |
| 27 | Why do I own this asset? | `asset_context` |
| 28 | What assets are linked to this goal? | `goal_context` |
| 29 | Which decisions changed this asset position? | `decision_context` |
| 30 | Which assets have no recorded purpose? | `asset_context` |
| 31 | Why did I make this investment? | `decision_context` |
| 32 | What exactly did I decide to do? | `decision_context` |
| 33 | What research supported this decision? | `evidence` |
| 34 | What did I conclude after researching? | `evidence` |
| 35 | Which decisions have no supporting evidence? | `evidence` |
| 36 | Which decisions are recorded for my goal? | `goal_context` |
| 37 | Which preferences influenced these actions? | `preference_context` |
| 38 | Did I change my mind about this decision? | `decision_context` |
| 39 | What investment actions did I take in a date range? | `decision_context` |
| 40 | Which decisions are unconfirmed or inferred? | `decision_context` |
| 41 | What is my financial profile? | `profile` |
| 42 | What risk preferences have I recorded? | `preference_context` |
| 43 | What preference applies to this goal? | `preference_context` |
| 44 | What preference influenced this decision? | `preference_context` |
| 45 | Which actions reflect this preference? | `preference_context` |
| 46 | What happened before this investment decision? | `events` |
| 47 | What portfolio events happened on a date? | `events` |
| 48 | What notes did I save about this goal or asset? | `notes` |
| 49 | What did I ask Aero about this investment? | `notes` |
| 50 | Tell me the story of my financial journey. | `journey` |

## What each plan returns

- **Portfolio value:** latest snapshot on or before an optional `YYYY-MM-DD`; per-asset observations and total derived by summing their stored integer minor-unit values.
- **Portfolio allocation:** the selected snapshot's observed assets, values, and percentages computed from that snapshot's sum.
- **Portfolio history:** dated snapshot totals and observations; capped to 32 snapshots by default, 100 for a quarter, or 370 for a year. Explicit date bounds are applied when supplied.
- **Goals:** goal IDs, titles, targets, dates, and statuses.
- **Goal context:** goal, directly connected assets, current values for those assets, decisions, goal-scoped preferences, affecting events, supporting evidence, and notes. It does not claim a progress percentage because the graph does not store how a shared asset is apportioned among multiple goals.
- **Assets:** tracked assets, latest observed values, goals, decisions, preference/evidence context, and saved notes.
- **Asset history:** up to 370 dated observations with quantity, value, unit value, and cost basis when stored.
- **Decision context:** up to 250 recent decisions ranked by the C++ context engine, with goal, asset, preference, evidence, and revision context.
- **Evidence:** the decisions and directly `SUPPORTED_BY` evidence records; missing evidence stays missing.
- **Preference context:** preference records plus directly connected goals and decisions.
- **Events:** dated portfolio events and their direct connections; temporal proximity is not presented as causation.
- **Profile:** only the financial-profile fields stored on the user's `User` node.
- **Notes:** saved `PlanningNote` records with their direct target connections. This does not imply that unsaved chat transcripts are in Relate.
- **Journey:** a bounded bundle of recent events and decisions, goals, and tracked assets.

## Run and print a result

Build the native C++ engine once:

```powershell
cmake -S cpp -B cpp/build
cmake --build cpp/build --config Release
ctest --test-dir cpp/build -C Release --output-on-failure
```

Start the app in one terminal with `pnpm run dev`. In a second terminal, print the actual Relate result:

```powershell
node scripts/print-relate-retrieval.mjs "What is my portfolio worth now?"
node scripts/print-relate-retrieval.mjs "What is connected to my Home down payment goal?"
node scripts/print-relate-retrieval.mjs "What research supported my Bitcoin decision?"
```

Use `--user=sandeep-1` to select a different graph owner or `--url=http://localhost:3001` for another local port. The script calls the same advisor route used by the app and prints the selected retrieval plan, engine, answer, and fetched Relate context.
