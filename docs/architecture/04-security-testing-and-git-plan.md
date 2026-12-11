# AeroBrief — Security, Git & Testing Plan

## 1. Security Plan (Day-One Rules)

| Rule | How AeroBrief Implements It |
|---|---|
| **No secrets in code or frontend** | `OPENAI_API_KEY` / `GEMINI_API_KEY` and `RELATE_STORE_PATH` live in `.env.local` (server-side only, never `NEXT_PUBLIC_*`). `.gitignore` excludes `.env*` (except `.env.example`). |
| **Cypher injection prevention** | All Relate queries use parameterized Cypher (`conn.query("... $id ...", { id })`) or tagged templates. User input is never interpolated into query strings. |
| **Input validation & sanitization** | Every API route validates request bodies (types, lengths, allowed enums, positive numbers) before touching Relate or the AI adapter. |
| **User isolation** | Every node and Cypher query is scoped by `user_id` (`MATCH (u:User {user_id: $userId})...`) so one user/dataset cannot read or delete another's memories. |
| **AI privacy & provenance** | Only the minimal retrieved subgraph + question is sent to the external AI provider. Every memory tracks `source` and `confirmation_status` (`confirmed` vs `inferred`). |
| **Safe error handling** | API routes return structured JSON errors without leaking stack traces, filesystem paths, or API keys. |

---

## 2. Git & Version Control Workflow

1. **Initialize early:** `git init` in `aerobrief/` with `.gitignore` and `.env.example` before writing app code.
2. **Branching strategy (clean & fast for hackathon):**
   - `main` — Always runnable, verified baseline.
   - Feature branches per milestone:
     - `feat/relate-adapter`
     - `feat/memory-api`
     - `feat/ai-advisor`
     - `feat/ui-dashboard`
3. **Commit discipline:**
   - Meaningful commit messages (`feat:`, `fix:`, `docs:`, `test:`).
   - Never commit `.env`, `node_modules/`, or real user data.
   - Commit the synthetic, judge-inspectable `relate-store/aerobrief-sandeep.rl` once seeded and verified.

---

## 3. Testing Strategy

We test alongside development—not at the end—using **Vitest** (or Node test runner) + manual end-to-end verification.

| Level | What We Verify |
|---|---|
| **Unit Tests** | Input validators, AI Context Builder formatting, idempotent ID generation, and error normalization. |
| **Integration Tests (Relate)** | Creating `Goal`, `Decision`, `Asset`, `Evidence`; `db.checkpoint()`; reopening `aerobrief-sandeep.rl` in a fresh process to verify persistence; duplicate prevention (`MERGE`); deletion without orphaned edges. |
| **API Tests** | Route handlers for valid requests, empty/invalid inputs (`400`), missing records (`404`), duplicate submissions, and user isolation (`user_id` scoping). |
| **Failure & Edge-Case Tests** | Missing/invalid BYOK AI key (graph & retrieval still work cleanly), empty graph state, and malformed JSON portfolio import. |
| **End-to-End (E2E)** | Complete critical workflow: Create Goal → Record Decision → Restart App → Ask AI Advisor → Verify Answer + Supporting Evidence. |
