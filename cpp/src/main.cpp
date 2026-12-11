#include "aerobrief/context_engine.hpp"

#include <cstdlib>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

namespace {

std::string EscapeJson(const std::string& input) {
  std::ostringstream oss;
  for (unsigned char c : input) {
    switch (c) {
      case '\"':
        oss << "\\\"";
        break;
      case '\\':
        oss << "\\\\";
        break;
      case '\b':
        oss << "\\b";
        break;
      case '\f':
        oss << "\\f";
        break;
      case '\n':
        oss << "\\n";
        break;
      case '\r':
        oss << "\\r";
        break;
      case '\t':
        oss << "\\t";
        break;
      default:
        if (c < 0x20) {
          oss << "\\u00" << std::hex << (c >> 4) << (c & 0x0f);
        } else {
          oss << c;
        }
        break;
    }
  }
  return oss.str();
}

std::string StripCr(std::string line) {
  if (!line.empty() && line.back() == '\r') {
    line.pop_back();
  }
  return line;
}

bool StartsWith(const std::string& s, const std::string& prefix) {
  return s.size() >= prefix.size() && s.compare(0, prefix.size(), prefix) == 0;
}

std::vector<std::string> SplitPipe(const std::string& s, size_t max_parts) {
  std::vector<std::string> parts;
  size_t start = 0;
  while (parts.size() + 1 < max_parts) {
    size_t pos = s.find('|', start);
    if (pos == std::string::npos) break;
    parts.push_back(s.substr(start, pos - start));
    start = pos + 1;
  }
  parts.push_back(s.substr(start));
  return parts;
}

int RunValidateGoal(const aerobrief::ContextEngine& engine) {
  std::string user_id, title, date, line;
  double amount = 0.0;

  while (std::getline(std::cin, line)) {
    line = StripCr(line);
    if (StartsWith(line, "USER_ID:")) user_id = line.substr(8);
    else if (StartsWith(line, "TITLE:")) title = line.substr(6);
    else if (StartsWith(line, "AMOUNT:")) amount = std::atof(line.substr(7).c_str());
    else if (StartsWith(line, "DATE:")) date = line.substr(5);
  }

  const auto res = engine.ValidateGoal(title, amount, date);
  const std::string id = res.valid ? engine.MakeStableId(user_id, "goal:" + title) : "";

  std::cout << "{\"valid\":" << (res.valid ? "true" : "false")
            << ",\"error\":\"" << EscapeJson(res.error) << "\""
            << ",\"id\":\"" << EscapeJson(id) << "\"}\n";
  return 0;
}

int RunValidateDecision(const aerobrief::ContextEngine& engine) {
  std::string user_id, desc, reason, date, line;
  double amount = 0.0;

  while (std::getline(std::cin, line)) {
    line = StripCr(line);
    if (StartsWith(line, "USER_ID:")) user_id = line.substr(8);
    else if (StartsWith(line, "DESC:")) desc = line.substr(5);
    else if (StartsWith(line, "REASON:")) reason = line.substr(7);
    else if (StartsWith(line, "AMOUNT:")) amount = std::atof(line.substr(7).c_str());
    else if (StartsWith(line, "DATE:")) date = line.substr(5);
  }

  const auto res = engine.ValidateDecision(desc, reason, amount, date);
  const std::string id = res.valid ? engine.MakeStableId(user_id, "dec:" + desc + ":" + date) : "";

  std::cout << "{\"valid\":" << (res.valid ? "true" : "false")
            << ",\"error\":\"" << EscapeJson(res.error) << "\""
            << ",\"id\":\"" << EscapeJson(id) << "\"}\n";
  return 0;
}

int RunValidatePreference(const aerobrief::ContextEngine& engine) {
  std::string user_id, category, value, line;

  while (std::getline(std::cin, line)) {
    line = StripCr(line);
    if (StartsWith(line, "USER_ID:")) user_id = line.substr(8);
    else if (StartsWith(line, "CATEGORY:")) category = line.substr(9);
    else if (StartsWith(line, "VALUE:")) value = line.substr(6);
  }

  const auto res = engine.ValidatePreference(category, value);
  const std::string id = res.valid ? engine.MakeStableId(user_id, "pref:" + category) : "";

  std::cout << "{\"valid\":" << (res.valid ? "true" : "false")
            << ",\"error\":\"" << EscapeJson(res.error) << "\""
            << ",\"id\":\"" << EscapeJson(id) << "\"}\n";
  return 0;
}

int RunRank(const aerobrief::ContextEngine& engine) {
  std::string query;
  std::vector<aerobrief::DecisionRecord> records;
  aerobrief::DecisionRecord current;
  bool in_record = false;
  std::string line;

  while (std::getline(std::cin, line)) {
    line = StripCr(line);
    if (StartsWith(line, "QUERY:")) {
      query = line.substr(6);
    } else if (line == "---RECORD---") {
      if (in_record && !current.decision_id.empty()) {
        records.push_back(current);
      }
      current = aerobrief::DecisionRecord{};
      in_record = true;
    } else if (in_record) {
      if (StartsWith(line, "ID:")) current.decision_id = line.substr(3);
      else if (StartsWith(line, "DESC:")) current.description = line.substr(5);
      else if (StartsWith(line, "REASON:")) current.reasoning = line.substr(7);
      else if (StartsWith(line, "AMOUNT:")) current.amount = std::atof(line.substr(7).c_str());
      else if (StartsWith(line, "CURRENCY:")) current.currency = line.substr(9);
      else if (StartsWith(line, "DATE:")) current.decision_date = line.substr(5);
      else if (StartsWith(line, "STATUS:")) current.confirmation_status = line.substr(7);
      else if (StartsWith(line, "GOAL_ID:")) current.goal.goal_id = line.substr(8);
      else if (StartsWith(line, "GOAL_TITLE:")) current.goal.title = line.substr(11);
      else if (StartsWith(line, "GOAL_STATUS:")) current.goal.status = line.substr(12);
      else if (StartsWith(line, "ASSET_ID:")) current.asset.asset_id = line.substr(9);
      else if (StartsWith(line, "ASSET_SYMBOL:")) current.asset.symbol = line.substr(13);
      else if (StartsWith(line, "ASSET_NAME:")) current.asset.name = line.substr(11);
      else if (StartsWith(line, "ASSET_TYPE:")) current.asset.asset_type = line.substr(11);
      else if (StartsWith(line, "PREF:")) {
        auto parts = SplitPipe(line.substr(5), 3);
        if (parts.size() >= 2) {
          current.preferences.push_back(
              aerobrief::Preference{"", parts[0], parts[1], parts.size() > 2 ? parts[2] : ""});
        }
      } else if (StartsWith(line, "EVIDENCE:")) {
        auto parts = SplitPipe(line.substr(9), 3);
        if (parts.size() == 3) {
          current.evidence.push_back(aerobrief::Evidence{parts[0], parts[2], parts[1]});
        }
      }
    }
  }
  if (in_record && !current.decision_id.empty()) {
    records.push_back(current);
  }

  const auto ranked = engine.RankMemories(query, records);
  const auto prompt = engine.BuildContextPrompt(query, ranked);
  const auto fallback = engine.BuildFallbackAnswer(query, ranked);

  std::cout << "{\"ranked\":[";
  for (size_t i = 0; i < ranked.size(); ++i) {
    if (i > 0) std::cout << ",";
    std::cout << "{\"decision_id\":\"" << EscapeJson(ranked[i].record.decision_id)
              << "\",\"score\":" << ranked[i].relevance_score
              << ",\"matched_terms\":[";
    for (size_t j = 0; j < ranked[i].matched_terms.size(); ++j) {
      if (j > 0) std::cout << ",";
      std::cout << "\"" << EscapeJson(ranked[i].matched_terms[j]) << "\"";
    }
    std::cout << "]}";
  }
  std::cout << "],\"prompt\":\"" << EscapeJson(prompt) << "\""
            << ",\"fallback\":\"" << EscapeJson(fallback) << "\"}\n";
  return 0;
}

int RunClassifyQuery(const aerobrief::ContextEngine& engine) {
  std::string query;
  std::string line;
  while (std::getline(std::cin, line)) {
    line = StripCr(line);
    if (StartsWith(line, "QUERY:")) query = line.substr(6);
  }
  const auto intent = engine.ClassifyRetrievalIntent(query);
  std::cout << "{\"intent\":\"" << EscapeJson(intent) << "\"}\n";
  return 0;
}

}  // namespace

int main(int argc, char* argv[]) {
  aerobrief::ContextEngine engine;

  if (argc >= 2) {
    const std::string mode = argv[1];
    if (mode == "--validate-goal") return RunValidateGoal(engine);
    if (mode == "--validate-decision") return RunValidateDecision(engine);
    if (mode == "--validate-preference") return RunValidatePreference(engine);
    if (mode == "--rank") return RunRank(engine);
    if (mode == "--classify-query") return RunClassifyQuery(engine);
  }

  // Default human-readable demo when invoked directly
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
      {{"pref-1", "horizon", "15+ years", "Long-term compounding"}},
      {{"ev-1", "Monthly SIP surplus allocated to core index.", "user_note"}}};

  const auto ranked = engine.RankMemories(query, {sample});
  std::cout << engine.BuildContextPrompt(query, ranked);
  return 0;
}
