import fs from "node:fs";
import path from "node:path";
import { Database } from "@relate/relate";

const storePath = path.resolve(
  process.cwd(),
  process.env.RELATE_STORE_PATH || "./relate-store/aerobrief.rl"
);

fs.mkdirSync(path.dirname(storePath), { recursive: true });
if (fs.existsSync(storePath)) {
  fs.rmSync(storePath);
}

const db = Database.open(storePath);
const conn = db.connect();
const now = new Date().toISOString();

// 1. User
conn.query(
  `MERGE (u:User {user_id: $userId})
   SET u.name = $name, u.created_at = $now`,
  { userId: "alex-1", name: "Alex", now }
);

// 2. Goals
const goals = [
  {
    goal_id: "goal-wealth-15y",
    title: "Build wealth over 15 years",
    description: "Long-term compounding through low-cost diversified equity funds",
    target_amount: 5000000,
    target_date: "2041-01-01",
    status: "active",
  },
  {
    goal_id: "goal-mortgage",
    title: "Home Down Payment",
    description: "Capital preservation for 2028 home purchase deposit",
    target_amount: 1500000,
    target_date: "2028-06-01",
    status: "active",
  },
  {
    goal_id: "goal-emergency",
    title: "6-Month Emergency Buffer",
    description: "Liquid reserve covering 6 months of living expenses",
    target_amount: 600000,
    target_date: "2026-12-31",
    status: "completed",
  },
];

for (const g of goals) {
  conn.query(
    `MATCH (u:User {user_id: 'alex-1'})
     MERGE (goal:Goal {goal_id: $goal_id})
     SET goal.user_id = 'alex-1',
         goal.title = $title,
         goal.description = $description,
         goal.target_amount = $target_amount,
         goal.target_date = $target_date,
         goal.status = $status,
         goal.created_at = $now,
         goal.updated_at = $now
     MERGE (u)-[:HAS_GOAL]->(goal)`,
    { ...g, now }
  );
}

// 3. Preferences
const preferences = [
  {
    preference_id: "pref-horizon",
    category: "horizon",
    value: "15+ years",
    description: "Prefer low-cost broad index funds for long-term wealth goals",
  },
  {
    preference_id: "pref-risk",
    category: "risk_tolerance",
    value: "moderate-growth",
    description: "Avoid single-stock concentration above 15%; keep near-term goals liquid",
  },
];

for (const p of preferences) {
  conn.query(
    `MATCH (u:User {user_id: 'alex-1'})
     MERGE (pref:Preference {preference_id: $preference_id})
     SET pref.user_id = 'alex-1',
         pref.category = $category,
         pref.value = $value,
         pref.description = $description,
         pref.created_at = $now,
         pref.updated_at = $now
     MERGE (u)-[:HAS_PREFERENCE]->(pref)`,
    { ...p, now }
  );
}

// 4. Assets
const assets = [
  {
    asset_id: "asset-nifty50",
    symbol: "NIFTY50",
    name: "Nifty 50 Index Fund",
    asset_type: "index_fund",
    description: "Core large-cap Indian equity index fund",
  },
  {
    asset_id: "asset-ppfas",
    symbol: "PPFAS",
    name: "Parag Parikh Flexi Cap Fund",
    asset_type: "mutual_fund",
    description: "Diversified flexi-cap equity fund with global exposure",
  },
  {
    asset_id: "asset-goldbees",
    symbol: "GOLDBEES",
    name: "Nippon Gold ETF",
    asset_type: "etf",
    description: "Gold-backed exchange traded fund for volatility hedge",
  },
  {
    asset_id: "asset-liquid",
    symbol: "LIQUIDBEES",
    name: "Liquid Debt ETF",
    asset_type: "debt_etf",
    description: "Low-volatility short-term money market instrument",
  },
];

for (const a of assets) {
  conn.query(
    `MERGE (asset:Asset {asset_id: $asset_id})
     SET asset.symbol = $symbol,
         asset.name = $name,
         asset.asset_type = $asset_type,
         asset.description = $description`,
    a
  );
}

// 5. Decisions + Evidence + Relationships
const decisions = [
  {
    decision_id: "dec-nifty-50k",
    description: "Invested ₹50,000 in Nifty 50 Index Fund",
    reasoning: "Long-term wealth creation and low-cost diversified market exposure",
    amount: 50000,
    currency: "INR",
    decision_date: "2026-06-15",
    source: "user_input",
    confirmation_status: "confirmed",
    goal_id: "goal-wealth-15y",
    asset_id: "asset-nifty50",
    pref_id: "pref-horizon",
    evidence_id: "ev-sip-note",
    evidence_type: "note",
    evidence_source: "user_note",
    evidence_content: "Allocated Q2 bonus surplus into core index fund for 15-year compounding.",
  },
  {
    decision_id: "dec-ppfas-30k",
    description: "Allocated ₹30,000 to Parag Parikh Flexi Cap Fund",
    reasoning: "Add global tech and quality value diversification alongside Nifty 50",
    amount: 30000,
    currency: "INR",
    decision_date: "2026-08-10",
    source: "user_input",
    confirmation_status: "confirmed",
    goal_id: "goal-wealth-15y",
    asset_id: "asset-ppfas",
    pref_id: "pref-risk",
    evidence_id: "ev-flexi-note",
    evidence_type: "conversation",
    evidence_source: "advisor_session",
    evidence_content: "Reviewed portfolio concentration and decided to diversify beyond pure large-cap.",
  },
  {
    decision_id: "dec-gold-25k",
    description: "Bought ₹25,000 in Nippon Gold ETF during market volatility",
    reasoning: "Temporary inflation and equity drawdown hedge for medium-term capital",
    amount: 25000,
    currency: "INR",
    decision_date: "2026-09-05",
    source: "user_input",
    confirmation_status: "confirmed",
    goal_id: "goal-mortgage",
    asset_id: "asset-goldbees",
    pref_id: "pref-risk",
    evidence_id: "ev-gold-note",
    evidence_type: "note",
    evidence_source: "market_journal",
    evidence_content: "Added gold allocation after 8% equity pullback in September.",
  },
  {
    decision_id: "dec-liquid-rebalance",
    description: "Shifted ₹40,000 into Liquid Debt ETF for 2028 Home Down Payment",
    reasoning: "Protect near-term mortgage deposit from gold & equity price swings",
    amount: 40000,
    currency: "INR",
    decision_date: "2026-11-12",
    source: "user_input",
    confirmation_status: "confirmed",
    goal_id: "goal-mortgage",
    asset_id: "asset-liquid",
    pref_id: "pref-risk",
    supersedes: "dec-gold-25k",
    evidence_id: "ev-rebalance-note",
    evidence_type: "note",
    evidence_source: "user_note",
    evidence_content: "Locked in down-payment certainty since home purchase is under 2 years away.",
  },
];

for (const d of decisions) {
  conn.query(
    `MATCH (u:User {user_id: 'alex-1'})
     MATCH (g:Goal {goal_id: $goal_id})
     MATCH (a:Asset {asset_id: $asset_id})
     MATCH (p:Preference {preference_id: $pref_id})
     MERGE (dec:Decision {decision_id: $decision_id})
     SET dec.user_id = 'alex-1',
         dec.description = $description,
         dec.reasoning = $reasoning,
         dec.amount = $amount,
         dec.currency = $currency,
         dec.decision_date = $decision_date,
         dec.source = $source,
         dec.confirmation_status = $confirmation_status,
         dec.created_at = $now,
         dec.updated_at = $now
     MERGE (ev:Evidence {evidence_id: $evidence_id})
     SET ev.user_id = 'alex-1',
         ev.evidence_type = $evidence_type,
         ev.content = $evidence_content,
         ev.source = $evidence_source,
         ev.created_at = $now
     MERGE (u)-[:MADE_DECISION]->(dec)
     MERGE (u)-[:HAS_EVIDENCE]->(ev)
     MERGE (dec)-[:MOTIVATED_BY]->(g)
     MERGE (dec)-[:INVESTED_IN]->(a)
     MERGE (dec)-[:INFLUENCED_BY]->(p)
     MERGE (dec)-[:SUPPORTED_BY]->(ev)`,
    { ...d, now }
  );

  if (d.supersedes) {
    conn.query(
      `MATCH (newer:Decision {decision_id: $decision_id}), (older:Decision {decision_id: $supersedes})
       MERGE (newer)-[:SUPERSEDES]->(older)`,
      { decision_id: d.decision_id, supersedes: d.supersedes }
    );
  }
}

// 6. Portfolio Snapshots (with per-asset value & allocation_pct on OBSERVED_IN)
const snapshots = [
  {
    snapshot_id: "snap-2026-q2",
    snapshot_date: "2026-06-30",
    total_value: 550000,
    currency: "INR",
    source: "synthetic_portfolio",
    assets: [
      { asset_id: "asset-nifty50", value: 350000, allocation_pct: 63.6 },
      { asset_id: "asset-liquid", value: 200000, allocation_pct: 36.4 },
    ],
  },
  {
    snapshot_id: "snap-2026-q4",
    snapshot_date: "2026-11-30",
    total_value: 745000,
    currency: "INR",
    source: "synthetic_portfolio",
    assets: [
      { asset_id: "asset-nifty50", value: 420000, allocation_pct: 56.4 },
      { asset_id: "asset-ppfas", value: 120000, allocation_pct: 16.1 },
      { asset_id: "asset-goldbees", value: 25000, allocation_pct: 3.4 },
      { asset_id: "asset-liquid", value: 180000, allocation_pct: 24.1 },
    ],
  },
];

for (const s of snapshots) {
  conn.query(
    `MATCH (u:User {user_id: 'alex-1'})
     MERGE (snap:PortfolioSnapshot {snapshot_id: $snapshot_id})
     SET snap.user_id = 'alex-1',
         snap.snapshot_date = $snapshot_date,
         snap.total_value = $total_value,
         snap.currency = $currency,
         snap.source = $source,
         snap.created_at = $now
     MERGE (u)-[:HAS_SNAPSHOT]->(snap)`,
    { ...s, now }
  );

  for (const obs of s.assets) {
    conn.query(
      `MATCH (a:Asset {asset_id: $assetId}), (snap:PortfolioSnapshot {snapshot_id: $snapshot_id})
       MERGE (a)-[r:OBSERVED_IN]->(snap)
       SET r.value = $value, r.allocation_pct = $allocation_pct`,
      {
        assetId: obs.asset_id,
        snapshot_id: s.snapshot_id,
        value: obs.value,
        allocation_pct: obs.allocation_pct,
      }
    );
  }
}

db.checkpoint();
const summary = conn.query("MATCH (n) RETURN labels(n)[0] AS label, count(*) AS total");
console.log("Seeded persistent Relate store:", storePath);
console.log(summary.rows);
