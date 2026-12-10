import { Database } from "@relate/relate";

const STORE_PATH = "./relate-store/aerobrief-sandeep.rl";
const USER_ID = "sandeep-1";
const USER_NAME = "Sandeep";
const CURRENCY = "INR";

const db = Database.open(STORE_PATH);
const conn = db.connect();
const minor = (rupees) => Math.round(rupees * 100);
const id = (prefix, date, suffix = "") => `${prefix}-${date}${suffix ? `-${suffix}` : ""}`;

// This script intentionally rebuilds only the dedicated hackathon demo store.
conn.query("MATCH (n) DETACH DELETE n");

const goals = [
  { id: "goal-home", title: "Home down payment", description: "Build a dedicated reserve for a future home purchase.", target: 3000000, date: "2030-12-31", status: "active", created: "2026-01-05" },
  { id: "goal-wealth", title: "Build long-term wealth", description: "Grow wealth over a 15-year horizon with diversified investments.", target: 15000000, date: "2041-12-31", status: "active", created: "2026-01-06" },
  { id: "goal-emergency", title: "Emergency buffer", description: "Keep a stable reserve for unexpected expenses.", target: 500000, date: "2027-12-31", status: "active", created: "2026-01-06" },
  { id: "goal-rental", title: "Rental income and family security", description: "Preserve dependable rental income and the property that supports it.", target: null, date: null, status: "active", created: "2022-08-15" },
];

const preferences = [
  { id: "pref-home-cautious", category: "risk_tolerance", value: "Cautious · protect the reserve", description: "For the nearer home goal, prioritize stability and access to the money over extra return.", from: "2026-01-05", to: null, goalId: "goal-home" },
  { id: "pref-wealth-balanced", category: "risk_tolerance", value: "Balanced · steady long-term growth", description: "Accept normal market movement for diversified long-term growth.", from: "2026-01-06", to: null, goalId: "goal-wealth" },
  { id: "pref-wealth-crypto", category: "risk_tolerance", value: "Comfortable with risk · small speculative sleeve", description: "Only for a small crypto position within the long-term wealth goal; not for the home reserve.", from: "2026-10-08", to: null, goalId: "goal-wealth" },
  { id: "pref-rental-income", category: "risk_tolerance", value: "Income first · preserve capital", description: "Keep the property for dependable rental income and family security.", from: "2022-08-15", to: null, goalId: "goal-rental" },
];

const assets = [
  { id: "asset-rental-property", symbol: "RENTAL-SHARE", name: "Rental property share", type: "physical_real_estate", description: "Existing residential property share; provides recurring rental income.", initialUnits: 1, initialPrice: 2200000, cost: 2200000, acquired: "2022-08-15", from: "2025-12-10", goal: "goal-rental" },
  { id: "asset-land-plot", symbol: "LAND-PLOT", name: "Residential land plot", type: "land", description: "Existing land holding; retained as a possible future home funding source.", initialUnits: 1, initialPrice: 1200000, cost: 1200000, from: "2025-12-10", goal: "goal-home" },
  { id: "asset-bank-reserve", symbol: "BANK-RESERVE", name: "Bank savings reserve", type: "other", description: "Cash savings added during the year from monthly surplus and rental income.", initialUnits: 0, initialPrice: 1, cost: 1, from: "2026-01-01", goal: "goal-emergency" },
  { id: "asset-liquid-debt", symbol: "LIQUID-DEBT", name: "Liquid debt fund", type: "debt_etf", description: "Low-volatility reserve held toward the home down payment.", initialUnits: 0, initialPrice: 100, cost: 100, from: "2026-01-15", goal: "goal-home" },
  { id: "asset-nifty50", symbol: "NIFTY50-ETF", name: "Nifty 50 index ETF", type: "equity_etf", description: "Broad-market equity exposure for the long-term wealth goal.", initialUnits: 0, initialPrice: 230, cost: 230, from: "2026-02-10", goal: "goal-wealth" },
  { id: "asset-gold-etf", symbol: "GOLDBEES", name: "Gold ETF", type: "gold_etf", description: "Small diversified hedge position.", initialUnits: 0, initialPrice: 65, cost: 65, from: "2026-03-12", goal: "goal-emergency" },
  { id: "asset-midcap", symbol: "MIDCAP150-ETF", name: "Nifty Midcap 150 ETF", type: "equity_etf", description: "Smaller satellite allocation for long-term growth.", initialUnits: 0, initialPrice: 145, cost: 145, from: "2026-05-10", goal: "goal-wealth" },
  { id: "asset-reit-etf", symbol: "REIT-ETF", name: "Listed REIT ETF", type: "reit", description: "Listed real-estate exposure alongside the existing rental property.", initialUnits: 0, initialPrice: 130, cost: 130, from: "2026-09-15", goal: "goal-rental" },
  { id: "asset-bitcoin", symbol: "BTC-INR", name: "Bitcoin", type: "crypto", description: "Small, high-volatility position kept separate from the home reserve.", initialUnits: 0, initialPrice: 7500000, cost: 7500000, from: "2026-10-10", goal: "goal-wealth" },
  { id: "asset-physical-gold", symbol: "GOLD-GRAM", name: "Physical gold", type: "physical_gold", description: "Small physical holding added for diversification.", initialUnits: 0, initialPrice: 7500, cost: 7500, from: "2026-12-05", goal: "goal-emergency" },
];

const preferencesById = new Map(preferences.map((item) => [item.id, item]));
const assetsById = new Map(assets.map((item) => [item.id, item]));
const positions = new Map(assets.map((asset) => [asset.id, { quantity: asset.initialUnits, averageCost: asset.cost }]));
const cashId = "asset-bank-reserve";
let cashRupees = 0;

conn.query(
  `CREATE (:User {user_id: $userId, name: $name, created_at: '2025-12-10T00:00:00+05:30', story_scenario_version: 'sandeep-connected-portfolio-v1'})`,
  { userId: USER_ID, name: USER_NAME },
);

for (const goal of goals) {
  conn.query(
    `MATCH (u:User {user_id: $userId})
     CREATE (g:Goal {goal_id: $goalId, user_id: $userId, title: $title, description: $description,
                     target_amount: $targetAmount, target_date: $targetDate, status: $status,
                     created_at: $createdAt, updated_at: $createdAt})
     CREATE (u)-[:HAS_GOAL]->(g)`,
    { userId: USER_ID, goalId: goal.id, title: goal.title, description: goal.description, targetAmount: goal.target, targetDate: goal.date, status: goal.status, createdAt: `${goal.created}T12:00:00+05:30` },
  );
}

for (const pref of preferences) {
  conn.query(
    `MATCH (u:User {user_id: $userId})
     CREATE (p:Preference {preference_id: $preferenceId, user_id: $userId, category: $category,
                           value: $value, description: $description, valid_from: $validFrom,
                           valid_to: $validTo, created_at: $createdAt, updated_at: $createdAt})
     CREATE (u)-[:HAS_PREFERENCE]->(p)
     WITH p
     MATCH (g:Goal {goal_id: $goalId, user_id: $userId})
     CREATE (p)-[:APPLIES_TO]->(g)`,
    { userId: USER_ID, preferenceId: pref.id, category: pref.category, value: pref.value, description: pref.description, validFrom: pref.from, validTo: pref.to, createdAt: `${pref.from}T12:00:00+05:30`, goalId: pref.goalId },
  );
}

for (const asset of assets) {
  conn.query(
    `MATCH (u:User {user_id: $userId})
     CREATE (a:Asset {asset_id: $assetId, user_id: $userId, symbol: $symbol, name: $name,
                      asset_type: $assetType, description: $description, created_at: $createdAt})
     CREATE (u)-[t:TRACKS]->(a)
     SET t.tags = $tags, t.allocation_purpose = 'goal'
     WITH a
     MATCH (g:Goal {goal_id: $goalId, user_id: $userId})
     CREATE (a)-[:SUPPORTS_GOAL]->(g)`,
    { userId: USER_ID, assetId: asset.id, symbol: asset.symbol, name: asset.name, assetType: asset.type, description: asset.description, createdAt: `${asset.acquired ?? asset.from}T12:00:00+05:30`, tags: asset.goal === "goal-home" ? "home,existing" : asset.type === "physical_real_estate" ? "rental,income,existing" : "mock,tracked", goalId: asset.goal },
  );
}

function createEvent(event) {
  const eventId = event.id;
  conn.query(
    `MATCH (u:User {user_id: $userId})
     CREATE (e:PortfolioEvent {event_id: $eventId, user_id: $userId, event_date: $eventDate,
                              event_type: $eventType, title: $title, description: $description,
                              source: 'mock_scenario', amount_minor: $amountMinor,
                              created_at: $createdAt})
     CREATE (u)-[:EXPERIENCED]->(e)`,
    { userId: USER_ID, eventId, eventDate: event.date, eventType: event.type, title: event.title, description: event.description, amountMinor: event.amount == null ? null : minor(event.amount), createdAt: `${event.date}T12:00:00+05:30` },
  );
  if (event.goalId) conn.query(`MATCH (e:PortfolioEvent {event_id: $eventId}) MATCH (g:Goal {goal_id: $goalId}) CREATE (e)-[:AFFECTS {impact: $impact}]->(g)`, { eventId, goalId: event.goalId, impact: event.impact ?? "supports" });
  if (event.assetId) conn.query(`MATCH (e:PortfolioEvent {event_id: $eventId}) MATCH (a:Asset {asset_id: $assetId}) CREATE (e)-[:ABOUT_ASSET]->(a)`, { eventId, assetId: event.assetId });
  if (event.otherAssetId) conn.query(`MATCH (e:PortfolioEvent {event_id: $eventId}) MATCH (a:Asset {asset_id: $assetId}) CREATE (e)-[:GENERATED_INCOME_FOR]->(a)`, { eventId, assetId: event.otherAssetId });
}

createEvent({ id: "event-starting-point", date: "2025-12-10", type: "starting_point", title: "Starting point: two properties already owned", description: "Sandeep starts tracking the portfolio with an existing rental property share and residential land. The property was acquired earlier for dependable rental income and family security.", assetId: "asset-rental-property", goalId: "goal-rental" });
createEvent({ id: "event-land-start", date: "2025-12-10", type: "starting_point", title: "Existing land added to the starting picture", description: "Residential land already owned before this tracking period; kept as a possible source of funds for a future home.", assetId: "asset-land-plot", goalId: "goal-home", impact: "possible_funding_source" });
createEvent({ id: "event-rental-acquired-2022", date: "2022-08-15", type: "investment", title: "Bought a rental property share", description: "Acquired for long-term rental income and family security.", amount: 2200000, assetId: "asset-rental-property", goalId: "goal-rental" });

const rentalDecisionId = "decision-rental-share-buy-2022-08-15";
conn.query(
  `MATCH (u:User {user_id: $userId})
   MATCH (g:Goal {goal_id: 'goal-rental', user_id: $userId})
   MATCH (p:Preference {preference_id: 'pref-rental-income', user_id: $userId})
   MATCH (a:Asset {asset_id: 'asset-rental-property'})
   MATCH (event:PortfolioEvent {event_id: 'event-rental-acquired-2022'})
   CREATE (d:Decision {decision_id: $decisionId, user_id: $userId,
                       description: 'Bought a rental property share for long-term income',
                       reasoning: 'Purchased to provide recurring rental income and long-term family security.',
                       amount_minor: $amountMinor, currency: $currency, decision_date: '2022-08-15',
                       source: 'user_confirmed_mock', confirmation_status: 'confirmed',
                       created_at: '2022-08-15T15:30:00+05:30', updated_at: '2022-08-15T15:30:00+05:30'})
   CREATE (u)-[:MADE_DECISION]->(d)
   CREATE (d)-[:MOTIVATED_BY]->(g)
   CREATE (d)-[:INFLUENCED_BY]->(p)
   CREATE (d)-[i:INVOLVES]->(a)
   SET i.action = 'buy', i.quantity = 1, i.price_minor = $amountMinor, i.amount_minor = $amountMinor
   CREATE (event)-[:RECORDED_DECISION]->(d)
   CREATE (event)-[:LED_TO {basis: 'user_stated', confidence: 1.0}]->(d)`,
  { userId: USER_ID, decisionId: rentalDecisionId, amountMinor: minor(2200000), currency: CURRENCY },
);

for (const goal of goals) {
  if (goal.created <= "2025-12-10") continue;
  createEvent({ id: `event-${goal.id}`, date: goal.created, type: "goal", title: `Set a goal: ${goal.title}`, description: goal.description, goalId: goal.id });
}
for (const pref of preferences) {
  if (pref.from <= "2025-12-10") continue;
  createEvent({ id: `event-${pref.id}`, date: pref.from, type: "preference", title: `Risk approach: ${pref.value}`, description: pref.description, goalId: pref.goalId });
}

const holidays = new Set([
  "2025-12-25", "2026-01-26", "2026-03-04", "2026-03-20", "2026-04-03",
  "2026-05-01", "2026-08-15", "2026-09-14", "2026-10-02", "2026-11-09", "2026-11-10", "2026-12-25",
]);
const dates = [];
for (let day = new Date("2025-12-10T00:00:00Z"); day <= new Date("2026-12-10T00:00:00Z"); day.setUTCDate(day.getUTCDate() + 1)) {
  const weekday = day.getUTCDay();
  const date = day.toISOString().slice(0, 10);
  if (weekday !== 0 && weekday !== 6 && !holidays.has(date)) dates.push(date);
}
if (dates.length !== 252) throw new Error(`Expected 252 mock market sessions, got ${dates.length}`);

const trades = [
  { date: "2026-01-15", asset: "asset-liquid-debt", action: "buy", quantity: 350, price: 100, goal: "goal-home", pref: "pref-home-cautious", question: "How should I keep the first part of my home reserve stable and accessible?", research: "Compared liquid debt funds with equity and savings for a nearer home goal. Chose a modest liquid debt position to keep this reserve lower-volatility." },
  { date: "2026-02-10", asset: "asset-nifty50", action: "buy", quantity: 90, price: 230, goal: "goal-wealth", pref: "pref-wealth-balanced", question: "Would a broad index fund fit my long-term wealth goal better than picking a few stocks?", research: "Reviewed diversified broad-market exposure and the long investment horizon. Chose a small index ETF position consistent with a balanced risk preference." },
  { date: "2026-03-12", asset: "asset-gold-etf", action: "buy", quantity: 180, price: 65, goal: "goal-emergency", pref: "pref-home-cautious", question: "Should I add a small gold hedge without putting my home reserve at risk?", research: "Compared gold exposure with the stable home reserve. Kept the gold allocation small and separate from the money intended for the home goal." },
  { date: "2026-04-15", asset: "asset-nifty50", action: "buy", quantity: 85, price: 238, goal: "goal-wealth", pref: "pref-wealth-balanced", question: "I can invest another ₹20,000. Should it go to the broad index position?", research: "Reviewed the existing allocation and long horizon. Added to the diversified index position rather than increasing the higher-risk sleeve." },
  { date: "2026-05-11", asset: "asset-midcap", action: "buy", quantity: 120, price: 145, goal: "goal-wealth", pref: "pref-wealth-balanced", question: "Is a small mid-cap allocation reasonable alongside my broad index holding?", research: "Compared the higher volatility of mid-caps with the existing broad-market holding. Started with a limited satellite position." },
  { date: "2026-06-15", asset: "asset-nifty50", action: "buy", quantity: 82, price: 242, goal: "goal-wealth", pref: "pref-wealth-balanced", question: "Should I continue the monthly index contribution this month?", research: "Reviewed the long-term plan and current position. Continued the modest monthly contribution; no short-term price prediction was used." },
  { date: "2026-07-15", asset: "asset-liquid-debt", action: "buy", quantity: 250, price: 101, goal: "goal-home", pref: "pref-home-cautious", question: "How can I keep growing the home reserve without taking equity risk?", research: "Reviewed the home goal horizon and reserve preference. Added to the liquid debt holding and kept it separate from long-term equity." },
  { date: "2026-08-17", asset: "asset-midcap", action: "sell", quantity: 35, price: 142, goal: "goal-wealth", pref: "pref-wealth-balanced", question: "My mid-cap position feels larger than I intended. Should I trim it?", research: "Compared the position with the agreed small satellite allocation. Trimmed part of the holding and moved proceeds back to savings." },
  { date: "2026-09-15", asset: "asset-reit-etf", action: "buy", quantity: 190, price: 130, goal: "goal-rental", pref: "pref-rental-income", question: "Can a small listed REIT position complement my existing rental property?", research: "Reviewed listed real-estate exposure, concentration, and the existing property. Chose a small REIT ETF position for diversified rental-linked exposure." },
  { date: "2026-10-12", asset: "asset-bitcoin", action: "buy", quantity: 0.003, price: 7500000, goal: "goal-wealth", pref: "pref-wealth-crypto", question: "What would a very small Bitcoin position mean for my risk profile?", research: "Reviewed crypto volatility and downside risk. Chose only a small amount under the separate high-risk preference; the home reserve was excluded." },
  { date: "2026-11-12", asset: "asset-bitcoin", action: "sell", quantity: 0.001, price: 7240000, goal: "goal-wealth", pref: "pref-wealth-crypto", question: "Bitcoin has fallen; should I reduce the position or keep the planned limit?", research: "Reviewed the original position cap and risk preference. Sold a portion to return the exposure to the intended small size; this records the choice, not a prediction." },
  { date: "2026-12-07", asset: "asset-physical-gold", action: "buy", quantity: 2.5, price: 7500, goal: "goal-emergency", pref: "pref-home-cautious", question: "Would a small physical gold holding add useful diversification?", research: "Reviewed the existing gold ETF and total allocation. Added a limited physical holding and kept the emergency reserve diversified." },
];

const monthlyFlows = [];
for (let month = 0; month <= 11; month += 1) {
  const date = new Date(Date.UTC(2026, month, 1)).toISOString().slice(0, 10);
  const monthKey = date.slice(0, 7);
  if (date <= "2025-12-10" || date > "2026-12-10") continue;
  monthlyFlows.push({ date, monthKey, amount: 40000, type: "salary_savings", title: "Set aside monthly savings", description: "Added part of monthly income to the bank reserve before deciding how much to invest." });
  if (month >= 1) monthlyFlows.push({ date, monthKey, amount: 12000, type: "rental_income", title: "Rental income received", description: "Recorded rent from the existing property share and added it to the reserve." });
}

const flowsByDate = new Map();
for (const flow of monthlyFlows) {
  const day = dates.find((candidate) => candidate >= flow.date);
  if (day) flowsByDate.set(day, [...(flowsByDate.get(day) ?? []), flow]);
}
for (const flow of monthlyFlows) {
  if (flow.type === "rental_income") {
    const eventId = `event-rent-${flow.monthKey}`;
    createEvent({ id: eventId, date: flow.date, type: "income", title: flow.title, description: flow.description, amount: flow.amount, assetId: "asset-rental-property", otherAssetId: cashId, goalId: "goal-rental" });
  } else {
    createEvent({ id: `event-savings-${flow.monthKey}`, date: flow.date, type: "cashflow", title: flow.title, description: flow.description, amount: flow.amount, assetId: cashId });
  }
}

for (const trade of trades) {
  const asset = assetsById.get(trade.asset);
  const amount = trade.quantity * trade.price;
  const decisionId = id("decision", trade.date, asset.symbol.toLowerCase());
  const evidenceId = `evidence-${decisionId}`;
  const eventId = `event-${decisionId}`;
  const pref = preferencesById.get(trade.pref);
  const description = `${trade.action === "buy" ? "Bought" : "Sold"} ${trade.quantity} ${asset.symbol} for ₹${Math.round(amount).toLocaleString("en-IN")}`;
  const researchContent = `User asked: ${trade.question}\nResearch considered: ${trade.research}`;
  conn.query(
    `MATCH (u:User {user_id: $userId})
     MATCH (g:Goal {goal_id: $goalId, user_id: $userId})
     MATCH (p:Preference {preference_id: $preferenceId, user_id: $userId})
     MATCH (a:Asset {asset_id: $assetId})
     CREATE (d:Decision {decision_id: $decisionId, user_id: $userId, description: $description,
                         reasoning: $reasoning, amount_minor: $amountMinor, currency: $currency,
                         decision_date: $date, source: 'ai_corner_user_approved_mock',
                         confirmation_status: 'confirmed', created_at: $createdAt, updated_at: $createdAt})
     CREATE (u)-[:MADE_DECISION]->(d)
     CREATE (d)-[:MOTIVATED_BY]->(g)
     CREATE (d)-[:INFLUENCED_BY]->(p)
     CREATE (d)-[i:INVOLVES]->(a)
     SET i.action = $action, i.quantity = $quantity, i.price_minor = $priceMinor, i.amount_minor = $amountMinor
     CREATE (e:Evidence {evidence_id: $evidenceId, user_id: $userId, evidence_type: 'ai_research',
                         title: $question, user_question: $question, content: $researchContent,
                         source: 'AI Corner · user-approved mock research', created_at: $createdAt})
     CREATE (d)-[:SUPPORTED_BY]->(e)
     CREATE (event:PortfolioEvent {event_id: $eventId, user_id: $userId, event_date: $date,
                                   event_type: 'investment_action', title: $description,
                                   description: $research, source: 'mock_scenario', amount_minor: $amountMinor,
                                   created_at: $createdAt})
     CREATE (u)-[:EXPERIENCED]->(event)
     CREATE (event)-[:RECORDED_DECISION]->(d)
     CREATE (event)-[:ABOUT_ASSET]->(a)
     CREATE (event)-[:AFFECTS {impact: 'supports'}]->(g)
     CREATE (event)-[:CONSIDERED]->(p)
     CREATE (event)-[:USED_RESEARCH]->(e)`,
    { userId: USER_ID, goalId: trade.goal, preferenceId: trade.pref, assetId: trade.asset, decisionId, description, reasoning: trade.research, amountMinor: minor(amount), currency: CURRENCY, date: trade.date, createdAt: `${trade.date}T15:30:00+05:30`, action: trade.action, quantity: trade.quantity, priceMinor: minor(trade.price), evidenceId, question: trade.question, researchContent, research: trade.research, eventId },
  );
}

function stableNoise(seed, dayIndex, scale) {
  const x = Math.sin(seed * 127.1 + dayIndex * 311.7) * 43758.5453;
  return ((x - Math.floor(x)) * 2 - 1) * scale;
}

const tradeIndexes = new Map(trades.map((trade) => [trade.date, trade]));
for (let dayIndex = 0; dayIndex < dates.length; dayIndex += 1) {
  const date = dates[dayIndex];
  for (const flow of flowsByDate.get(date) ?? []) cashRupees += flow.amount;

  const trade = tradeIndexes.get(date);
  if (trade) {
    const position = positions.get(trade.asset);
    const value = trade.quantity * trade.price;
    if (trade.action === "buy") {
      const nextQty = position.quantity + trade.quantity;
      position.averageCost = nextQty ? (position.quantity * position.averageCost + trade.quantity * trade.price) / nextQty : trade.price;
      position.quantity = nextQty;
      cashRupees -= value;
    } else {
      position.quantity = Math.max(0, position.quantity - trade.quantity);
      cashRupees += value;
    }
  }

  const snapshotId = `snapshot-sandeep-${date}`;
  conn.query(
    `CREATE (:PortfolioSnapshot {snapshot_id: $snapshotId, user_id: $userId,
                                  snapshot_date: $date, currency: $currency,
                                  status: 'complete', source: 'mock_scenario',
                                  created_at: $createdAt})`,
    { snapshotId, userId: USER_ID, date, currency: CURRENCY, createdAt: `${date}T16:00:00+05:30` },
  );

  for (let assetIndex = 0; assetIndex < assets.length; assetIndex += 1) {
    const asset = assets[assetIndex];
    if (date < asset.from) continue;
    const position = positions.get(asset.id);
    if (asset.id === cashId) {
      if (cashRupees <= 0) continue;
      position.quantity = cashRupees;
    }
    if (position.quantity <= 0) continue;

    let dailyScale = asset.type === "crypto" ? 0.009 : asset.type === "physical_real_estate" || asset.type === "land" ? 0.00012 : asset.type === "debt_etf" || asset.id === cashId ? 0.00015 : 0.0025;
    let drift = asset.type === "physical_real_estate" || asset.type === "land" ? 0.000035 : asset.type === "debt_etf" || asset.id === cashId ? 0.00007 : 0.0002;
    const stressDay = ["2026-04-07", "2026-06-23", "2026-09-22", "2026-11-12"].includes(date);
    let returnRate = drift + stableNoise(assetIndex + 3, dayIndex, dailyScale);
    if (stressDay && asset.type === "equity_etf") returnRate -= 0.006;
    if (stressDay && asset.type === "crypto") returnRate -= 0.018;
    if (asset.id === cashId) returnRate = 0;
    if (asset.type === "physical_real_estate" || asset.type === "land") returnRate = drift + stableNoise(assetIndex + 3, Math.floor(dayIndex / 21), dailyScale);
    asset.currentPrice = dayIndex === 0
      ? asset.initialPrice
      : Math.max(asset.initialPrice * 0.75, (asset.currentPrice ?? asset.initialPrice) * (1 + returnRate));

    const value = position.quantity * asset.currentPrice;
    conn.query(
      `MATCH (a:Asset {asset_id: $assetId})
       MATCH (s:PortfolioSnapshot {snapshot_id: $snapshotId, user_id: $userId})
       CREATE (a)-[o:OBSERVED_IN]->(s)
       SET o.value_minor = $valueMinor, o.quantity_e8 = $quantityE8,
           o.unit_value_minor = $unitValueMinor, o.cost_basis_minor = $costBasisMinor,
           o.currency = $currency`,
      { assetId: asset.id, snapshotId, userId: USER_ID, valueMinor: minor(value), quantityE8: Math.round(position.quantity * 100_000_000), unitValueMinor: minor(asset.currentPrice), costBasisMinor: minor(position.averageCost), currency: CURRENCY },
    );
  }
}

for (const trade of trades) {
  if (trade.action !== "sell") continue;
  const decisionId = id("decision", trade.date, assetsById.get(trade.asset).symbol.toLowerCase());
  const previousBuy = [...trades].reverse().find((item) => item.asset === trade.asset && item.action === "buy" && item.date < trade.date);
  if (previousBuy) {
    const previousId = id("decision", previousBuy.date, assetsById.get(previousBuy.asset).symbol.toLowerCase());
    conn.query(
      `MATCH (newer:Decision {decision_id: $newerId}) MATCH (older:Decision {decision_id: $olderId})
       CREATE (newer)-[:REVISES {reason: 'Reduced the position after reviewing the target allocation.'}]->(older)`,
      { newerId: decisionId, olderId: previousId },
    );
  }
}

db.checkpoint();

const nodeCounts = conn.query("MATCH (n) RETURN labels(n) AS labels, count(*) AS count").rows;
const edgeCounts = conn.query("MATCH ()-[r]->() RETURN type(r) AS type, count(*) AS count").rows;
const snapshotAudit = conn.query(
  `MATCH (s:PortfolioSnapshot {user_id: $userId})
   OPTIONAL MATCH (:Asset)-[o:OBSERVED_IN]->(s)
   WITH s, sum(o.value_minor) AS total_minor
   RETURN count(s) AS snapshots, min(s.snapshot_date) AS first_date,
          max(s.snapshot_date) AS last_date, min(total_minor) AS min_total_minor,
          max(total_minor) AS max_total_minor`,
  { userId: USER_ID },
).rows[0];

console.log(JSON.stringify({ store: STORE_PATH, user: USER_NAME, nodeCounts, edgeCounts, snapshotAudit }, null, 2));
