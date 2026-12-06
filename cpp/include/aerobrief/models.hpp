#pragma once

#include <string>
#include <vector>

namespace aerobrief {

struct Goal {
  std::string goal_id;
  std::string title;
  std::string status;
};

struct Asset {
  std::string asset_id;
  std::string symbol;
  std::string name;
  std::string asset_type;
};

struct Preference {
  std::string preference_id;
  std::string category;
  std::string value;
  std::string description;
};

struct Evidence {
  std::string evidence_id;
  std::string content;
  std::string source;
};

struct DecisionRecord {
  std::string decision_id;
  std::string description;
  std::string reasoning;
  double amount = 0.0;
  std::string currency = "INR";
  std::string decision_date;
  std::string confirmation_status = "confirmed";
  Goal goal;
  Asset asset;
  std::vector<Preference> preferences;
  std::vector<Evidence> evidence;
};

struct RankedContext {
  DecisionRecord record;
  int relevance_score = 0;
  std::vector<std::string> matched_terms;
};

struct ValidationResult {
  bool valid = false;
  std::string error;
};

}  // namespace aerobrief
