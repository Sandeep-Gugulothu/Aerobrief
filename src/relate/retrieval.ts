import type { Connection, ParamValue } from "@relate/relate";
import { getUserFinancialProfile, listDecisionsWithContext, listGoals, listPreferences } from "./repository";
import { classifyRetrievalQuestion, type RetrievalIntent } from "@/src/memory/cpp-bridge";
import type { DecisionWithContext } from "./types";

export interface RelateRetrievalResult {
  intent: RetrievalIntent;
  intent_engine: "cpp" | "ts-fallback";
  question: string;
  records: unknown[];
  decision_candidates: DecisionWithContext[];
  context: string;
  notes: string[];
}

type Row = Record<string, unknown>;

function queryRows(conn: Connection, query: string, params: Record<string, ParamValue> = {}): Row[] {
  return conn.query(query, params).rows as Row[];
}

function asText(value: unknown): string {
  return value == null ? "" : String(value);
}

function money(value: unknown): number | null {
  return value == null ? null : Number(value) / 100;
}

function normalizeObservation(row: Row): Row {
  const value = money(row.value_minor);
  const unitValue = money(row.unit_value_minor);
  const costBasisPerUnit = money(row.cost_basis_minor);
  const quantity = row.quantity_e8 == null ? null : Number(row.quantity_e8) / 100_000_000;
  const totalCostBasis = quantity != null && costBasisPerUnit != null
    ? quantity * costBasisPerUnit
    : null;
  const profitLoss = value != null && totalCostBasis != null ? value - totalCostBasis : null;
  return {
    ...row,
    value,
    quantity,
    unit_value: unitValue,
    cost_basis_per_unit: costBasisPerUnit,
    total_cost_basis: totalCostBasis,
    unrealized_profit_loss: profitLoss,
    unrealized_profit_loss_pct: profitLoss != null && totalCostBasis
      ? profitLoss / totalCostBasis * 100
      : null,
  };
}

function tokensFor(text: string): string[] {
  const tokens = text.toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length > 2 && ![
    "what", "which", "show", "tell", "about", "have", "does", "this", "that", "with", "from", "into", "over", "last", "past", "your", "mine", "goal", "asset", "portfolio", "value", "data", "related", "connected", "current", "much", "many", "some", "please", "could", "would", "should", "want", "need", "did", "for", "the", "and", "are", "was", "were", "how", "why", "all", "any", "has", "its", "now", "date", "time", "recently", "history", "details", "progress", "decisions", "investment", "investments", "assets", "goals",
  ].includes(token));
  // People commonly say Bitcoin/BTC while the stored symbol may be BTCUSDT,
  // and use Ether/Ethereum interchangeably. Expand the query terms so those
  // questions still resolve to the same Relate Asset node.
  const aliases: Record<string, string[]> = {
    bitcoin: ["btc"],
    ethereum: ["eth", "ether"],
    ether: ["eth", "ethereum"],
    gold: ["gold"],
  };
  return [...new Set(tokens.flatMap((token) => [token, ...(aliases[token] ?? [])]))];
}

function selectMatchingRecord<T extends Row>(records: T[], question: string, fields: string[]): T[] {
  if (records.length <= 1) return records;
  const terms = tokensFor(question);
  if (!terms.length) return records.slice(0, 10);
  const scored = records.map((record) => {
    const searchable = fields.map((field) => asText(record[field])).join(" ").toLowerCase();
    const score = terms.reduce((sum, term) => sum + (searchable.includes(term) ? 1 : 0), 0);
    return { record, score };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
  return scored.length ? scored.slice(0, 5).map((item) => item.record) : records.slice(0, 10);
}

function latestSnapshot(conn: Connection, userId: string, asOfDate?: string): Row | null {
  return queryRows(conn,
    `MATCH (s:PortfolioSnapshot {user_id: $userId})
     WHERE $asOfDate IS NULL OR s.snapshot_date <= $asOfDate
     RETURN s.snapshot_id AS snapshot_id, s.snapshot_date AS snapshot_date, s.currency AS currency
     ORDER BY s.snapshot_date DESC LIMIT 1`, { userId, asOfDate: asOfDate ?? null })[0] ?? null;
}

function observationsForSnapshot(conn: Connection, userId: string, snapshotId: string): Row[] {
  return queryRows(conn,
    `MATCH (a:Asset)-[o:OBSERVED_IN]->(s:PortfolioSnapshot {user_id: $userId, snapshot_id: $snapshotId})
     RETURN a.asset_id AS asset_id, a.name AS name, a.symbol AS symbol,
            a.asset_type AS asset_type, o.value_minor AS value_minor,
            o.quantity_e8 AS quantity_e8, o.unit_value_minor AS unit_value_minor,
            o.cost_basis_minor AS cost_basis_minor, o.currency AS currency
     ORDER BY o.value_minor DESC`, { userId, snapshotId });
}

function portfolioData(conn: Connection, userId: string, intent: RetrievalIntent, question: string): Row[] {
  if (intent === "portfolio_value" || intent === "portfolio_allocation") {
    const dateMatch = question.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    const snapshot = latestSnapshot(conn, userId, dateMatch?.[1]);
    if (!snapshot) return [];
    const observations = observationsForSnapshot(conn, userId, asText(snapshot.snapshot_id));
    const totalMinor = observations.reduce((sum, item) => sum + Number(item.value_minor ?? 0), 0);
    const assets = observations.map((rawItem) => {
      const item = normalizeObservation(rawItem);
      return {
      asset_id: item.asset_id,
      name: item.name,
      symbol: item.symbol,
      asset_class: item.asset_type,
      value: item.value,
      quantity: item.quantity,
      unit_value: item.unit_value,
      cost_basis_per_unit: item.cost_basis_per_unit,
      total_cost_basis: item.total_cost_basis,
      unrealized_profit_loss: item.unrealized_profit_loss,
      unrealized_profit_loss_pct: item.unrealized_profit_loss_pct,
      currency: item.currency ?? snapshot.currency ?? "INR",
      allocation_pct: totalMinor > 0 ? Number(item.value_minor ?? 0) / totalMinor * 100 : 0,
      };
    });
    return [{ as_of: snapshot.snapshot_date, currency: snapshot.currency ?? "INR", total_value: totalMinor / 100, assets }];
  }

  const requestedYears = /last year|past year|12 months|one year|this year/.test(question.toLowerCase());
  const limit = requestedYears ? 370 : /quarter|3 months|90 days/.test(question.toLowerCase()) ? 100 : 32;
  const dateMatches = [...question.matchAll(/\b(20\d{2}-\d{2}-\d{2})\b/g)].map((match) => match[1]);
  const rows = queryRows(conn,
    `MATCH (s:PortfolioSnapshot {user_id: $userId})
     WHERE ($fromDate IS NULL OR s.snapshot_date >= $fromDate)
       AND ($toDate IS NULL OR s.snapshot_date <= $toDate)
     WITH s ORDER BY s.snapshot_date DESC LIMIT $limit
     OPTIONAL MATCH (a:Asset)-[o:OBSERVED_IN]->(s)
     RETURN s.snapshot_id AS snapshot_id, s.snapshot_date AS snapshot_date,
            s.currency AS currency,
            collect(CASE WHEN a IS NULL THEN null ELSE {
              asset_id:a.asset_id, name:a.name, symbol:a.symbol,
              asset_class:a.asset_type, value_minor:o.value_minor
            } END) AS observations
     ORDER BY snapshot_date DESC`, {
       userId, limit,
       fromDate: dateMatches.length > 1 ? dateMatches[0] : null,
       toDate: dateMatches.length > 1 ? dateMatches[1] : null,
     });
  return rows.map((row) => {
    const observations = (Array.isArray(row.observations) ? row.observations : []).filter(Boolean) as Row[];
    const totalMinor = observations.reduce((sum, item) => sum + Number(item.value_minor ?? 0), 0);
    return {
      as_of: row.snapshot_date,
      currency: row.currency ?? "INR",
      total_value: totalMinor / 100,
      assets: observations.map((item) => ({ ...item, value: money(item.value_minor) })),
    };
  }).reverse();
}

function goalData(conn: Connection, userId: string, intent: RetrievalIntent, question: string): Row[] {
  const goals = listGoals(conn, userId).slice(0, 50).map((goal) => ({
    ...goal,
    target_amount: goal.target_amount,
  })) as unknown as Row[];
  if (intent === "goals") return goals;
  const latest = latestSnapshot(conn, userId);
  const latestObservations = latest
    ? observationsForSnapshot(conn, userId, asText(latest.snapshot_id))
    : [];
  const valueByAsset = new Map(latestObservations.map((row) => [asText(row.asset_id), money(row.value_minor)]));
  const selectedGoals = selectMatchingRecord(goals, question, ["title", "description", "goal_id"]);
  const result: Row[] = [];
  for (const goal of selectedGoals) {
    const goalId = asText(goal.goal_id);
    const assets = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:TRACKS]->(a:Asset)-[r:SUPPORTS_GOAL]->(g:Goal {user_id: $userId, goal_id: $goalId})
       RETURN a.asset_id AS asset_id, a.name AS name, a.symbol AS symbol, a.asset_type AS asset_type,
              type(r) AS relationship, properties(r) AS relationship_properties LIMIT 50`, { userId, goalId });
    const decisions = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[r:MOTIVATED_BY]->(g:Goal {user_id: $userId, goal_id: $goalId})
       OPTIONAL MATCH (d)-[:INVOLVES]->(a:Asset)
       RETURN d.decision_id AS decision_id, d.description AS description, d.reasoning AS reasoning,
              d.decision_date AS date, d.amount_minor AS amount_minor, d.currency AS currency,
              d.confirmation_status AS confirmation_status, a.asset_id AS asset_id,
              a.name AS asset_name, a.symbol AS asset_symbol, type(r) AS relationship
       ORDER BY d.decision_date DESC LIMIT 50`, { userId, goalId });
    const notes = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:SAVED_NOTE]->(n:PlanningNote)-[r:ABOUT_GOAL]->(g:Goal {user_id: $userId, goal_id: $goalId})
       RETURN n.note_id AS note_id, n.title AS title, n.content AS content, n.created_at AS created_at,
              type(r) AS relationship LIMIT 25`, { userId, goalId });
    const preferences = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:HAS_PREFERENCE]->(p:Preference)-[r:APPLIES_TO]->(g:Goal {user_id: $userId, goal_id: $goalId})
       RETURN p.preference_id AS preference_id, p.category AS category, p.value AS value,
              p.description AS description, type(r) AS relationship LIMIT 25`, { userId, goalId });
    const events = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:EXPERIENCED]->(e:PortfolioEvent)-[r:AFFECTS]->(g:Goal {user_id: $userId, goal_id: $goalId})
       RETURN e.event_id AS event_id, e.event_date AS date, e.event_type AS event_type,
              e.title AS title, e.description AS description, r.impact AS impact,
              type(r) AS relationship ORDER BY e.event_date DESC LIMIT 50`, { userId, goalId });
    const decisionEvidence = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[:MOTIVATED_BY]->(g:Goal {user_id: $userId, goal_id: $goalId})
       MATCH (d)-[r:SUPPORTED_BY]->(e:Evidence)
       RETURN d.decision_id AS decision_id, e.evidence_id AS evidence_id,
              e.evidence_type AS evidence_type, e.title AS title, e.content AS content,
              e.source AS source, type(r) AS relationship LIMIT 100`, { userId, goalId });
    const connectedAssets = assets.map((asset) => ({ ...asset,
      latest_value: valueByAsset.get(asText(asset.asset_id)) ?? null,
      latest_value_as_of: latest?.snapshot_date ?? null,
    }));
    result.push({ goal, connected_assets: connectedAssets, decisions, preferences, events, evidence: decisionEvidence, notes,
      progress_note: "No goal-specific share of an asset is stored, so linked asset value is not treated as goal progress." });
  }
  return result;
}

function assetData(conn: Connection, userId: string, intent: RetrievalIntent, question: string): Row[] {
  const snapshot = latestSnapshot(conn, userId);
  const assets = queryRows(conn,
    `MATCH (u:User {user_id: $userId})-[:TRACKS]->(a:Asset)
     RETURN a.asset_id AS asset_id, a.symbol AS symbol, a.name AS name,
            a.asset_type AS asset_type, a.description AS description LIMIT 100`, { userId });
  const selected = selectMatchingRecord(assets, question, ["name", "symbol", "asset_type", "asset_id"]);
  if (intent === "asset_history") {
    const historical = queryRows(conn,
      `MATCH (s:PortfolioSnapshot {user_id: $userId})<-[o:OBSERVED_IN]-(a:Asset)
       WITH s, o, a ORDER BY s.snapshot_date DESC LIMIT 370
       RETURN a.asset_id AS asset_id, a.symbol AS symbol, a.name AS name,
              a.asset_type AS asset_type, s.snapshot_date AS date,
              o.value_minor AS value_minor, o.quantity_e8 AS quantity_e8,
              o.unit_value_minor AS unit_value_minor, o.cost_basis_minor AS cost_basis_minor
       ORDER BY date DESC`, { userId });
    const matchedAssetIds = new Set(selected.map((asset) => asText(asset.asset_id)));
    const filtered = tokensFor(question).length
      ? historical.filter((row) => matchedAssetIds.has(asText(row.asset_id)))
      : historical;
    return filtered.map(normalizeObservation).reverse();
  }
  if (intent === "asset_context" && (selected.length > 10 || !tokensFor(question).length)) {
    const asOfMatch = question.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    const assetSnapshot = asOfMatch ? latestSnapshot(conn, userId, asOfMatch[1]) : snapshot;
    const observations = assetSnapshot ? observationsForSnapshot(conn, userId, asText(assetSnapshot.snapshot_id)) : [];
    const byId = new Map(observations.map((row) => [asText(row.asset_id), row]));
    return selected.map((asset) => {
      const obs = byId.get(asText(asset.asset_id));
      return { ...asset, as_of: assetSnapshot?.snapshot_date ?? null, ...(obs ? normalizeObservation(obs) : {}) };
    });
  }
  const results: Row[] = [];
  for (const asset of selected.slice(0, 10)) {
    const assetId = asText(asset.asset_id);
    const observations = snapshot ? observationsForSnapshot(conn, userId, asText(snapshot.snapshot_id)).filter((row) => asText(row.asset_id) === assetId) : [];
    const goals = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:TRACKS]->(a:Asset {asset_id: $assetId})-[r:SUPPORTS_GOAL]->(g:Goal {user_id: $userId})
       RETURN g.goal_id AS goal_id, g.title AS title, g.status AS status,
              type(r) AS relationship, properties(r) AS relationship_properties LIMIT 50`, { userId, assetId });
    const decisions = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[r:INVOLVES]->(a:Asset {asset_id: $assetId})
       OPTIONAL MATCH (d)-[:MOTIVATED_BY]->(g:Goal)
       RETURN d.decision_id AS decision_id, d.description AS description, d.reasoning AS reasoning,
              d.decision_date AS date, d.amount_minor AS amount_minor, d.currency AS currency,
              r.action AS action, g.goal_id AS goal_id, g.title AS goal_title,
              type(r) AS relationship, properties(r) AS relationship_properties
       ORDER BY d.decision_date DESC LIMIT 50`, { userId, assetId });
    const notes = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:SAVED_NOTE]->(n:PlanningNote)-[r:ABOUT_ASSET]->(a:Asset {asset_id: $assetId})
       RETURN n.note_id AS note_id, n.title AS title, n.content AS content,
              n.created_at AS created_at, type(r) AS relationship LIMIT 25`, { userId, assetId });
    const preferenceLinks = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[:INVOLVES]->(a:Asset {asset_id: $assetId})
       MATCH (d)-[r:INFLUENCED_BY]->(p:Preference)
       RETURN d.decision_id AS decision_id, p.preference_id AS preference_id,
              p.category AS category, p.value AS value, p.description AS description,
              type(r) AS relationship LIMIT 100`, { userId, assetId });
    const evidenceLinks = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[:INVOLVES]->(a:Asset {asset_id: $assetId})
       MATCH (d)-[r:SUPPORTED_BY]->(e:Evidence)
       RETURN d.decision_id AS decision_id, e.evidence_id AS evidence_id,
              e.evidence_type AS evidence_type, e.title AS title, e.content AS content,
              e.source AS source, type(r) AS relationship LIMIT 100`, { userId, assetId });

    const isSaleQuestion = /\b(sell|selling|sold|sale|liquidate)\b/i.test(question);
    const recentSales = isSaleQuestion
      ? queryRows(conn,
        `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[r:INVOLVES]->(soldAsset:Asset)
         WHERE soldAsset.asset_id <> $assetId
           AND (toLower(coalesce(r.action, '')) = 'sell'
             OR toLower(coalesce(d.description, '')) CONTAINS 'sold'
             OR toLower(coalesce(d.description, '')) CONTAINS 'sell')
         RETURN d.decision_id AS decision_id, d.decision_date AS date,
                d.description AS description, d.reasoning AS reasoning,
                d.currency AS currency, coalesce(r.amount_minor, d.amount_minor) AS amount_minor,
                soldAsset.asset_id AS asset_id, soldAsset.name AS asset_name,
                soldAsset.symbol AS asset_symbol, properties(r) AS position_action
         ORDER BY d.decision_date DESC LIMIT 5`, { userId, assetId })
      : [];
    const cashLikePositions = isSaleQuestion && snapshot
      ? queryRows(conn,
        `MATCH (a:Asset)-[o:OBSERVED_IN]->(s:PortfolioSnapshot {user_id: $userId, snapshot_id: $snapshotId})
         WHERE toLower(coalesce(a.asset_type, '')) IN ['debt_etf', 'cash', 'cash_equivalent']
            OR toLower(coalesce(a.name, '')) CONTAINS 'cash'
            OR toLower(coalesce(a.name, '')) CONTAINS 'savings'
            OR toLower(coalesce(a.name, '')) CONTAINS 'liquid'
         RETURN a.asset_id AS asset_id, a.name AS name, a.symbol AS symbol,
                a.asset_type AS asset_type, o.value_minor AS value_minor,
                o.currency AS currency
         ORDER BY o.value_minor DESC LIMIT 20`, { userId, snapshotId: asText(snapshot.snapshot_id) })
      : [];
    results.push({ asset, as_of: snapshot?.snapshot_date ?? null,
      latest_observations: observations.map(normalizeObservation),
      connected_goals: goals, decisions, preferences: preferenceLinks, evidence: evidenceLinks, notes,
      recent_sales: recentSales.map((sale) => ({ ...sale, amount: money(sale.amount_minor) })),
      cash_like_positions: cashLikePositions.map((position) => ({ ...position, value: money(position.value_minor) })),
      cash_like_total: cashLikePositions.reduce((total, position) => total + Number(position.value_minor ?? 0), 0) / 100,
      cash_like_as_of: snapshot?.snapshot_date ?? null,
    });
  }
  return results;
}

function richDecisionRows(conn: Connection, userId: string): Row[] {
  const base = queryRows(conn,
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)
     RETURN d.decision_id AS decision_id, d.description AS description,
            d.reasoning AS reasoning, d.amount_minor AS amount_minor,
            d.currency AS currency, d.decision_date AS date, d.source AS source,
            d.confirmation_status AS confirmation_status
     ORDER BY d.decision_date DESC LIMIT 250`, { userId });
  const byId = new Map(base.map((row) => [asText(row.decision_id), {
    ...row, amount: money(row.amount_minor), goals: [], involvements: [],
    preferences: [], evidence: [], events: [], revisions: [],
  } as Row]));
  const attach = (rows: Row[], field: "goals" | "involvements" | "preferences" | "evidence" | "events" | "revisions") => {
    for (const row of rows) {
      const id = asText(row.decision_id);
      const target = byId.get(id);
      if (!target) continue;
      const detail = Object.fromEntries(Object.entries(row).filter(([key]) => key !== "decision_id"));
      (target[field] as Row[]).push(detail);
    }
  };
  attach(queryRows(conn,
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[r:MOTIVATED_BY]->(g:Goal {user_id: $userId})
     RETURN d.decision_id AS decision_id, g.goal_id AS goal_id, g.title AS title, g.status AS status,
            properties(r) AS connection_properties`, { userId }), "goals");
  attach(queryRows(conn,
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[r:INVOLVES]->(a:Asset)
     RETURN d.decision_id AS decision_id, a.asset_id AS asset_id, a.symbol AS symbol,
            a.name AS name, a.asset_type AS asset_type, properties(r) AS position_action`, { userId }), "involvements");
  attach(queryRows(conn,
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[:INFLUENCED_BY]->(p:Preference {user_id: $userId})
     RETURN d.decision_id AS decision_id, p.preference_id AS preference_id,
            p.category AS category, p.value AS value, p.description AS description`, { userId }), "preferences");
  attach(queryRows(conn,
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[:SUPPORTED_BY]->(e:Evidence {user_id: $userId})
     RETURN d.decision_id AS decision_id, e.evidence_id AS evidence_id,
            e.evidence_type AS evidence_type, e.title AS title, e.content AS content,
            e.source AS source, e.created_at AS created_at`, { userId }), "evidence");
  attach(queryRows(conn,
    `MATCH (u:User {user_id: $userId})-[:EXPERIENCED]->(event:PortfolioEvent)-[:RECORDED_DECISION]->(d:Decision {user_id: $userId})
     RETURN d.decision_id AS decision_id, event.event_id AS event_id,
            event.event_date AS date, event.event_type AS event_type,
            event.title AS title, event.description AS description,
            'RECORDED_DECISION' AS relationship`, { userId }), "events");
  attach(queryRows(conn,
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(newer:Decision)-[:REVISES]->(older:Decision {user_id: $userId})
     RETURN older.decision_id AS decision_id, newer.decision_id AS revised_by,
            newer.description AS revision, newer.decision_date AS date`, { userId }), "revisions");
  return Array.from(byId.values());
}

function otherData(conn: Connection, userId: string, intent: RetrievalIntent, question: string): { rows: Row[]; decisions: DecisionWithContext[]; notes: string[] } {
  if (intent === "decision_context" || intent === "evidence") {
    const decisions = listDecisionsWithContext(conn, userId);
    return { rows: richDecisionRows(conn, userId), decisions, notes: decisions.length ? [] : ["No investment decisions are recorded in Relate."] };
  }
  if (intent === "preference_context") {
    const influence = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:HAS_PREFERENCE]->(p:Preference)
       OPTIONAL MATCH (p)-[ap:APPLIES_TO]->(g:Goal)<-[:HAS_GOAL]-(u)
       OPTIONAL MATCH (u)-[:MADE_DECISION]->(d:Decision)-[inf:INFLUENCED_BY]->(p)
       RETURN p.preference_id AS preference_id, p.category AS category, p.value AS value,
              p.description AS description, p.created_at AS created_at,
              collect(DISTINCT CASE WHEN g IS NULL THEN null ELSE {goal_id:g.goal_id,title:g.title,relationship:'APPLIES_TO'} END) AS goals,
              collect(DISTINCT CASE WHEN d IS NULL THEN null ELSE {decision_id:d.decision_id,description:d.description,date:d.decision_date,relationship:'INFLUENCED_BY'} END) AS decisions
       ORDER BY p.category LIMIT 100`, { userId });
    return { rows: influence, decisions: [], notes: [] };
  }
  if (intent === "events") {
    const date = question.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1] ?? null;
    const rows = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:EXPERIENCED]->(e:PortfolioEvent)
       WHERE $eventDate IS NULL OR e.event_date = $eventDate
       RETURN e.event_id AS event_id, e.event_date AS date, e.event_type AS event_type,
              e.title AS title, e.description AS description, e.amount_minor AS amount_minor,
              e.source AS source
       ORDER BY e.event_date DESC LIMIT 100`, { userId, eventDate: date });
    const connections = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:EXPERIENCED]->(e:PortfolioEvent)-[r]->(n)
       RETURN e.event_id AS event_id, type(r) AS relationship,
              labels(n) AS connected_labels, properties(n) AS connected_properties,
              properties(r) AS relationship_properties LIMIT 300`, { userId });
    const byEvent = new Map<string, Row[]>();
    for (const connection of connections) {
      const eventId = asText(connection.event_id);
      const list = byEvent.get(eventId) ?? [];
      list.push({
        relationship: connection.relationship,
        connected_labels: connection.connected_labels,
        connected_properties: connection.connected_properties,
        relationship_properties: connection.relationship_properties,
      });
      byEvent.set(eventId, list);
    }
    return { rows: rows.map((row) => ({ ...row, amount: money(row.amount_minor),
      connections: byEvent.get(asText(row.event_id)) ?? [] })), decisions: [], notes: [] };
  }
  if (intent === "profile") {
    const profile = getUserFinancialProfile(conn, userId);
    const name = queryRows(conn, `MATCH (u:User {user_id: $userId}) RETURN u.name AS name LIMIT 1`, { userId });
    return { rows: profile ? [{ name: name[0]?.name ?? null, ...profile }] : [], decisions: [], notes: profile ? [] : ["No financial profile has been saved in Relate."] };
  }
  if (intent === "notes") {
    const notes = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:SAVED_NOTE]->(n:PlanningNote)
       RETURN n.note_id AS note_id, n.title AS title, n.content AS content,
              n.created_at AS created_at
       ORDER BY n.created_at DESC LIMIT 100`, { userId });
    const connections = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:SAVED_NOTE]->(n:PlanningNote)-[r]->(target)
       RETURN n.note_id AS note_id, type(r) AS relationship,
              labels(target) AS target_labels, properties(target) AS target_properties LIMIT 200`, { userId });
    const byNote = new Map<string, Row[]>();
    for (const connection of connections) {
      const noteId = asText(connection.note_id);
      const list = byNote.get(noteId) ?? [];
      list.push({ relationship: connection.relationship, target_labels: connection.target_labels,
        target_properties: connection.target_properties });
      byNote.set(noteId, list);
    }
    const rows: Row[] = notes.map((note) => ({ ...note, connections: byNote.get(asText(note.note_id)) ?? [] }));
    const terms = tokensFor(question);
    const filtered = terms.length ? rows.filter((row) => terms.some((term) => `${row.title ?? ""} ${row.content ?? ""}`.toLowerCase().includes(term))) : rows;
    return { rows: filtered, decisions: [], notes: rows.length && !filtered.length ? ["Relate contains saved notes, but none match the requested subject."] : [] };
  }
  if (intent === "journey") {
    const decisions = listDecisionsWithContext(conn, userId).slice(0, 50);
    const events = queryRows(conn,
      `MATCH (u:User {user_id: $userId})-[:EXPERIENCED]->(e:PortfolioEvent)
       RETURN e.event_id AS event_id, e.event_date AS date, e.event_type AS event_type,
              e.title AS title, e.description AS description, e.amount_minor AS amount_minor
       ORDER BY e.event_date DESC LIMIT 50`, { userId });
    const goals = listGoals(conn, userId).slice(0, 50) as unknown as Row[];
    const assets = assetData(conn, userId, "asset_context", "");
    return { rows: [{ events, goals, assets }], decisions, notes: [] };
  }
  const preferences = listPreferences(conn, userId).slice(0, 50) as unknown as Row[];
  return { rows: preferences, decisions: [], notes: [] };
}

/**
 * Routes natural-language questions to a fixed retrieval plan. C++ classifies
 * the intent; all returned facts are then fetched from Relate with user-scoped,
 * parameterized Cypher. The model never generates Cypher.
 */
export function retrieveRelateContext(conn: Connection, userId: string, question: string): RelateRetrievalResult {
  const { intent, engine } = classifyRetrievalQuestion(question);
  let records: unknown[] = [];
  let decisionCandidates: DecisionWithContext[] = [];
  let notes: string[] = [];
  if (["portfolio_value", "portfolio_allocation", "portfolio_history"].includes(intent)) {
    records = portfolioData(conn, userId, intent, question);
    if (!records.length) notes.push("No portfolio snapshots are recorded in Relate.");
    if (intent === "portfolio_history") notes.push("History is limited to the latest 32, 100, or 370 snapshots based on the requested period.");
  } else if (intent === "goals" || intent === "goal_context") {
    records = goalData(conn, userId, intent, question);
    if (!records.length) notes.push("No matching goals are recorded in Relate.");
  } else if (intent === "asset_context" || intent === "asset_history") {
    records = assetData(conn, userId, intent, question);
    if (!records.length) notes.push("No matching tracked assets are recorded in Relate.");
    if (intent === "asset_context" && /\b(sell|selling|sold|sale|liquidate)\b/i.test(question)) {
      notes.push("Relate provides the saved portfolio context, not a verified live market feed. Claims about wallet movement or current market conditions are not verified by this graph.");
    }
  } else {
    const fetched = otherData(conn, userId, intent, question);
    records = fetched.rows;
    decisionCandidates = fetched.decisions;
    notes = fetched.notes;
  }
  return {
    intent,
    intent_engine: engine,
    question,
    records,
    decision_candidates: decisionCandidates,
    context: JSON.stringify({ intent, records, decisions: decisionCandidates, notes }, null, 2),
    notes,
  };
}
