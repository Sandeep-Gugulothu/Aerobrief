# AeroBrief — Phased Implementation Plan

## Phase 1: Core MVP (Must-Have Workflow)

**Goal:** Prove the end-to-end connected memory workflow with persistent Relate storage.

1. **Project & Git Setup**
   - Initialize Git (`main` branch), configure Next.js + TypeScript + Tailwind, and add MIT `LICENSE`.
2. **Relate Adapter & Graph Schema (`src/relate/`)**
   - Singleton Relate database manager opening `relate-store/aerobrief-sandeep.rl` (with `db.checkpoint()` on writes).
   - Parameterized Cypher repository for `User`, `Goal`, `Decision`, `Asset`, `Preference`, `PortfolioSnapshot`, `Evidence`.
   - Reproducible seed script (`scripts/seed-sandeep-portfolio.mjs`) to populate the inspectable Relate store for judges.
3. **Memory & Retrieval Domain (`src/memory/`, `src/ai/`, `cpp/`)**
   - C++20 Context Engine (`cpp/`) for scoring and ranking connected memories (`Decision` + `Goal` + `Asset` + `Evidence`).
   - Idempotent create/read/update/delete operations (`MERGE` + ownership checks).
   - Multi-hop Cypher retrieval (e.g., *Decision → MOTIVATED_BY → Goal*, *Decision → INVESTED_IN → Asset*, *Decision → SUPPORTED_BY → Evidence*).
   - AI Context Builder + BYOK AI Provider Adapter (OpenAI / Gemini) with graceful fallback if no API key is set.
4. **Application API (`app/api/`)**
   - `GET/POST /api/goals`
   - `GET/POST/DELETE /api/decisions`
   - `GET /api/graph` (nodes + edges for explorer)
   - `POST /api/advisor/ask` (Cypher retrieval + AI response + supporting evidence)
   - `POST /api/import` (synthetic / JSON portfolio import)
5. **Core UI Screens (`app/`)**
   - **Memory Dashboard** — Goals, recent decisions, memory stats.
   - **Add Memory** — Create goal / record decision & reasoning.
   - **AI Advisor** — Ask questions, view contextual answer + supporting evidence cards.
   - **Graph Explorer** — Interactive visual graph of nodes & relationships.
   - **Memory Management** — Inspect, edit, and delete stored memories.

## Phase 2: Polish, Validation & Submission Readiness

1. **Automated Tests (`tests/`):** Unit + Relate persistence + API edge-case tests.
2. **Judge Reproducibility:** Clean `README.md` following the organizer template, `.env.example`, and verified `relate-store/aerobrief-sandeep.rl`.
3. **Demo & Devpost:** 1–2 minute screen-share video, `relate` + `relate-neo4j-hackathon` GitHub topics, and Devpost submission.

## Phase 3: Future Integration (Post-Hackathon)

- Connect private `aerovest-app` to AeroBrief via its REST/adapter boundary.
- Sync Supabase `financial_profiles`, `positions`, and `position_snapshots` into AeroBrief.
- Add semantic/vector search and multi-user authentication.
