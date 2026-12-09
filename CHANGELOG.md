# AeroBrief — Changelog & Engineering Decisions

All notable changes, architectural decisions, and verification milestones for **AeroBrief** (Relate by Neo4j Hackathon).

---

## 2026-12-08 — Dashboard and portfolio journey

### Commits
- `feat: add AeroBrief dashboard foundations and shared UI` — added the app shell, shared components, dashboard styling, and deployment setup.
- `feat: add Relate-backed portfolio journey and graph explorer` — added the dashboard pages, portfolio records timeline, graph views, and Relate retrieval paths.

## 2026-12-09 — Relate documentation and clean starting point

### Commits
- `docs: clarify Relate model and deployment limits` — documented the graph model, storage choice, and Vercel limitations.
- `chore: archive old graph and remove mock seeding` — preserved the previous Sandeep graph separately and removed the mock seeding script.
- `chore: start with an empty Relate store` — reset the active store to zero nodes and zero relationships so the journey can be rebuilt from the beginning.

### Current Relate store
- The active `relate-store/aerobrief.rl` is a new empty database with zero nodes and zero relationships, ready for a portfolio journey to be added from its beginning.
- The earlier Sandeep sample graph is preserved at `relate-store/aerobrief-sandeep-archive.rl` and is not the app's active store.
- Portfolio screens read the active Relate store; they do not seed or fall back to portfolio mock values.

---

## [0.2.0] — 2026-12-07 — Backend, C++17 Engine & Multi-Hop Relate Graph

### Added
- **Relate Graph Layer (`src/relate/`):**
  - `types.ts`: Full HLD 03 data contracts (`User`, `Goal`, `Decision`, `Asset`, `Preference`, `PortfolioSnapshot`, `Evidence`) plus multi-hop insight types (`GoalImpactResult`, `DecisionEvolutionLink`, `PreferenceInfluenceResult`, `AssetTimelineResult`).
  - `client.ts`: Singleton `@relate/relate@1.5.0` connection manager targeting `./relate-store/aerobrief.rl` with `db.checkpoint()` on writes and Vercel `/tmp` fallback.
  - `repository.ts`: Parameterized, `user_id`-scoped Cypher CRUD + 4 multi-hop graph traversals (`getGoalImpactGraph`, `getDecisionEvolutionChain`, `getPreferenceInfluence`, `getAssetTimeline`).
- **C++17 Core Context Engine (`cpp/`):**
  - `CMakeLists.txt`, `models.hpp`, `context_engine.hpp/.cpp`, `main.cpp`, `tests/test_engine.cpp`.
  - Implements input validation, deterministic FNV-1a `MakeStableId` deduplication, multi-field `RankMemories`, `BuildContextPrompt`, `BuildFallbackAnswer`, and stdin/stdout CLI (`--validate-goal`, `--validate-decision`, `--validate-preference`, `--rank`).
- **Domain Service & BYOK AI Advisor (`src/memory/`, `src/ai/`):**
  - `cpp-bridge.ts`, `service.ts`, `http.ts`, `provider.ts` (OpenAI + Gemini BYOK with 15s timeout), `advisor.ts` (top-5 context minimization + C++ fallback).
- **Next.js API Route Handlers (`app/api/`):**
  - `/api/health`, `/api/goals`, `/api/goals/[id]`, `/api/decisions`, `/api/decisions/[id]`, `/api/preferences`, `/api/preferences/[id]`, `/api/graph`, `/api/advisor/ask`, `/api/import`.
- **Seed Store (`scripts/seed.mjs` & `relate-store/aerobrief.rl`):**
  - Persistent single-file Relate store seeded for `alex-1` (1 User, 3 Goals, 2 Preferences, 4 Assets, 4 Decisions including `SUPERSEDES`, 4 Evidence nodes, 2 Portfolio Snapshots with per-asset `value` and `allocation_pct` on `OBSERVED_IN`).
- **Tests (`tests/` & `cpp/tests/`):**
  - `tests/relate-smoke.test.ts`, `tests/relate-persistence.test.ts`, `tests/memory-service.test.ts`, `tests/advisor-api.test.ts`, `tests/aerobrief-e2e.test.ts` (5 files / 14 tests passing).
  - `cpp/tests/test_engine.cpp` (`AeroBriefEngineTests` passing via `ctest`).

### Fixed
- **Cypher multi-collect cartesian bug:** Staged `WITH d, g, a, prev, collect(DISTINCT ...) AS preference_list` before collecting `Evidence` in `listDecisionsWithContext` so decisions with multiple preferences and evidence nodes never drop or multiply rows.
- **CI pnpm version conflict:** Removed redundant `version: 10` from `.github/workflows/ci.yml` so `pnpm/action-setup@v4` reads `packageManager` from `package.json`.
- **CMake `.ts` collision:** Excluded `cpp/build` in `tsconfig.json` and `eslint.config.mjs` so TypeScript/ESLint ignore CMake's `compiler_depend.ts` timestamp files.

### Key Decisions
1. **Standalone Repository (`aerobrief`):** Kept completely separate from private `aerovest-app` and Supabase so hackathon judges can clone, run, and inspect `relate-store/aerobrief.rl` without external credentials.
2. **Single-File Relate Mode (`aerobrief.rl`):** Selected `.rl` single-file persistence over browser OPFS so the graph store is directly inspectable in GitHub and survives restarts.
3. **Hybrid Next.js + C++17 Architecture:** Next.js handles UI, API routes, and `@relate/relate` graph persistence; C++17 handles core validation, deterministic IDs, ranking, and fallback generation.
4. **Provider-Agnostic BYOK AI:** Supports OpenAI and Gemini keys via `.env.local` or request override, with graceful C++ fallback when no key is configured.

---

## [0.1.0] — 2026-12-06 — Product Discovery, Architecture & CI Foundation

- Created product discovery & requirements baseline (`docs/01`–`09`) and HLD architecture docs (`docs/architecture/01`–`04`, `docs/design/diagrams/high-level-architecture.png`).
- Initialized Next.js 16 + React 19 + TypeScript 5.9 + Tailwind v4 + ESLint + Vitest + GitHub Actions CI (`.github/workflows/ci.yml`) + `.gitattributes` + MIT `LICENSE`.
