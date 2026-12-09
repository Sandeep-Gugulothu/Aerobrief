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
