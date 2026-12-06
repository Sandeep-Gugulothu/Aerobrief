#pragma once

#include "aerobrief/models.hpp"
#include <string>
#include <vector>

namespace aerobrief {

class ContextEngine {
 public:
  // Scores and ranks connected financial memories against a user query.
  std::vector<RankedContext> RankMemories(
      const std::string& query,
      const std::vector<DecisionRecord>& records) const;

  // Formats ranked memories into an evidence-backed prompt context block.
  std::string BuildContextPrompt(
      const std::string& query,
      const std::vector<RankedContext>& ranked) const;
};

}  // namespace aerobrief
