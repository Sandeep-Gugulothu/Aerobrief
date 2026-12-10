# Relate: now and later

## What we know

- Relate keeps the working graph in memory. Its `.rl` file persists changes only while the file is on durable storage.
- Relate supports 64-bit floating point values. They are not exact decimal money, so store money as integer paise and format it for display.
- Vercel functions can restart and run on separate instances. `/tmp` is temporary and not shared, so it cannot be the user's graph store.

## Where we want to go

The user should own their Relate store. AeroBrief connects to it and fetches only the data needed for a screen or question. The deployed app does not do this yet: it uses an embedded local store. We need a secure connection and access-control layer before user-owned stores can work with the Vercel app.

For the hackathon, keep the demo `.rl` file in the repo so judges can inspect it. Do not treat Vercel edits as durable.

## Later

Keep snapshots in Relate for this demo. Consider Postgres only when real users, long history, or query load makes snapshot retrieval hard to manage. Keep decisions, goals, preferences, events, and evidence in Relate.

Allow one asset to support multiple goals: let users select several goals when adding or editing an asset, store one `SUPPORTS_GOAL` relationship per goal, and show all related goals in the asset table.

For asset history, distinguish correcting a mistaken entry from recording a real buy or sale. A correction should be marked as a correction; a buy or sale should be a separate dated action that changes the current position. Preserve the earlier record so the journey can explain what changed and why.

For live AI Corner actions, write the research question and relevant findings as `Evidence` only when the user confirms an action. Connect that evidence to the resulting `Decision`, its asset, goal, and the preference considered. A question with no confirmed action stays conversation context and does not become an investment record.
