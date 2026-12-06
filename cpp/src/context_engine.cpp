#include "aerobrief/context_engine.hpp"

#include <algorithm>
#include <cctype>
#include <cstdint>
#include <iomanip>
#include <sstream>

namespace aerobrief {

namespace {

std::string Trim(const std::string& s) {
  const auto start = s.find_first_not_of(" \t\n\r");
  if (start == std::string::npos) return "";
  const auto end = s.find_last_not_of(" \t\n\r");
  return s.substr(start, end - start + 1);
}

std::string ToLower(std::string value) {
  std::transform(value.begin(), value.end(), value.begin(),
                 [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
  return value;
}

std::vector<std::string> Tokenize(const std::string& text) {
  std::vector<std::string> tokens;
  std::string current;
  for (unsigned char c : text) {
    if (std::isalnum(c)) {
      current.push_back(static_cast<char>(std::tolower(c)));
    } else if (!current.empty()) {
      if (current.size() > 2) {
        tokens.push_back(current);
      }
      current.clear();
    }
  }
  if (current.size() > 2) {
    tokens.push_back(current);
  }
  return tokens;
}

void ScoreField(const std::vector<std::string>& query_tokens,
                const std::string& field_text,
                int weight,
                int& score,
                std::vector<std::string>& matched_terms) {
  const std::string lowered = ToLower(field_text);
  for (const auto& token : query_tokens) {
    if (lowered.find(token) != std::string::npos) {
      score += weight;
      if (std::find(matched_terms.begin(), matched_terms.end(), token) ==
          matched_terms.end()) {
        matched_terms.push_back(token);
      }
    }
  }
}

RankedContext ScoreRecord(const std::vector<std::string>& query_tokens,
                          const DecisionRecord& rec) {
  int score = 0;
  std::vector<std::string> matched;

  ScoreField(query_tokens, rec.description, 10, score, matched);
  ScoreField(query_tokens, rec.reasoning, 10, score, matched);
  ScoreField(query_tokens, rec.goal.title, 12, score, matched);
  ScoreField(query_tokens, rec.asset.symbol + " " + rec.asset.name + " " + rec.asset.asset_type, 12, score, matched);

  for (const auto& pref : rec.preferences) {
    ScoreField(query_tokens, pref.category + " " + pref.value + " " + pref.description, 8, score, matched);
  }
  for (const auto& ev : rec.evidence) {
    ScoreField(query_tokens, ev.content + " " + ev.source, 6, score, matched);
  }

  // Structural richness bonus (connected context is prioritized)
  if (!rec.goal.goal_id.empty()) score += 2;
  if (!rec.asset.asset_id.empty()) score += 2;
  if (!rec.evidence.empty()) score += 2;
  if (rec.confirmation_status == "confirmed") score += 1;

  return RankedContext{rec, score, matched};
}

}  // namespace

ValidationResult ContextEngine::ValidateGoal(const std::string& title,
                                             double target_amount,
                                             const std::string& target_date) const {
  const std::string clean_title = Trim(title);
  if (clean_title.empty()) {
    return {false, "Goal title is required."};
  }
  if (clean_title.size() > 200) {
    return {false, "Goal title must be 200 characters or fewer."};
  }
  if (target_amount <= 0.0) {
    return {false, "Target amount must be greater than zero."};
  }
  if (Trim(target_date).empty()) {
    return {false, "Target date is required."};
  }
  return {true, ""};
}

ValidationResult ContextEngine::ValidateDecision(
    const std::string& description,
    const std::string& reasoning,
    double amount,
    const std::string& decision_date) const {
  if (Trim(description).empty()) {
    return {false, "Decision description is required."};
  }
  if (Trim(reasoning).empty()) {
    return {false, "Decision reasoning is required."};
  }
  if (amount <= 0.0) {
    return {false, "Investment amount must be greater than zero."};
  }
  if (Trim(decision_date).empty()) {
    return {false, "Decision date is required."};
  }
  return {true, ""};
}

ValidationResult ContextEngine::ValidatePreference(
    const std::string& category,
    const std::string& value) const {
  if (Trim(category).empty()) {
    return {false, "Preference category is required."};
  }
  if (Trim(value).empty()) {
    return {false, "Preference value is required."};
  }
  return {true, ""};
}

bool ContextEngine::ValidateGoalInput(const std::string& title,
                                      double target_amount) const {
  return ValidateGoal(title, target_amount, "2040-01-01").valid;
}

bool ContextEngine::ValidateDecisionInput(const std::string& description,
                                          const std::string& reasoning,
                                          double amount) const {
  return ValidateDecision(description, reasoning, amount, "2026-01-01").valid;
}

std::string ContextEngine::MakeStableId(const std::string& user_id,
                                        const std::string& key) const {
  // FNV-1a 64-bit hash for deterministic, duplicate-free IDs
  const std::string combined = ToLower(Trim(user_id) + "::" + Trim(key));
  std::uint64_t hash = 14695981039346656037ULL;
  for (unsigned char c : combined) {
    hash ^= c;
    hash *= 1099511628211ULL;
  }
  std::ostringstream oss;
  oss << "mem-" << std::hex << std::setw(16) << std::setfill('0') << hash;
  return oss.str();
}

std::vector<RankedContext> ContextEngine::RankMemories(
    const std::string& query,
    const std::vector<DecisionRecord>& records) const {
  const auto tokens = Tokenize(query);
  std::vector<RankedContext> ranked;
  ranked.reserve(records.size());

  for (const auto& rec : records) {
    ranked.push_back(ScoreRecord(tokens, rec));
  }

  std::sort(ranked.begin(), ranked.end(),
            [](const RankedContext& a, const RankedContext& b) {
              if (a.relevance_score != b.relevance_score) {
                return a.relevance_score > b.relevance_score;
              }
              return a.record.decision_date > b.record.decision_date;
            });

  return ranked;
}

std::string ContextEngine::BuildContextPrompt(
    const std::string& query,
    const std::vector<RankedContext>& ranked) const {
  std::ostringstream out;
  out << "Question: " << query << "\n\nConnected Financial Memories:\n";

  for (const auto& item : ranked) {
    const auto& r = item.record;
    out << "- [" << r.confirmation_status << "] " << r.description
        << " (" << r.amount << " " << r.currency << ", " << r.decision_date
        << ", score=" << item.relevance_score << ")\n"
        << "  Reasoning: " << r.reasoning << "\n";
    if (!r.goal.title.empty()) {
      out << "  Motivated by Goal: " << r.goal.title << " (" << r.goal.status << ")\n";
    }
    if (!r.asset.symbol.empty()) {
      out << "  Asset: " << r.asset.name << " [" << r.asset.symbol << "]\n";
    }
    for (const auto& pref : r.preferences) {
      out << "  Influenced by Preference (" << pref.category << "): " << pref.value << "\n";
    }
    for (const auto& ev : r.evidence) {
      out << "  Evidence (" << ev.source << "): " << ev.content << "\n";
    }
  }

  return out.str();
}

std::string ContextEngine::BuildFallbackAnswer(
    const std::string& query,
    const std::vector<RankedContext>& ranked) const {
  if (ranked.empty()) {
    return "No connected financial memories were found for: \"" + query + "\".";
  }

  const auto& top = ranked.front().record;
  std::ostringstream out;
  out << "Based on your connected financial memories (" << top.confirmation_status
      << "), you recorded: \"" << top.description << "\" (" << top.amount << " "
      << top.currency << " on " << top.decision_date << ").\n\n"
      << "Reasoning: " << top.reasoning << ".";

  if (!top.goal.title.empty()) {
    out << "\nConnected Goal: " << top.goal.title << " (" << top.goal.status << ").";
  }
  if (!top.asset.name.empty()) {
    out << "\nAsset: " << top.asset.name << " [" << top.asset.symbol << "].";
  }
  if (!top.preferences.empty()) {
    out << "\nPreference: " << top.preferences.front().category << " = "
        << top.preferences.front().value << ".";
  }
  if (!top.evidence.empty()) {
    out << "\nSupporting Evidence (" << top.evidence.front().source
        << "): " << top.evidence.front().content;
  }

  if (ranked.size() > 1 && ranked[1].relevance_score > 6) {
    out << "\n\nRelated memory: \"" << ranked[1].record.description << "\" ("
        << ranked[1].record.decision_date << ").";
  }

  return out.str();
}

}  // namespace aerobrief
