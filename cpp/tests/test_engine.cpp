#include "aerobrief/context_engine.hpp"
#include <cassert>
#include <iostream>

int main() {
  aerobrief::ContextEngine engine;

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

  std::cout << "All C++ TDD tests passed!\n";
  return 0;
}
