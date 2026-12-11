import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as askPost } from "@/app/api/advisor/ask/route";
import { GET as decisionsGet, POST as decisionsPost } from "@/app/api/decisions/route";
import { DELETE as decisionDelete, PATCH as decisionPatch } from "@/app/api/decisions/[id]/route";
import { GET as goalsGet, POST as goalsPost } from "@/app/api/goals/route";
import { DELETE as goalDelete, PATCH as goalPatch } from "@/app/api/goals/[id]/route";
import { GET as graphGet } from "@/app/api/graph/route";
import { GET as healthGet } from "@/app/api/health/route";
import { POST as importPost } from "@/app/api/import/route";
import { GET as prefsGet, POST as prefsPost } from "@/app/api/preferences/route";
import { isCppEngineAvailable } from "@/src/memory/cpp-bridge";

describe("AeroBrief Next.js API Route Handlers", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aerobrief-api-"));
  const originalStorePath = process.env.RELATE_STORE_PATH;

  beforeAll(() => {
    const g = globalThis as unknown as {
      __aerobriefDb?: unknown;
      __aerobriefConn?: unknown;
    };
    delete g.__aerobriefDb;
    delete g.__aerobriefConn;
    process.env.RELATE_STORE_PATH = path.join(tmpDir, "api-test.rl");
  });

  afterAll(() => {
    process.env.RELATE_STORE_PATH = originalStorePath;
    const g = globalThis as unknown as {
      __aerobriefDb?: unknown;
      __aerobriefConn?: unknown;
    };
    delete g.__aerobriefDb;
    delete g.__aerobriefConn;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("reports health status cleanly", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      status: string;
      relate: { connected: boolean };
      cpp_engine: { available: boolean };
    };
    expect(body.status).toBe("ok");
    expect(body.relate.connected).toBe(true);
    expect(body.cpp_engine.available).toBe(isCppEngineAvailable());
  });

  it("validates bad inputs with 400 and missing records with 404", async () => {
    const badGoal = await goalsPost(
      new Request("http://localhost/api/goals", {
        method: "POST",
        body: JSON.stringify({ title: "", target_amount: -1, target_date: "" }),
      })
    );
    expect(badGoal.status).toBe(400);

    const badAsk = await askPost(
      new Request("http://localhost/api/advisor/ask", {
        method: "POST",
        body: JSON.stringify({ question: "   " }),
      })
    );
    expect(badAsk.status).toBe(400);

    const missingGoal = await goalPatch(
      new Request("http://localhost/api/goals/nonexistent", {
        method: "PATCH",
        body: JSON.stringify({ status: "paused" }),
      }),
      { params: Promise.resolve({ id: "nonexistent" }) }
    );
    expect(missingGoal.status).toBe(404);
  });

  it("runs full CRUD + graph + advisor + import flow via HTTP handlers", async () => {
    const goalRes = await goalsPost(
      new Request("http://localhost/api/goals", {
        method: "POST",
        headers: { "x-user-id": "api-user" },
        body: JSON.stringify({
          title: "Build wealth over 15 years",
          description: "Index investing",
          target_amount: 5000000,
          target_date: "2041-01-01",
        }),
      })
    );
    expect(goalRes.status).toBe(201);
    const { goal } = (await goalRes.json()) as { goal: { goal_id: string } };

    const prefRes = await prefsPost(
      new Request("http://localhost/api/preferences", {
        method: "POST",
        headers: { "x-user-id": "api-user" },
        body: JSON.stringify({
          category: "horizon",
          value: "15+ years",
        }),
      })
    );
    expect(prefRes.status).toBe(201);
    const { preference } = (await prefRes.json()) as {
      preference: { preference_id: string };
    };

    const decRes = await decisionsPost(
      new Request("http://localhost/api/decisions", {
        method: "POST",
        headers: { "x-user-id": "api-user" },
        body: JSON.stringify({
          description: "Invested ₹50,000 in Nifty 50 Index Fund",
          reasoning: "Long-term wealth creation",
          amount: 50000,
          decision_date: "2026-06-15",
          goal_id: goal.goal_id,
          preference_ids: [preference.preference_id],
          asset: {
            symbol: "NIFTY50",
            name: "Nifty 50 Index Fund",
            asset_type: "index_fund",
          },
          evidence: {
            content: "SIP bonus allocation",
            source: "user_note",
          },
        }),
      })
    );
    expect(decRes.status).toBe(201);
    const { decision } = (await decRes.json()) as {
      decision: { decision: { decision_id: string } };
    };

    // Graph endpoint
    const graphRes = await graphGet(
      new Request("http://localhost/api/graph?user_id=api-user")
    );
    expect(graphRes.status).toBe(200);
    const graphBody = (await graphRes.json()) as {
      stats: { total_nodes: number; total_edges: number };
    };
    expect(graphBody.stats.total_nodes).toBeGreaterThanOrEqual(5);
    expect(graphBody.stats.total_edges).toBeGreaterThanOrEqual(5);

    // Advisor ask endpoint
    const askRes = await askPost(
      new Request("http://localhost/api/advisor/ask", {
        method: "POST",
        headers: { "x-user-id": "api-user" },
        body: JSON.stringify({
          question: "Why did I invest in Nifty 50?",
        }),
      })
    );
    expect(askRes.status).toBe(200);
    const askBody = (await askRes.json()) as {
      answer: string;
      supporting_memories: unknown[];
    };
    expect(askBody.answer).toContain("Nifty 50 Index Fund");
    expect(askBody.supporting_memories).toHaveLength(1);

    // User isolation check: other user sees empty lists
    const otherGoals = await goalsGet(
      new Request("http://localhost/api/goals?user_id=other-user")
    );
    const otherGoalsBody = (await otherGoals.json()) as { goals: unknown[] };
    expect(otherGoalsBody.goals).toHaveLength(0);

    // Update & Delete
    const patchDec = await decisionPatch(
      new Request(`http://localhost/api/decisions/${decision.decision.decision_id}`, {
        method: "PATCH",
        headers: { "x-user-id": "api-user" },
        body: JSON.stringify({ amount: 75000 }),
      }),
      { params: Promise.resolve({ id: decision.decision.decision_id }) }
    );
    expect(patchDec.status).toBe(200);

    const listDec = await decisionsGet(
      new Request("http://localhost/api/decisions?user_id=api-user")
    );
    const listDecBody = (await listDec.json()) as {
      decisions: Array<{ decision: { amount: number } }>;
    };
    expect(listDecBody.decisions[0].decision.amount).toBe(75000);

    const delDec = await decisionDelete(
      new Request(`http://localhost/api/decisions/${decision.decision.decision_id}?user_id=api-user`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: decision.decision.decision_id }) }
    );
    expect(delDec.status).toBe(200);

    const delGoal = await goalDelete(
      new Request(`http://localhost/api/goals/${goal.goal_id}?user_id=api-user`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: goal.goal_id }) }
    );
    expect(delGoal.status).toBe(200);

    const listPrefsRes = await prefsGet(
      new Request("http://localhost/api/preferences?user_id=api-user")
    );
    expect(listPrefsRes.status).toBe(200);

    // Import endpoint
    const impRes = await importPost(
      new Request("http://localhost/api/import", {
        method: "POST",
        body: JSON.stringify({
          user: { user_id: "api-import", name: "API Import User" },
          goals: [
            {
              title: "College Fund",
              target_amount: 2000000,
              target_date: "2036-01-01",
            },
          ],
        }),
      })
    );
    expect(impRes.status).toBe(201);
  });
});
