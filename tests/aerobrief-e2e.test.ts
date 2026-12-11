import { Database } from "@relate/relate";
import { describe, expect, it } from "vitest";
import {
  listDecisionsWithContext,
  recordDecision,
  upsertGoal,
  upsertUser,
} from "@/src/relate/repository";

describe("AeroBrief Core Aim — Longitudinal Connected Financial Memory (E2E)", () => {
  it("answers why an investment was made by traversing connected Goal, Decision, Asset, and Evidence", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();

    // 1. Investor records a long-term financial goal (AC-01)
    upsertUser(conn, "alex-1", "Alex");
    upsertGoal(conn, {
      goal_id: "goal-wealth-15y",
      user_id: "alex-1",
      title: "Build wealth over 15 years",
      description: "Long-term compounding through low-cost index funds",
      target_amount: 5000000,
      target_date: "2041-01-01",
      status: "active",
    });

    // 2. Investor records an investment decision linked to Goal, Asset, and Evidence (AC-02)
    recordDecision(conn, {
      decision_id: "dec-nifty-50k",
      user_id: "alex-1",
      description: "Invested ₹50,000 in Nifty 50 Index Fund",
      reasoning: "Long-term wealth creation and diversified market exposure",
      amount: 50000,
      currency: "INR",
      decision_date: "2026-06-15",
      source: "user_input",
      confirmation_status: "confirmed",
      goal_id: "goal-wealth-15y",
      asset: {
        asset_id: "asset-nifty50",
        symbol: "NIFTY50",
        name: "Nifty 50 Index Fund",
        asset_type: "index_fund",
      },
      evidence: {
        evidence_id: "ev-sip-note",
        evidence_type: "note",
        content: "Allocated bonus surplus to core index fund for 15-year horizon.",
        source: "user_note",
      },
    });

    // 3. Investor asks: "Why did I invest ₹50,000 in this index fund, and how does it relate to my long-term goal?"
    // System retrieves connected context via Relate Cypher traversal (AC-04, AC-08)
    const connectedMemories = listDecisionsWithContext(conn, "alex-1");

    expect(connectedMemories).toHaveLength(1);
    const memory = connectedMemories[0];

    expect(memory.decision.reasoning).toBe(
      "Long-term wealth creation and diversified market exposure"
    );
    expect(memory.decision.confirmation_status).toBe("confirmed");
    expect(memory.goal?.title).toBe("Build wealth over 15 years");
    expect(memory.asset?.symbol).toBe("NIFTY50");
    expect(memory.evidence).toHaveLength(1);
    expect(memory.evidence[0].source).toBe("user_note");
  });
});
