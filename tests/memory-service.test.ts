import { Database } from "@relate/relate";
import { describe, expect, it } from "vitest";
import { askAdvisor } from "@/src/ai/advisor";
import {
  classifyRetrievalQuestion,
  isCppEngineAvailable,
  rankMemoriesViaCpp,
} from "@/src/memory/cpp-bridge";
import {
  createDecisionMemory,
  createGoalMemory,
  createPreferenceMemory,
  deleteGoalMemory,
  importPortfolioJson,
  listDecisionsWithContext,
  listGoals,
  listPortfolioSnapshots,
  listPreferences,
  updateDecisionMemory,
  updateGoalMemory,
  ValidationError,
} from "@/src/memory/service";

describe("Memory Service & C++ Engine Integration", () => {
  it("invokes the compiled C++ engine when available", () => {
    const classified = classifyRetrievalQuestion("What's my portfolio worth now?");
    expect(classified.intent).toBe("portfolio_value");
    expect(classified.engine).toBe(isCppEngineAvailable() ? "cpp" : "ts-fallback");
  });

  it("validates goal, decision, and preference inputs strictly", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();

    expect(() =>
      createGoalMemory(conn, {
        title: "   ",
        target_amount: 100000,
        target_date: "2035-01-01",
      })
    ).toThrow(ValidationError);

    expect(() =>
      createGoalMemory(conn, {
        title: "Retirement",
        target_amount: -10,
        target_date: "2035-01-01",
      })
    ).toThrow(ValidationError);

    expect(() =>
      createDecisionMemory(conn, {
        description: "Bought Index Fund",
        reasoning: "",
        amount: 50000,
        decision_date: "2026-06-15",
      })
    ).toThrow(ValidationError);

    expect(() =>
      createPreferenceMemory(conn, {
        category: "",
        value: "moderate",
      })
    ).toThrow(ValidationError);
  });

  it("creates, updates, connects preferences & supersedes, and deletes cleanly", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();

    const goal = createGoalMemory(conn, {
      user_id: "alex-1",
      title: "Build wealth over 15 years",
      target_amount: 5000000,
      target_date: "2041-01-01",
    });

    const pref = createPreferenceMemory(conn, {
      user_id: "alex-1",
      category: "horizon",
      value: "15+ years",
      description: "Long-term index investing",
    });

    const firstDec = createDecisionMemory(conn, {
      user_id: "alex-1",
      description: "Bought Gold ETF",
      reasoning: "Short-term hedge",
      amount: 20000,
      decision_date: "2026-05-01",
      goal_id: goal.goal_id,
      preference_ids: [pref.preference_id],
      asset: {
        symbol: "GOLDBEES",
        name: "Gold ETF",
        asset_type: "etf",
      },
      evidence: {
        content: "Temporary market hedge.",
        source: "user_note",
      },
    });

    const secondDec = createDecisionMemory(conn, {
      user_id: "alex-1",
      description: "Invested ₹50,000 in Nifty 50 Index Fund",
      reasoning: "Long-term wealth compounding",
      amount: 50000,
      decision_date: "2026-06-15",
      goal_id: goal.goal_id,
      preference_ids: [pref.preference_id],
      supersedes_decision_id: firstDec.decision.decision_id,
      asset: {
        symbol: "NIFTY50",
        name: "Nifty 50 Index Fund",
        asset_type: "index_fund",
      },
      evidence: {
        content: "Shifted into core index fund.",
        source: "user_note",
      },
    });

    expect(secondDec.supersedes_decision_id).toBe(firstDec.decision.decision_id);
    expect(secondDec.preferences).toHaveLength(1);

    const updatedGoal = updateGoalMemory(conn, "alex-1", goal.goal_id, {
      status: "paused",
    });
    expect(updatedGoal?.status).toBe("paused");

    const updatedDec = updateDecisionMemory(
      conn,
      "alex-1",
      secondDec.decision.decision_id,
      { amount: 60000 }
    );
    expect(updatedDec?.decision.amount).toBe(60000);

    const ranked = rankMemoriesViaCpp(
      "Why did I invest in Nifty 50?",
      listDecisionsWithContext(conn, "alex-1")
    );
    expect(ranked.engine).toBe(isCppEngineAvailable() ? "cpp" : "ts-fallback");
    expect(ranked.rankedMemories[0].decision.decision_id).toBe(
      secondDec.decision.decision_id
    );

    expect(deleteGoalMemory(conn, "alex-1", goal.goal_id)).toBe(true);
    expect(listGoals(conn, "alex-1")).toHaveLength(0);
  });

  it("imports JSON portfolio idempotently without duplicates", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();

    const payload = {
      user: { user_id: "import-user", name: "Jordan" },
      goals: [
        {
          title: "Retirement 2045",
          target_amount: 10000000,
          target_date: "2045-01-01",
        },
      ],
      preferences: [
        { category: "risk", value: "moderate", description: "Balanced" },
      ],
      decisions: [
        {
          description: "Bought Nifty 50 ETF",
          reasoning: "Core equity allocation",
          amount: 25000,
          decision_date: "2026-07-10",
          asset: {
            symbol: "NIFTYBEES",
            name: "Nifty 50 ETF",
            asset_type: "etf",
          },
        },
      ],
      snapshots: [
        {
          snapshot_date: "2026-07-31",
          total_value: 250000,
          currency: "INR",
        },
      ],
    };

    importPortfolioJson(conn, payload);
    importPortfolioJson(conn, payload);

    expect(listGoals(conn, "import-user")).toHaveLength(1);
    expect(listPreferences(conn, "import-user")).toHaveLength(1);
    expect(listDecisionsWithContext(conn, "import-user")).toHaveLength(1);
    expect(listPortfolioSnapshots(conn, "import-user")).toHaveLength(1);
  });

  it("uses C++ fallback when no AI key is configured and uses OpenAI/Gemini when mocked", async () => {
    const db = Database.open(":memory:");
    const conn = db.connect();

    const goal = createGoalMemory(conn, {
      user_id: "alex-1",
      title: "Build wealth over 15 years",
      target_amount: 5000000,
      target_date: "2041-01-01",
    });

    createDecisionMemory(conn, {
      user_id: "alex-1",
      description: "Invested ₹50,000 in Nifty 50 Index Fund",
      reasoning: "Long-term wealth creation",
      amount: 50000,
      decision_date: "2026-06-15",
      goal_id: goal.goal_id,
      asset: {
        symbol: "NIFTY50",
        name: "Nifty 50 Index Fund",
        asset_type: "index_fund",
      },
      evidence: {
        content: "Monthly SIP surplus.",
        source: "user_note",
      },
    });

    const fallbackRes = await askAdvisor({
      conn,
      userId: "alex-1",
      question: "Why did I invest in Nifty 50?",
    });
    expect(fallbackRes.mode).toBe("cpp-fallback");
    expect(fallbackRes.engine).toBe(isCppEngineAvailable() ? "cpp" : "ts-fallback");
    expect(fallbackRes.answer).toContain("Nifty 50 Index Fund");
    expect(fallbackRes.supporting_memories).toHaveLength(1);

    const mockOpenAiFetch = (async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content:
                  "You invested ₹50,000 in Nifty 50 to support your 15-year wealth goal.",
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )) as unknown as typeof fetch;

    const openAiRes = await askAdvisor({
      conn,
      userId: "alex-1",
      question: "Why did I invest in Nifty 50?",
      provider: "openai",
      apiKey: "test-key",
      fetchImpl: mockOpenAiFetch,
    });
    expect(openAiRes.mode).toBe("openai");
    expect(openAiRes.answer).toContain("15-year wealth goal");
  });
});
