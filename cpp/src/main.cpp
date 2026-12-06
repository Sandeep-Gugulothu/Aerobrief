#include "aerobrief/context_engine.hpp"
#include <iostream>

int main(int argc, char* argv[]) {
  aerobrief::ContextEngine engine;
  const std::string query =
      (argc > 1) ? argv[1] : "Why did I invest in index fund?";

  aerobrief::DecisionRecord sample{
      "dec-1",
      "Invested 50000 INR in Nifty 50 Index Fund",
      "Long-term wealth creation and diversified market exposure",
      50000.0,
      "INR",
      "2026-06-15",
      "confirmed",
      {"goal-1", "Build wealth over 15 years", "active"},
      {"asset-nifty50", "NIFTY50", "Nifty 50 Index Fund", "index_fund"},
      {{"ev-1", "Monthly SIP surplus allocated to core index.", "user_note"}}};

  const auto ranked = engine.RankMemories(query, {sample});
  std::cout << engine.BuildContextPrompt(query, ranked);
  return 0;
}
