import { describe, expect, it } from "vitest";
import { classifyRetrievalQuestion, type RetrievalIntent } from "@/src/memory/cpp-bridge";

const scenarios: Array<[string, RetrievalIntent]> = [
  ["What's my portfolio worth now?", "portfolio_value"],
  ["What was my portfolio worth on a date?", "portfolio_value"],
  ["How has my portfolio changed over the last month?", "portfolio_history"],
  ["Show my allocation on a date.", "portfolio_allocation"],
  ["Which assets contribute most to my portfolio?", "portfolio_allocation"],
  ["What changed between two dates?", "portfolio_history"],
  ["Which assets fell the most recently?", "asset_history"],
  ["Which assets rose the most recently?", "asset_history"],
  ["What was my lowest portfolio value this year?", "portfolio_history"],
  ["Which decisions happened around a portfolio change?", "events"],
  ["What goals do I have?", "goals"],
  ["What is connected to this goal?", "goal_context"],
  ["What progress have I made toward my goal?", "goal_context"],
  ["Which assets are linked to this goal?", "goal_context"],
  ["What is the current value of assets linked to this goal?", "goal_context"],
  ["How much of my target is covered?", "goal_context"],
  ["Which decisions are recorded for this goal?", "goal_context"],
  ["What could put this goal at risk?", "goal_context"],
  ["What assets could fund this goal?", "goal_context"],
  ["Which goals have no linked investments?", "goals"],
  ["What assets do I own now?", "asset_context"],
  ["Tell me about this asset.", "asset_context"],
  ["What is this asset worth over time?", "asset_history"],
  ["What did I pay for this asset, and what is it worth now?", "asset_history"],
  ["When did I buy or add to this asset?", "asset_context"],
  ["Have I sold any of this asset?", "asset_context"],
  ["Why do I own this asset?", "asset_context"],
  ["What assets are linked to this goal?", "goal_context"],
  ["Which decisions changed this asset position?", "decision_context"],
  ["Which assets have no recorded purpose?", "asset_context"],
  ["Why did I make this investment?", "decision_context"],
  ["What exactly did I decide to do?", "decision_context"],
  ["What research supported this decision?", "evidence"],
  ["What did I conclude after researching?", "evidence"],
  ["Which decisions have no supporting evidence?", "evidence"],
  ["Which decisions are recorded for my goal?", "goal_context"],
  ["Which preferences influenced these actions?", "preference_context"],
  ["Did I change my mind about this decision?", "decision_context"],
  ["What investment actions did I take in a date range?", "decision_context"],
  ["Which decisions are unconfirmed or inferred?", "decision_context"],
  ["What is my financial profile?", "profile"],
  ["What risk preferences have I recorded?", "preference_context"],
  ["What preference applies to this goal?", "preference_context"],
  ["What preference influenced this decision?", "preference_context"],
  ["Which actions reflect this preference?", "preference_context"],
  ["What happened before this investment decision?", "events"],
  ["What portfolio events happened on a date?", "events"],
  ["What notes did I save about this goal or asset?", "notes"],
  ["What did I ask Aero about this investment?", "notes"],
  ["Tell me the story of my financial journey.", "journey"],
];

describe("50 Relate question routes", () => {
  it("selects a fixed retrieval plan for every planned question", () => {
    expect(scenarios).toHaveLength(50);
    const mismatches = scenarios.flatMap(([question, expected]) => {
      const actual = classifyRetrievalQuestion(question).intent;
      return actual === expected ? [] : [{ question, expected, actual }];
    });
    expect(mismatches).toEqual([]);
  });
});
