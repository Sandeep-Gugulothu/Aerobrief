# AeroBrief

Connected financial memory for an AI-powered financial advisor — built for the **Relate by Neo4j ("Context, connected") Hackathon**.

## Use Case

Traditional AI financial assistants answer questions using only the current conversation or flat portfolio tables. However, financial decisions are **longitudinal**: a user's current portfolio is shaped by past decisions, financial goals, personal preferences, and changing circumstances.

**AeroBrief** solves this by building a persistent financial memory graph with **Relate by Neo4j**, connecting:
- **Financial Goals** (e.g., *Build wealth over 15 years*, *Home Down Payment*)
- **Investment Decisions** (e.g., *Invested ₹50,000 in Nifty 50 Index Fund* + reasoning)
- **Assets** (e.g., *NIFTY50*, *PPFAS*, *GOLDBEES*, *LIQUIDBEES*)
- **Goal-scoped preferences** (for example, cautious for a home reserve, moderate growth for long-term wealth, and high risk with a strict cap for a separate crypto experiment)
- **Portfolio Snapshots** (daily asset values; totals and allocation are derived when read)
- **Supporting Evidence** (notes and advisor sessions)

When the user asks the AI advisor a question, AeroBrief traverses these connected relationships in Relate, ranks the retrieved memories in its **C++17 Context Engine**, and returns **evidence-backed, contextual answers** rather than generic advice.

## How It Uses Relate

- **Mode:** Single file
- **Why this mode:** Hackathon judges need to clone the repository, run the app, and inspect a persistent Relate store without running an external database server. A single-file `.rl` store (`relate-store/aerobrief-sandeep.rl`) makes the graph portable, inspectable, and zero-setup.
- **What the graph models:**
  - `User -[:HAS_GOAL]-> Goal`
  - `User -[:MADE_DECISION]-> Decision`
  - `User -[:HAS_PREFERENCE]-> Preference`
  - `Decision -[:MOTIVATED_BY]-> Goal`
  - `Decision -[:INVOLVES { action, amount_minor }]-> Asset`
  - `Decision -[:INFLUENCED_BY]-> Preference`
  - `Preference -[:APPLIES_TO]-> Goal`
  - `Decision -[:SUPPORTED_BY]-> Evidence`
  - `Decision -[:REVISES]-> Decision`
  - `Asset -[:OBSERVED_IN { value_minor, currency }]-> Snapshot`
  - Snapshot totals are derived from observed asset values; there are no `NEXT_DAY` or investor-to-snapshot edges.

## Setup and Run

### Prerequisites
- **Node.js 22+** and **pnpm 10+**
- *(Optional)* **CMake 3.20+ & C++17 compiler** (`g++` / `clang++` / MSVC) for the native C++ context engine (falls back cleanly to TypeScript if not compiled)

### Install & Run
```bash
# 1. Install dependencies
pnpm install

# 2. (Optional) Build & test the C++17 Context Engine
cmake -B cpp/build -S cpp
cmake --build cpp/build
ctest --test-dir cpp/build --output-on-failure

# 3. Run the test suite (Vitest + Relate persistence + API tests)
pnpm test

# 4. Start the application
pnpm dev
```

Open **http://localhost:3000** in your browser.

### Optional: BYOK AI Provider
AeroBrief works out of the box with its deterministic **C++17 fallback** (no API key required). To use cloud LLM inference, either:
- Copy `.env.example` to `.env.local` and set `OPENAI_API_KEY` or `GEMINI_API_KEY`, **or**
- Click **BYOK** in the right-hand AI Chat sidebar and paste your OpenAI (`gpt-4o-mini`) or Gemini (`gemini-2.5-flash`) key.

## Where the Data Lives

The persistent single-file Relate store lives at:
`./relate-store/aerobrief-sandeep.rl`

This inspectable hackathon scenario belongs to Sandeep and covers 252 dated
portfolio snapshots from 2025-12-10 through 2026-12-10. It records the rental
property purchase dated 2022-08-15, then opens the tracked year with that
previously owned property share and land. It records goals, dated risk
preferences, savings and rental-income events, investments, and partial sales.
Research questions and summaries are connected to the decisions they informed;
the earlier property purchase has no invented research attached. All portfolio
values are illustrative mock data stored in Relate; the single-user demo uses
the `sandeep-1` user ID and does not seed or substitute values at runtime.
Rebuild the dedicated demo store with
`node scripts/seed-sandeep-portfolio.mjs`.

## Documentation

- [01 — Problem Statement](docs/01-problem-statement.md)
- [02 — User Personas & Stories](docs/02-user-personas.md)
- [03 — Requirements (SRS)](docs/03-requirements.md)
- [04 — MVP Scope](docs/04-mvp-scope.md)
- [05 — User Flows](docs/05-user-flows.md)
- [06 — Acceptance Criteria](docs/06-acceptance-criteria.md)
- [07 — Assumptions & Risks](docs/07-assumptions-and-risks.md)
- [08 — Open Questions](docs/08-open-questions.md)
- [09 — Implementation Plan](docs/09-implementation-plan.md)
- [Changelog & Engineering Decisions](CHANGELOG.md)
