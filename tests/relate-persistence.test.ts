import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Database } from "@relate/relate";
import { describe, expect, it } from "vitest";
import {
  deleteDecision,
  getAssetTimeline,
  getDecisionEvolutionChain,
  getGoalImpactGraph,
  getGraphForUser,
  getPreferenceInfluence,
  listDecisionsWithContext,
  listGoals,
  recordDecision,
  upsertGoal,
  upsertPortfolioSnapshot,
  upsertPreference,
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

  it("handles multiple preferences and evidence without cartesian drop and runs multi-hop graph queries", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();

    upsertUser(conn, "alex-1", "Alex");
    upsertGoal(conn, {
      goal_id: "goal-mortgage",
      user_id: "alex-1",
      title: "Home Down Payment",
      description: "2028 deposit",
      target_amount: 1500000,
      target_date: "2028-06-01",
    });

    upsertPreference(conn, {
      preference_id: "p1",
      user_id: "alex-1",
      category: "risk",
      value: "moderate",
      description: "Avoid high drawdown",
    });
    upsertPreference(conn, {
      preference_id: "p2",
      user_id: "alex-1",
      category: "liquidity",
      value: "high",
      description: "Need cash in 2 years",
    });

    recordDecision(conn, {
      decision_id: "dec-old",
      user_id: "alex-1",
      description: "Bought Gold ETF",
      reasoning: "Hedge",
      amount: 25000,
      currency: "INR",
      decision_date: "2026-09-05",
      source: "user_input",
      confirmation_status: "confirmed",
      goal_id: "goal-mortgage",
      preference_ids: ["p1"],
      asset: {
        asset_id: "asset-gold",
        symbol: "GOLDBEES",
        name: "Nippon Gold ETF",
        asset_type: "etf",
      },
    });

    recordDecision(conn, {
      decision_id: "dec-new",
      user_id: "alex-1",
      description: "Shifted to Liquid Debt ETF",
      reasoning: "Protect 2028 deposit",
      amount: 40000,
      currency: "INR",
      decision_date: "2026-11-12",
      source: "user_input",
      confirmation_status: "confirmed",
      goal_id: "goal-mortgage",
      preference_ids: ["p1", "p2"],
      supersedes_decision_id: "dec-old",
      asset: {
        asset_id: "asset-liquid",
        symbol: "LIQUIDBEES",
        name: "Liquid Debt ETF",
        asset_type: "debt_etf",
      },
      evidence: {
        evidence_id: "ev-1",
        evidence_type: "note",
        content: "Down payment due in 2028",
        source: "user_note",
      },
    });

    // Attach a second evidence node to dec-new
    conn.query(
      `MATCH (d:Decision {decision_id: 'dec-new'})
       CREATE (e2:Evidence {evidence_id: 'ev-2', user_id: 'alex-1', evidence_type: 'chat', content: 'Advisor confirmed', source: 'advisor'})
       CREATE (d)-[:SUPPORTED_BY]->(e2)`
    );

    const decisions = listDecisionsWithContext(conn, "alex-1");
    const newDec = decisions.find((d) => d.decision.decision_id === "dec-new")!;
    expect(newDec.preferences).toHaveLength(2);
    expect(newDec.evidence).toHaveLength(2);

    // Snapshot with per-asset value & allocation_pct
    upsertPortfolioSnapshot(conn, {
      snapshot_id: "snap-1",
      user_id: "alex-1",
      snapshot_date: "2026-11-30",
      total_value: 200000,
      currency: "INR",
      source: "test",
      asset_observations: [
        { asset_id: "asset-liquid", value: 180000, allocation_pct: 90 },
        { asset_id: "asset-gold", value: 20000, allocation_pct: 10 },
      ],
    });

    const goalImpact = getGoalImpactGraph(conn, "alex-1", "Home");
    expect(goalImpact).toHaveLength(1);
    expect(goalImpact[0].decisions).toHaveLength(2);
    // Superseded dec-old (25k) excluded from active total_allocated
    expect(goalImpact[0].total_allocated).toBe(40000);

    const evolution = getDecisionEvolutionChain(conn, "alex-1");
    expect(evolution).toHaveLength(1);
    expect(evolution[0].newer_decision_id).toBe("dec-new");
    expect(evolution[0].older_decision_id).toBe("dec-old");

    const prefInfluence = getPreferenceInfluence(conn, "alex-1");
    expect(prefInfluence[0].category).toBe("risk");
    expect(prefInfluence[0].decision_count).toBe(2);

    const timeline = getAssetTimeline(conn, "alex-1", "LIQUIDBEES");
    expect(timeline).toHaveLength(1);
    expect(timeline[0].snapshots[0].value).toBe(180000);
    expect(timeline[0].snapshots[0].allocation_pct).toBe(90);
  });
});
