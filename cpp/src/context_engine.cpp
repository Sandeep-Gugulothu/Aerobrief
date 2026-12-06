#include "aerobrief/context_engine.hpp"

#include <algorithm>
#include <cctype>
#include <sstream>

namespace aerobrief {

namespace {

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

int ScoreRecord(const std::vector<std::string>& query_tokens,
                const DecisionRecord& rec) {
  const std::string haystack = ToLower(
      rec.description + " " + rec.reasoning + " " + rec.goal.title + " " +
      rec.asset.symbol + " " + rec.asset.name);

  int score = 0;
  for (const auto& token : query_tokens) {
    if (haystack.find(token) != std::string::npos) {
      score += 10;
    }
  }
  if (!rec.goal.goal_id.empty()) score += 2;
  if (!rec.evidence.empty()) score += 2;
  return score;
}

}  // namespace

std::vector<RankedContext> ContextEngine::RankMemories(
    const std::string& query,
    const std::vector<DecisionRecord>& records) const {
  const auto tokens = Tokenize(query);
  std::vector<RankedContext> ranked;
  ranked.reserve(records.size());

  for (const auto& rec : records) {
    ranked.push_back(RankedContext{rec, ScoreRecord(tokens, rec)});
  }

  std::sort(ranked.begin(), ranked.end(),
            [](const RankedContext& a, const RankedContext& b) {
              return a.relevance_score > b.relevance_score;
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
        << " (" << r.amount << " " << r.currency << ", " << r.decision_date << ")\n"
        << "  Reasoning: " << r.reasoning << "\n";
    if (!r.goal.title.empty()) {
      out << "  Motivated by Goal: " << r.goal.title << " (" << r.goal.status << ")\n";
    }
    if (!r.asset.symbol.empty()) {
      out << "  Asset: " << r.asset.name << " [" << r.asset.symbol << "]\n";
    }
    for (const auto& ev : r.evidence) {
      out << "  Evidence (" << ev.source << "): " << ev.content << "\n";
    }
  }

  return out.str();
}

}  // namespace aerobrief
