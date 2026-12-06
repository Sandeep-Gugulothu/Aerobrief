#include "aerobrief/context_engine.hpp"
#include <cassert>
#include <iostream>

int main() {
  aerobrief::ContextEngine engine;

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
      {}};

  const auto ranked = engine.RankMemories(
      "Why did I invest in Nifty 50 index fund?", {gold_rec, index_rec});

  assert(ranked.size() == 2);
  assert(ranked[0].record.decision_id == "dec-1");
  assert(ranked[0].relevance_score > ranked[1].relevance_score);

  const auto prompt = engine.BuildContextPrompt("Why Nifty 50?", ranked);
  assert(prompt.find("Build wealth over 15 years") != std::string::npos);

  std::cout << "All C++ AeroBriefEngineTests passed!\n";
  return 0;
}
