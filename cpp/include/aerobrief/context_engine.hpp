#pragma once

#include "aerobrief/models.hpp"
#include <string>
#include <vector>

namespace aerobrief {

class ContextEngine {
 public:
  // Selects one of the fixed, Relate-backed retrieval plans for a question.
  // The C++ engine chooses the data shape; it never generates Cypher.
  std::string ClassifyRetrievalIntent(const std::string& query) const;

  ValidationResult ValidateGoal(const std::string& title,
                                double target_amount,
                                const std::string& target_date) const;

  ValidationResult ValidateDecision(const std::string& description,
                                    const std::string& reasoning,
                                    double amount,
                                    const std::string& decision_date) const;

  ValidationResult ValidatePreference(const std::string& category,
                                      const std::string& value) const;

  // Legacy boolean helpers kept for concise checks
  bool ValidateGoalInput(const std::string& title, double target_amount) const;
  bool ValidateDecisionInput(const std::string& description,
                             const std::string& reasoning,
                             double amount) const;

  std::string MakeStableId(const std::string& user_id,
                           const std::string& key) const;

  // Scores and ranks connected financial memories against a user query.
  std::vector<RankedContext> RankMemories(
      const std::string& query,
      const std::vector<DecisionRecord>& records) const;

  // Formats ranked memories into an evidence-backed prompt context block.
  std::string BuildContextPrompt(
      const std::string& query,
      const std::vector<RankedContext>& ranked) const;

  // Generates a deterministic, evidence-backed answer when no LLM key is set.
  std::string BuildFallbackAnswer(
      const std::string& query,
      const std::vector<RankedContext>& ranked) const;
};

}  // namespace aerobrief
