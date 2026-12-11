#include "aerobrief/context_engine.hpp"
#include <cassert>
#include <iostream>

int main() {
  aerobrief::ContextEngine engine;

  // Retrieval intent routing must select fixed graph query families.
  assert(engine.ClassifyRetrievalIntent("What is my portfolio worth now?") == "portfolio_value");
  assert(engine.ClassifyRetrievalIntent("Show my asset allocation") == "portfolio_allocation");
  assert(engine.ClassifyRetrievalIntent("How has my portfolio changed over the last month?") == "portfolio_history");
  assert(engine.ClassifyRetrievalIntent("How has my gold asset changed over time?") == "asset_history");
  assert(engine.ClassifyRetrievalIntent("What goals do I have?") == "goals");
  assert(engine.ClassifyRetrievalIntent("How far have I progressed toward my house goal?") == "goal_context");
  assert(engine.ClassifyRetrievalIntent("What do I own in crypto?") == "asset_context");
  assert(engine.ClassifyRetrievalIntent("Why did I buy gold and what research supported it?") == "evidence");
  assert(engine.ClassifyRetrievalIntent("Which risk preference influenced the decision?") == "preference_context");
  assert(engine.ClassifyRetrievalIntent("What portfolio events happened recently?") == "events");
  assert(engine.ClassifyRetrievalIntent("What is my financial profile?") == "profile");
  assert(engine.ClassifyRetrievalIntent("What notes did I save about my home?") == "notes");
  assert(engine.ClassifyRetrievalIntent("Tell me my financial journey so far") == "journey");

  struct RetrievalCase { const char* question; const char* intent; };
  const RetrievalCase retrieval_cases[] = {
      {"What's my portfolio worth now?", "portfolio_value"},
      {"What was my portfolio worth on a date?", "portfolio_value"},
      {"How has my portfolio changed over the last month?", "portfolio_history"},
      {"Show my allocation on a date.", "portfolio_allocation"},
      {"Which assets contribute most to my portfolio?", "portfolio_allocation"},
      {"What changed between two dates?", "portfolio_history"},
      {"Which assets fell the most recently?", "asset_history"},
      {"Which assets rose the most recently?", "asset_history"},
      {"What was my lowest portfolio value this year?", "portfolio_history"},
      {"Which decisions happened around a portfolio change?", "events"},
      {"What goals do I have?", "goals"},
      {"What is connected to this goal?", "goal_context"},
      {"What progress have I made toward my goal?", "goal_context"},
      {"Which assets are linked to this goal?", "goal_context"},
      {"What is the current value of assets linked to this goal?", "goal_context"},
      {"How much of my target is covered?", "goal_context"},
      {"Which decisions are recorded for this goal?", "goal_context"},
      {"What could put this goal at risk?", "goal_context"},
      {"What assets could fund this goal?", "goal_context"},
      {"Which goals have no linked investments?", "goals"},
      {"What assets do I own now?", "asset_context"},
      {"Tell me about this asset.", "asset_context"},
      {"What is this asset worth over time?", "asset_history"},
      {"What did I pay for this asset, and what is it worth now?", "asset_history"},
      {"When did I buy or add to this asset?", "asset_context"},
      {"Have I sold any of this asset?", "asset_context"},
      {"Why do I own this asset?", "asset_context"},
      {"What assets are linked to this goal?", "goal_context"},
      {"Which decisions changed this asset position?", "decision_context"},
      {"Which assets have no recorded purpose?", "asset_context"},
      {"Why did I make this investment?", "decision_context"},
      {"What exactly did I decide to do?", "decision_context"},
      {"What research supported this decision?", "evidence"},
      {"What did I conclude after researching?", "evidence"},
      {"Which decisions have no supporting evidence?", "evidence"},
      {"Which decisions are recorded for my goal?", "goal_context"},
      {"Which preferences influenced these actions?", "preference_context"},
      {"Did I change my mind about this decision?", "decision_context"},
      {"What investment actions did I take in a date range?", "decision_context"},
      {"Which decisions are unconfirmed or inferred?", "decision_context"},
      {"What is my financial profile?", "profile"},
      {"What risk preferences have I recorded?", "preference_context"},
      {"What preference applies to this goal?", "preference_context"},
      {"What preference influenced this decision?", "preference_context"},
      {"Which actions reflect this preference?", "preference_context"},
      {"What happened before this investment decision?", "events"},
      {"What portfolio events happened on a date?", "events"},
      {"What notes did I save about this goal or asset?", "notes"},
      {"What did I ask Aero about this investment?", "notes"},
      {"Tell me the story of my financial journey.", "journey"},
  };
  for (const auto& test_case : retrieval_cases) {
    const auto selected = engine.ClassifyRetrievalIntent(test_case.question);
    if (selected != test_case.intent) {
      std::cerr << "Retrieval route mismatch: " << test_case.question
                << " => " << selected << " (expected " << test_case.intent << ")\n";
    }
    assert(selected == test_case.intent);
  }

  // 1. Validation tests (empty / invalid inputs must fail)
  assert(!engine.ValidateGoal("", 100000.0, "2040-01-01").valid);
  assert(!engine.ValidateGoal("Retirement", -500.0, "2040-01-01").valid);
  assert(!engine.ValidateGoal("Retirement", 100000.0, "").valid);
  assert(engine.ValidateGoal("Build wealth over 15 years", 5000000.0, "2041-01-01").valid);

  assert(!engine.ValidateDecision("", "Long-term", 50000.0, "2026-06-15").valid);
  assert(!engine.ValidateDecision("Invested in Nifty 50", "", 50000.0, "2026-06-15").valid);
  assert(!engine.ValidateDecision("Invested in Nifty 50", "Long-term", 0.0, "2026-06-15").valid);
  assert(engine.ValidateDecision("Invested in Nifty 50", "Long-term", 50000.0, "2026-06-15").valid);

  assert(!engine.ValidatePreference("", "moderate").valid);
  assert(!engine.ValidatePreference("risk", "").valid);
  assert(engine.ValidatePreference("risk", "moderate").valid);

  // 2. Deterministic ID / deduplication
  const std::string id1 = engine.MakeStableId("alex-1", "Build wealth over 15 years");
  const std::string id2 = engine.MakeStableId("alex-1", "  build wealth over 15 years ");
  const std::string id3 = engine.MakeStableId("alex-1", "Emergency fund");
  assert(!id1.empty());
  assert(id1 == id2);
  assert(id1 != id3);

  // 3. Ranking connected memories (including Preferences and Evidence)
  aerobrief::DecisionRecord index_rec{
      "dec-1",
      "Invested 50000 INR in Nifty 50 Index Fund",
      "Long-term wealth creation",
      50000.0,
      "INR",
      "2026-06-15",
      "confirmed",
      {"goal-1", "Build wealth over 15 years", "active"},
      {"asset-nifty50", "NIFTY50", "Nifty 50 Index Fund", "index_fund"},
      {{"pref-1", "horizon", "15+ years", "Long-term equity compounding"}},
      {{"ev-1", "Core index allocation", "user_note"}}};

  aerobrief::DecisionRecord gold_rec{
      "dec-2",
      "Bought Gold ETF",
      "Inflation hedge",
      15000.0,
      "INR",
      "2026-07-01",
      "confirmed",
      {"goal-2", "Emergency buffer", "active"},
      {"asset-gold", "GOLDBEES", "Gold ETF", "etf"},
      {},
      {}};

  const auto ranked = engine.RankMemories(
      "Why did I invest in Nifty 50 index fund?", {gold_rec, index_rec});
  assert(ranked.size() == 2);
  assert(ranked[0].record.decision_id == "dec-1");
  assert(ranked[0].relevance_score > ranked[1].relevance_score);
  assert(!ranked[0].matched_terms.empty());

  // 4. Evidence-backed prompt construction
  const auto prompt = engine.BuildContextPrompt("Why Nifty 50?", ranked);
  assert(prompt.find("Build wealth over 15 years") != std::string::npos);
  assert(prompt.find("[confirmed]") != std::string::npos);
  assert(prompt.find("user_note") != std::string::npos);
  assert(prompt.find("15+ years") != std::string::npos);

  // 5. Graceful fallback answer (empty + non-empty)
  const auto empty_fallback = engine.BuildFallbackAnswer("Anything?", {});
  assert(empty_fallback.find("No connected financial memories") != std::string::npos);

  const auto fallback = engine.BuildFallbackAnswer("Why Nifty 50?", ranked);
  assert(fallback.find("Nifty 50 Index Fund") != std::string::npos);
  assert(fallback.find("Build wealth over 15 years") != std::string::npos);

  std::cout << "All C++ retrieval and context tests passed!\n";
  return 0;
}
