# AeroBrief

Connected financial memory for an AI-powered financial advisor — built for the **Relate by Neo4j ("Context, connected") Hackathon**.

> [!NOTE]
> This repository is currently in the **Product Discovery & Requirements Baseline** stage (`docs/`). Implementation and the persistent Relate store (`relate-store/`) will be added in the upcoming milestones.

## Use Case

Traditional AI financial assistants answer questions using only the current conversation or flat portfolio tables. However, financial decisions are **longitudinal**: a user's current portfolio is shaped by past decisions, financial goals, personal preferences, and changing circumstances.

**AeroBrief** solves this by building a persistent financial memory graph with **Relate by Neo4j**, connecting:
- **Financial Goals** (e.g., *Build wealth over 15 years*, *Mortgage deposit*)
- **Investment Decisions** (e.g., *Invested ₹50,000 in an index fund* + reasoning)
- **Assets** (e.g., *Index Fund*, *VTI*)
- **Portfolio Snapshots** (historical portfolio state)

When the user asks the AI advisor a question, AeroBrief traverses these connected relationships and returns **evidence-backed, contextual answers** rather than generic advice.

## How It Uses Relate

- **Mode:** Single file (planned & currently being validated for the hackathon MVP)
- **Why this mode:** Hackathon judges need to clone the repository, run the app, and inspect a persistent Relate store without running an external database server. A single-file store in `relate-store/` makes the graph portable, inspectable, and zero-setup.
- **What the graph models:**
  - `Goal` ← `[:MOTIVATED_BY]` — `Decision` — `[:INVESTED_IN]` → `Asset` — `[:OBSERVED_IN]` → `PortfolioSnapshot`

## Setup and Run

*Setup instructions and run commands will be finalized once the Relate runtime proof of concept is completed.*

## Where the Data Lives

Synthetic demonstration data will live in `./relate-store/`. **No real user financial data or API keys are committed to this repository.**

## Documentation

- [01 — Problem Statement](docs/01-problem-statement.md)
- [02 — User Personas & Stories](docs/02-user-personas.md)
- [03 — Requirements](docs/03-requirements.md)
- [04 — MVP Scope](docs/04-mvp-scope.md)
- [05 — User Flows](docs/05-user-flows.md)
- [06 — Acceptance Criteria](docs/06-acceptance-criteria.md)
- [07 — Assumptions & Risks](docs/07-assumptions-and-risks.md)
- [08 — Open Questions](docs/08-open-questions.md)
