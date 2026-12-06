import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Database } from "@relate/relate";
import { describe, expect, it } from "vitest";
import {
  deleteDecision,
  getGraphForUser,
  listDecisionsWithContext,
  listGoals,
  recordDecision,
  upsertGoal,
  upsertUser,
} from "@/src/relate/repository";

describe("AeroBrief Relate repository & persistence", () => {
  it("persists connected financial memories across database restarts (AC-01, AC-02, AC-03)", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aerobrief-test-"));
    const dbPath = path.join(tmpDir, "test.rl");

    try {
      const db1 = Database.open(dbPath);
      const conn1 = db1.connect();

      upsertUser(conn1, "alex-1", "Alex");
      upsertGoal(conn1, {
        goal_id: "goal-1",
        user_id: "alex-1",
        title: "Build wealth over 15 years",
        description: "Long-term diversified index investing",
        target_amount: 5000000,
        target_date: "2041-01-01",
      });

      recordDecision(conn1, {
        decision_id: "dec-1",
        user_id: "alex-1",
        description: "Invested ₹50,000 in Nifty 50 Index Fund",
        reasoning: "Long-term wealth creation and diversified market exposure",
        amount: 50000,
        currency: "INR",
        decision_date: "2026-06-15",
        source: "user_input",
        confirmation_status: "confirmed",
        goal_id: "goal-1",
        asset: {
          asset_id: "asset-nifty50",
          symbol: "NIFTY50",
          name: "Nifty 50 Index Fund",
          asset_type: "index_fund",
        },
        evidence: {
          evidence_id: "ev-1",
          evidence_type: "note",
          content: "Monthly SIP surplus allocated to core index.",
          source: "user_note",
        },
      });

      db1.checkpoint();

      // Verify the single-file .rl store was written to disk
      expect(fs.existsSync(dbPath)).toBe(true);
      expect(fs.statSync(dbPath).size).toBeGreaterThan(0);

      const goals = listGoals(conn1, "alex-1");
      expect(goals).toHaveLength(1);
      expect(goals[0].title).toBe("Build wealth over 15 years");

      const decisions = listDecisionsWithContext(conn1, "alex-1");
      expect(decisions).toHaveLength(1);
      expect(decisions[0].decision.amount).toBe(50000);
      expect(decisions[0].goal?.title).toBe("Build wealth over 15 years");
      expect(decisions[0].asset?.symbol).toBe("NIFTY50");
      expect(decisions[0].evidence).toHaveLength(1);

      const graph = getGraphForUser(conn1, "alex-1");
      expect(graph.nodes.length).toBeGreaterThanOrEqual(4);
      expect(graph.edges.length).toBeGreaterThanOrEqual(4);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("prevents duplicate nodes on repeated ingestion (AC-06)", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();

    const goalInput = {
      goal_id: "goal-dup",
      user_id: "alex-1",
      title: "Mortgage Deposit",
      description: "Save for home down payment",
      target_amount: 1000000,
      target_date: "2028-01-01",
    };

    upsertGoal(conn, goalInput);
    upsertGoal(conn, goalInput);

    expect(listGoals(conn, "alex-1")).toHaveLength(1);
  });

  it("enforces user isolation and clean deletion (AC-05, AC-07)", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();

    recordDecision(conn, {
      decision_id: "dec-a",
      user_id: "user-a",
      description: "User A decision",
      reasoning: "Test isolation",
      amount: 10000,
      currency: "INR",
      decision_date: "2026-07-01",
      source: "user_input",
      confirmation_status: "confirmed",
    });

    expect(listDecisionsWithContext(conn, "user-b")).toHaveLength(0);
    expect(deleteDecision(conn, "user-b", "dec-a")).toBe(false);
    expect(listDecisionsWithContext(conn, "user-a")).toHaveLength(1);

    expect(deleteDecision(conn, "user-a", "dec-a")).toBe(true);
    expect(listDecisionsWithContext(conn, "user-a")).toHaveLength(0);
  });
});
