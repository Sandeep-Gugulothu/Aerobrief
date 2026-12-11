import { Database } from "@relate/relate";
import { describe, expect, it } from "vitest";
import { retrieveRelateContext } from "@/src/relate/retrieval";
import {
  recordDecision,
  savePlanningNote,
  saveTrackedAsset,
  updateUserFinancialProfile,
  upsertGoal,
  upsertPortfolioSnapshot,
  upsertPreference,
  upsertUser,
} from "@/src/relate/repository";

describe("question-specific Relate retrieval", () => {
  it("fetches a portfolio total from dated asset observations, not a stored total", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();
    upsertUser(conn, "retrieval-user", "Sandeep");
    saveTrackedAsset(conn, {
      user_id: "retrieval-user", asset_id: "asset-equity", symbol: "NIFTY50",
      name: "Nifty 50 ETF", asset_type: "equity_etf", value: 50000,
      quantity: 10, unit_value: 5000, cost_basis_per_unit: 4500,
      as_of: "2026-12-01", goal_id: undefined,
    });

    const result = retrieveRelateContext(conn, "retrieval-user", "What is my portfolio worth on 2026-12-01?");
    expect(result.intent).toBe("portfolio_value");
    expect(result.records).toHaveLength(1);
    expect(result.records[0]).toMatchObject({ as_of: "2026-12-01", total_value: 50000 });
  });

  it("returns linked goal, asset, decision, preference, evidence, event, and note context", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();
    upsertUser(conn, "retrieval-user", "Sandeep");
    upsertGoal(conn, {
      goal_id: "goal-home", user_id: "retrieval-user", title: "Home down payment",
      description: "Save a stable deposit", target_amount: 1500000, target_date: "2028-06-01",
    });
    upsertPreference(conn, {
      preference_id: "pref-cautious", user_id: "retrieval-user", category: "risk",
      value: "cautious", description: "Protect the near-term reserve",
    });
    saveTrackedAsset(conn, {
      user_id: "retrieval-user", asset_id: "asset-liquid", symbol: "LIQUIDBEES",
      name: "Liquid Debt ETF", asset_type: "debt_etf", value: 50000,
      quantity: 50, unit_value: 1000, cost_basis_per_unit: 990,
      as_of: "2026-12-01", goal_id: "goal-home", purpose: "Keep the home deposit stable",
    });
    recordDecision(conn, {
      decision_id: "decision-liquid", user_id: "retrieval-user",
      description: "Moved savings into Liquid Debt ETF", reasoning: "Protect the home deposit",
      amount: 50000, currency: "INR", decision_date: "2026-12-01", source: "user_confirmed",
      confirmation_status: "confirmed", goal_id: "goal-home", preference_ids: ["pref-cautious"],
      asset: { asset_id: "asset-liquid", symbol: "LIQUIDBEES", name: "Liquid Debt ETF", asset_type: "debt_etf" },
      evidence: { evidence_id: "evidence-home", evidence_type: "research", content: "Compared liquid fund risk and liquidity", source: "user-approved research" },
    });
    conn.query(
      `CREATE (e:PortfolioEvent {event_id:$eventId,user_id:$userId,event_date:$date,event_type:$type,title:$title,description:$description})
       WITH e MATCH (u:User {user_id:$userId}) CREATE (u)-[:EXPERIENCED]->(e)
       WITH e MATCH (g:Goal {goal_id:$goalId}) CREATE (e)-[:AFFECTS {impact:'supports'}]->(g)
       WITH e MATCH (d:Decision {decision_id:'decision-liquid'}) CREATE (e)-[:RECORDED_DECISION]->(d)`,
      { eventId: "event-home", userId: "retrieval-user", date: "2026-12-01", type: "investment", title: "Started the home reserve", description: "Moved savings to a lower-volatility fund.", goalId: "goal-home" },
    );
    savePlanningNote(conn, { user_id: "retrieval-user", title: "Home reserve note", content: "Keep this money available before the home purchase.", goal_id: "goal-home" });

    const goal = retrieveRelateContext(conn, "retrieval-user", "What is connected to my Home down payment goal?");
    expect(goal.intent).toBe("goal_context");
    expect(JSON.stringify(goal.records)).toContain("LIQUIDBEES");
    expect(JSON.stringify(goal.records)).toContain("Protect the home deposit");
    expect(JSON.stringify(goal.records)).toContain("progress_note");

    const asset = retrieveRelateContext(conn, "retrieval-user", "Tell me about LIQUIDBEES");
    expect(asset.intent).toBe("asset_context");
    expect(JSON.stringify(asset.records)).toContain("Home down payment");
    expect(JSON.stringify(asset.records)).toContain("Moved savings into Liquid Debt ETF");
    expect((asset.records[0] as { latest_observations: Array<{ unrealized_profit_loss: number }> }).latest_observations[0].unrealized_profit_loss).toBe(500);

    const evidence = retrieveRelateContext(conn, "retrieval-user", "What research supported this decision?");
    expect(evidence.intent).toBe("evidence");
    expect(evidence.decision_candidates[0].evidence[0].content).toContain("Compared liquid fund");

    const preferences = retrieveRelateContext(conn, "retrieval-user", "Which risk preference influenced this decision?");
    expect(preferences.intent).toBe("preference_context");
    expect(JSON.stringify(preferences.records)).toContain("Protect the near-term reserve");

    const event = retrieveRelateContext(conn, "retrieval-user", "What portfolio events happened?");
    expect(event.intent).toBe("events");
    expect(JSON.stringify(event.records)).toContain("Started the home reserve");
    expect(JSON.stringify(event.records)).toContain("RECORDED_DECISION");

    const note = retrieveRelateContext(conn, "retrieval-user", "What notes did I save about my home?");
    expect(note.intent).toBe("notes");
    expect(JSON.stringify(note.records)).toContain("Keep this money available");
    expect(JSON.stringify(note.records)).toContain("ABOUT_GOAL");

    updateUserFinancialProfile(conn, "retrieval-user", {
      age_band: "25-34", income_amount_minor: 72000000, income_currency: "INR",
      risk_preference: "balanced", financial_about: "Saving for a home.",
    });
    const profile = retrieveRelateContext(conn, "retrieval-user", "What is my financial profile?");
    expect(profile.intent).toBe("profile");
    expect(JSON.stringify(profile.records)).toContain("balanced");

    const decision = retrieveRelateContext(conn, "retrieval-user", "Why did I make this investment?");
    expect(decision.intent).toBe("decision_context");
    expect(decision.decision_candidates).toHaveLength(1);
    expect(decision.decision_candidates[0].asset?.symbol).toBe("LIQUIDBEES");
    const decisionGraph = JSON.stringify(decision.records);
    expect(decisionGraph).toContain("position_action");
    expect(decisionGraph).toContain("RECORDED_DECISION");
    expect(decisionGraph).toContain("user-approved research");
  });

  it("returns chronological portfolio history and preserves per-asset observations", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();
    upsertUser(conn, "retrieval-user", "Sandeep");
    conn.query(`MATCH (u:User {user_id:'retrieval-user'}) CREATE (a:Asset {asset_id:'asset-a',symbol:'NIFTY50',name:'Nifty ETF',asset_type:'equity_etf'}) CREATE (u)-[:TRACKS]->(a)`);
    for (const [date, value] of [["2026-11-30", 50000], ["2026-12-01", 52000]] as const) {
      upsertPortfolioSnapshot(conn, {
        snapshot_id: `snapshot-${date}`, user_id: "retrieval-user", snapshot_date: date,
        total_value: 0, currency: "INR", source: "test",
        asset_observations: [{ asset_id: "asset-a", value, allocation_pct: 100, quantity: 10, unit_value: value / 10 }],
      });
    }
    const history = retrieveRelateContext(conn, "retrieval-user", "How has my portfolio changed over the last month?");
    expect(history.intent).toBe("portfolio_history");
    expect(history.records).toHaveLength(2);
    expect((history.records[0] as { total_value: number }).total_value).toBe(50000);
    expect((history.records[1] as { total_value: number }).total_value).toBe(52000);

    const assetHistory = retrieveRelateContext(conn, "retrieval-user", "Show my NIFTY50 asset history");
    expect(assetHistory.intent).toBe("asset_history");
    expect(assetHistory.records).toHaveLength(2);
    expect((assetHistory.records[1] as { value: number }).value).toBe(52000);
  });

  it("never returns another user's records", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();
    upsertUser(conn, "owner-a", "A");
    upsertGoal(conn, { goal_id: "private-goal", user_id: "owner-a", title: "Private goal", description: "", target_amount: 1, target_date: "2030-01-01" });
    expect(retrieveRelateContext(conn, "owner-b", "What goals do I have?").records).toEqual([]);
  });
});
