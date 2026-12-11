import type { Connection } from "@relate/relate";
import { randomUUID } from "node:crypto";
import type {
  AssetTimelineResult,
  ConfirmationStatus,
  DecisionEvolutionLink,
  DecisionWithContext,
  GoalImpactResult,
  GoalNode,
  GoalStatus,
  GraphEdgeDTO,
  GraphNodeDTO,
  GraphViewData,
  PortfolioSnapshotNode,
  PreferenceInfluenceResult,
  PreferenceNode,
} from "./types";

export interface UpsertGoalInput {
  goal_id: string;
  user_id: string;
  title: string;
  description: string;
  target_amount: number | null;
  target_date: string | null;
  horizon_years?: number | null;
  status?: GoalStatus;
}

export interface UpsertPreferenceInput {
  preference_id: string;
  user_id: string;
  category: string;
  description: string;
  value: string;
}

export interface UpsertSnapshotInput {
  snapshot_id: string;
  user_id: string;
  snapshot_date: string;
  total_value: number;
  currency: string;
  source: string;
  asset_ids?: string[];
  asset_observations?: Array<{
    asset_id: string;
    value: number;
    allocation_pct: number;
    quantity?: number | null;
    unit_value?: number | null;
    cost_basis_per_unit?: number | null;
  }>;
}

export interface RecordDecisionInput {
  decision_id: string;
  user_id: string;
  description: string;
  reasoning: string;
  amount: number;
  currency: string;
  decision_date: string;
  source: string;
  confirmation_status: ConfirmationStatus;
  goal_id?: string;
  preference_ids?: string[];
  supersedes_decision_id?: string;
  asset?: {
    asset_id: string;
    symbol: string;
    name: string;
    asset_type: string;
    description?: string;
  };
  evidence?: {
    evidence_id: string;
    evidence_type: string;
    content: string;
    source: string;
  };
}

export function upsertUser(conn: Connection, userId: string, name: string): void {
  const now = new Date().toISOString();
  conn.query(
    `MERGE (u:User {user_id: $userId})
     ON CREATE SET u.name = $name, u.created_at = $now
     ON MATCH SET u.name = $name`,
    { userId, name, now }
  );
}

export interface UserFinancialProfile {
  age_band: string | null;
  income_amount_minor: number | null;
  income_currency: string | null;
  risk_preference: string | null;
  financial_about: string | null;
}

export function getUserFinancialProfile(
  conn: Connection,
  userId: string,
): UserFinancialProfile | null {
  const row = conn.query(
    `MATCH (u:User {user_id: $userId})
     RETURN u.age_band AS age_band,
            u.income_amount_minor AS income_amount_minor,
            u.income_currency AS income_currency,
            u.risk_preference AS risk_preference,
            u.financial_about AS financial_about
     LIMIT 1`,
    { userId },
  ).rows[0];

  if (!row) return null;
  return {
    age_band: row.age_band == null ? null : String(row.age_band),
    income_amount_minor: row.income_amount_minor == null ? null : Number(row.income_amount_minor),
    income_currency: row.income_currency == null ? null : String(row.income_currency),
    risk_preference: row.risk_preference == null ? null : String(row.risk_preference),
    financial_about: row.financial_about == null ? null : String(row.financial_about),
  };
}

export function updateUserFinancialProfile(
  conn: Connection,
  userId: string,
  profile: UserFinancialProfile,
): boolean {
  const result = conn.query(
    `MATCH (u:User {user_id: $userId})
     SET u.age_band = $ageBand,
         u.income_amount_minor = $incomeAmountMinor,
         u.income_currency = $incomeCurrency,
         u.risk_preference = $riskPreference,
         u.financial_about = $financialAbout,
         u.financial_profile_updated_at = $updatedAt
     RETURN u.user_id AS user_id`,
    {
      userId,
      ageBand: profile.age_band,
      incomeAmountMinor: profile.income_amount_minor,
      incomeCurrency: profile.income_currency,
      riskPreference: profile.risk_preference,
      financialAbout: profile.financial_about,
      updatedAt: new Date().toISOString(),
    },
  );
  return result.rows.length > 0;
}

export function upsertGoal(conn: Connection, input: UpsertGoalInput): void {
  const now = new Date().toISOString();
  conn.query(
    `MERGE (u:User {user_id: $userId})
     ON CREATE SET u.name = $userId, u.created_at = $now
     MERGE (g:Goal {goal_id: $goalId})
     ON CREATE SET
       g.user_id = $userId,
       g.title = $title,
       g.description = $description,
       g.target_amount = $targetAmount,
       g.target_date = $targetDate,
       g.horizon_years = $horizonYears,
       g.status = $status,
       g.created_at = $now,
       g.updated_at = $now
     ON MATCH SET
       g.title = $title,
       g.description = $description,
       g.target_amount = $targetAmount,
       g.target_date = $targetDate,
       g.horizon_years = $horizonYears,
       g.status = $status,
       g.updated_at = $now
     MERGE (u)-[:HAS_GOAL]->(g)`,
    {
      userId: input.user_id,
      goalId: input.goal_id,
      title: input.title,
      description: input.description,
      targetAmount: input.target_amount,
      targetDate: input.target_date,
      horizonYears: input.horizon_years ?? null,
      status: input.status ?? "active",
      now,
    }
  );
}

export function updateGoal(
  conn: Connection,
  userId: string,
  goalId: string,
  patch: Partial<Omit<UpsertGoalInput, "goal_id" | "user_id">>
): GoalNode | null {
  const now = new Date().toISOString();
  const existing = listGoals(conn, userId).find((g) => g.goal_id === goalId);
  if (!existing) return null;

  const updated: UpsertGoalInput = {
    goal_id: goalId,
    user_id: userId,
    title: patch.title ?? existing.title,
    description: patch.description ?? existing.description,
    target_amount: patch.target_amount ?? existing.target_amount,
    target_date: patch.target_date ?? existing.target_date,
    horizon_years: patch.horizon_years ?? existing.horizon_years ?? null,
    status: patch.status ?? existing.status,
  };

  conn.query(
    `MATCH (u:User {user_id: $userId})-[:HAS_GOAL]->(g:Goal {goal_id: $goalId})
     SET g.title = $title,
         g.description = $description,
         g.target_amount = $targetAmount,
         g.target_date = $targetDate,
         g.horizon_years = $horizonYears,
         g.status = $status,
         g.updated_at = $now`,
    {
      userId,
      goalId,
      title: updated.title,
      description: updated.description,
      targetAmount: updated.target_amount,
      targetDate: updated.target_date,
      horizonYears: updated.horizon_years ?? null,
      status: updated.status ?? "active",
      now,
    }
  );

  return listGoals(conn, userId).find((g) => g.goal_id === goalId) ?? null;
}

export function deleteGoal(conn: Connection, userId: string, goalId: string): boolean {
  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[:HAS_GOAL]->(g:Goal {goal_id: $goalId})
     DETACH DELETE g
     RETURN count(*) AS deleted_count`,
    { userId, goalId }
  );
  return Number(res.rows[0]?.deleted_count ?? 0) > 0;
}

export function listGoals(conn: Connection, userId: string): GoalNode[] {
  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[:HAS_GOAL]->(g:Goal)
     RETURN g.goal_id AS goal_id,
            g.user_id AS user_id,
            g.title AS title,
            g.description AS description,
            g.target_amount AS target_amount,
            g.target_date AS target_date,
            g.horizon_years AS horizon_years,
            g.status AS status,
            g.created_at AS created_at,
            g.updated_at AS updated_at
     ORDER BY g.created_at DESC`,
    { userId }
  );
  return res.rows as unknown as GoalNode[];
}

export function upsertPreference(conn: Connection, input: UpsertPreferenceInput): void {
  const now = new Date().toISOString();
  conn.query(
    `MERGE (u:User {user_id: $userId})
     ON CREATE SET u.name = $userId, u.created_at = $now
     MERGE (p:Preference {preference_id: $prefId})
     ON CREATE SET
       p.user_id = $userId,
       p.category = $category,
       p.description = $description,
       p.value = $value,
       p.created_at = $now,
       p.updated_at = $now
     ON MATCH SET
       p.category = $category,
       p.description = $description,
       p.value = $value,
       p.updated_at = $now
     MERGE (u)-[:HAS_PREFERENCE]->(p)`,
    {
      userId: input.user_id,
      prefId: input.preference_id,
      category: input.category,
      description: input.description,
      value: input.value,
      now,
    }
  );
}

export function saveTrackedAsset(conn: Connection, input: {
  user_id: string;
  asset_id: string;
  symbol: string;
  name: string;
  asset_type: string;
  description?: string;
  value: number;
  as_of: string;
  purpose?: string;
  goal_id?: string;
  allocation_purpose?: "general" | "emergency_fund" | "goal";
  quantity?: number | null;
  unit_value?: number | null;
  cost_basis_per_unit?: number | null;
  currency?: string;
  tags?: string[];
}): void {
  const now = new Date().toISOString();
  const existing = conn.query(
    `MATCH (s:PortfolioSnapshot {user_id: $userId, snapshot_date: $date})
     RETURN s.snapshot_id AS snapshot_id
     LIMIT 1`,
    { userId: input.user_id, date: input.as_of },
  ).rows[0];
  const snapshotId = String(existing?.snapshot_id ?? `snap-${input.user_id}-${input.as_of}`);

  conn.query(
    `MERGE (u:User {user_id: $userId})
     ON CREATE SET u.name = $userId, u.created_at = $now
     MERGE (a:Asset {asset_id: $assetId})
     ON CREATE SET a.created_at = $now
     SET a.symbol = $symbol, a.name = $name, a.asset_type = $assetType,
         a.description = $description
     MERGE (u)-[tracked:TRACKS]->(a)
     SET tracked.tags = $tags,
         tracked.allocation_purpose = $allocationPurpose
     MERGE (s:PortfolioSnapshot {snapshot_id: $snapshotId})
     ON CREATE SET s.user_id = $userId, s.snapshot_date = $date,
                   s.currency = $currency, s.source = 'user_entered', s.created_at = $now
     MERGE (a)-[obs:OBSERVED_IN]->(s)
     SET obs.value_minor = $valueMinor,
         obs.quantity_e8 = $quantityE8,
         obs.unit_value_minor = $unitValueMinor,
         obs.cost_basis_minor = $costBasisMinor,
         obs.currency = $currency`,
    {
      userId: input.user_id,
      assetId: input.asset_id,
      symbol: input.symbol,
      name: input.name,
      assetType: input.asset_type,
      description: input.description ?? "",
      snapshotId,
      date: input.as_of,
      valueMinor: Math.round(input.value * 100),
      quantityE8: input.quantity == null ? null : Math.round(input.quantity * 100_000_000),
      unitValueMinor: input.unit_value == null ? null : Math.round(input.unit_value * 100),
      costBasisMinor: input.cost_basis_per_unit == null ? null : Math.round(input.cost_basis_per_unit * 100),
      currency: input.currency ?? "INR",
      tags: (input.tags ?? []).join(","),
      allocationPurpose: input.allocation_purpose ?? (input.goal_id ? "goal" : "general"),
      now,
    },
  );

  if (input.goal_id) {
    conn.query(
      `MATCH (u:User {user_id: $userId})-[:HAS_GOAL]->(g:Goal {goal_id: $goalId})
       MATCH (u)-[:TRACKS]->(a:Asset {asset_id: $assetId})
       MERGE (a)-[:SUPPORTS_GOAL]->(g)`,
      { userId: input.user_id, goalId: input.goal_id, assetId: input.asset_id },
    );
  }

  if (input.purpose?.trim()) {
    savePlanningNote(conn, {
      user_id: input.user_id,
      title: `Why ${input.name} matters`,
      content: input.purpose.trim(),
      asset_id: input.asset_id,
      goal_id: input.goal_id,
    });
  }
}

export function savePlanningNote(conn: Connection, input: {
  user_id: string;
  title: string;
  content: string;
  asset_id?: string;
  goal_id?: string;
}): string {
  const noteId = `note-${randomUUID()}`;
  const now = new Date().toISOString();
  conn.query(
    `MERGE (u:User {user_id: $userId})
     ON CREATE SET u.name = $userId, u.created_at = $now
     CREATE (n:PlanningNote {note_id: $noteId, user_id: $userId, title: $title,
                             content: $content, created_at: $now, source: 'user_entered'})
     CREATE (u)-[:SAVED_NOTE]->(n)`,
    { userId: input.user_id, noteId, title: input.title, content: input.content, now },
  );
  if (input.asset_id) {
    conn.query(
      `MATCH (n:PlanningNote {note_id: $noteId})
       MATCH (a:Asset {asset_id: $assetId})
       CREATE (n)-[:ABOUT_ASSET]->(a)`,
      { noteId, assetId: input.asset_id },
    );
  }
  if (input.goal_id) {
    conn.query(
      `MATCH (n:PlanningNote {note_id: $noteId})
       MATCH (g:Goal {goal_id: $goalId, user_id: $userId})
       CREATE (n)-[:ABOUT_GOAL]->(g)`,
      { noteId, goalId: input.goal_id, userId: input.user_id },
    );
  }
  return noteId;
}

export function listPreferences(conn: Connection, userId: string): PreferenceNode[] {
  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[:HAS_PREFERENCE]->(p:Preference)
     RETURN p.preference_id AS preference_id,
            p.user_id AS user_id,
            p.category AS category,
            p.description AS description,
            p.value AS value,
            p.created_at AS created_at,
            p.updated_at AS updated_at
     ORDER BY p.created_at DESC`,
    { userId }
  );
  return res.rows as unknown as PreferenceNode[];
}

export function deletePreference(
  conn: Connection,
  userId: string,
  preferenceId: string
): boolean {
  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[:HAS_PREFERENCE]->(p:Preference {preference_id: $preferenceId})
     DETACH DELETE p
     RETURN count(*) AS deleted_count`,
    { userId, preferenceId }
  );
  return Number(res.rows[0]?.deleted_count ?? 0) > 0;
}

export function upsertPortfolioSnapshot(
  conn: Connection,
  input: UpsertSnapshotInput
): void {
  const now = new Date().toISOString();
  conn.query(
    `MERGE (u:User {user_id: $userId})
     ON CREATE SET u.name = $userId, u.created_at = $now
     MERGE (s:PortfolioSnapshot {snapshot_id: $snapshotId})
     ON CREATE SET
       s.user_id = $userId,
       s.snapshot_date = $snapshotDate,
       s.currency = $currency,
       s.source = $source,
       s.created_at = $now
     ON MATCH SET
       s.snapshot_date = $snapshotDate,
       s.currency = $currency,
       s.source = $source
     REMOVE s.total_value`,
    {
      userId: input.user_id,
      snapshotId: input.snapshot_id,
      snapshotDate: input.snapshot_date,
      currency: input.currency,
      source: input.source,
      now,
    }
  );

  for (const obs of input.asset_observations ?? []) {
    conn.query(
      `MATCH (a:Asset {asset_id: $assetId})
       MATCH (s:PortfolioSnapshot {user_id: $userId, snapshot_id: $snapshotId})
       MERGE (a)-[r:OBSERVED_IN]->(s)
       SET r.value_minor = $valueMinor,
           r.quantity_e8 = $quantityE8,
           r.unit_value_minor = $unitValueMinor,
           r.cost_basis_minor = $costBasisMinor,
           r.currency = $currency
       REMOVE r.value, r.allocation_pct`,
      {
        userId: input.user_id,
        snapshotId: input.snapshot_id,
        assetId: obs.asset_id,
        valueMinor: Math.round(obs.value * 100),
        quantityE8: obs.quantity == null ? null : Math.round(obs.quantity * 100_000_000),
        unitValueMinor: obs.unit_value == null ? null : Math.round(obs.unit_value * 100),
        costBasisMinor: obs.cost_basis_per_unit == null ? null : Math.round(obs.cost_basis_per_unit * 100),
        currency: input.currency,
      }
    );
  }

  for (const assetId of input.asset_ids ?? []) {
    conn.query(
      `MATCH (a:Asset {asset_id: $assetId})
       MATCH (s:PortfolioSnapshot {user_id: $userId, snapshot_id: $snapshotId})
       MERGE (a)-[:OBSERVED_IN]->(s)`,
      { userId: input.user_id, snapshotId: input.snapshot_id, assetId }
    );
  }
}

export function listPortfolioSnapshots(
  conn: Connection,
  userId: string
): PortfolioSnapshotNode[] {
  const res = conn.query(
    `MATCH (s:PortfolioSnapshot {user_id: $userId})
     OPTIONAL MATCH (:Asset)-[obs:OBSERVED_IN]->(s)
     RETURN s.snapshot_id AS snapshot_id,
            s.user_id AS user_id,
            s.snapshot_date AS snapshot_date,
            sum(obs.value_minor) / 100 AS total_value,
            s.currency AS currency,
            s.source AS source,
            s.created_at AS created_at
     ORDER BY s.snapshot_date DESC`,
    { userId }
  );
  return res.rows as unknown as PortfolioSnapshotNode[];
}

export function recordDecision(conn: Connection, input: RecordDecisionInput): void {
  const now = new Date().toISOString();

  conn.query(
    `MERGE (u:User {user_id: $userId})
     ON CREATE SET u.name = $userId, u.created_at = $now
     MERGE (d:Decision {decision_id: $decisionId})
     ON CREATE SET
       d.user_id = $userId,
       d.description = $description,
       d.reasoning = $reasoning,
       d.amount_minor = $amountMinor,
       d.currency = $currency,
       d.decision_date = $decisionDate,
       d.source = $source,
       d.confirmation_status = $confirmationStatus,
       d.created_at = $now,
       d.updated_at = $now
     ON MATCH SET
       d.description = $description,
       d.reasoning = $reasoning,
        d.amount_minor = $amountMinor,
       d.currency = $currency,
       d.decision_date = $decisionDate,
       d.source = $source,
       d.confirmation_status = $confirmationStatus,
       d.updated_at = $now
      REMOVE d.amount
     MERGE (u)-[:MADE_DECISION]->(d)`,
    {
      userId: input.user_id,
      decisionId: input.decision_id,
      description: input.description,
      reasoning: input.reasoning,
      amount: input.amount,
      amountMinor: Math.round(input.amount * 100),
      currency: input.currency,
      decisionDate: input.decision_date,
      source: input.source,
      confirmationStatus: input.confirmation_status,
      now,
    }
  );

  if (input.goal_id) {
    conn.query(
      `MATCH (u:User {user_id: $userId})-[:HAS_GOAL]->(g:Goal {goal_id: $goalId})
       MATCH (u)-[:MADE_DECISION]->(d:Decision {decision_id: $decisionId})
       MERGE (d)-[:MOTIVATED_BY]->(g)`,
      { userId: input.user_id, goalId: input.goal_id, decisionId: input.decision_id }
    );
  }

  for (const prefId of input.preference_ids ?? []) {
    conn.query(
      `MATCH (u:User {user_id: $userId})-[:HAS_PREFERENCE]->(p:Preference {preference_id: $prefId})
       MATCH (u)-[:MADE_DECISION]->(d:Decision {decision_id: $decisionId})
       MERGE (d)-[:INFLUENCED_BY]->(p)`,
      { userId: input.user_id, prefId, decisionId: input.decision_id }
    );
  }

  if (input.supersedes_decision_id) {
    conn.query(
      `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(newer:Decision {decision_id: $decisionId})
       MATCH (u)-[:MADE_DECISION]->(older:Decision {decision_id: $olderId})
       MERGE (newer)-[:REVISES]->(older)`,
      {
        userId: input.user_id,
        decisionId: input.decision_id,
        olderId: input.supersedes_decision_id,
      }
    );
  }

  if (input.asset) {
    conn.query(
      `MATCH (d:Decision {decision_id: $decisionId, user_id: $userId})
       MERGE (a:Asset {asset_id: $assetId})
       ON CREATE SET
         a.symbol = $symbol,
         a.name = $name,
         a.asset_type = $assetType,
         a.description = $description
       MERGE (d)-[r:INVOLVES]->(a)
       SET r.action = $action, r.amount_minor = $amountMinor
       REMOVE r.amount`,
      {
        userId: input.user_id,
        decisionId: input.decision_id,
        assetId: input.asset.asset_id,
        symbol: input.asset.symbol,
        name: input.asset.name,
        assetType: input.asset.asset_type,
        description: input.asset.description ?? "",
        action: "buy",
        amountMinor: Math.round(input.amount * 100),
      }
    );
  }

  if (input.evidence) {
    conn.query(
      `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision {decision_id: $decisionId})
       MERGE (e:Evidence {evidence_id: $evidenceId})
       ON CREATE SET
         e.user_id = $userId,
         e.evidence_type = $evidenceType,
         e.content = $content,
         e.source = $source,
         e.created_at = $now
       MERGE (d)-[:SUPPORTED_BY]->(e)`,
      {
        userId: input.user_id,
        decisionId: input.decision_id,
        evidenceId: input.evidence.evidence_id,
        evidenceType: input.evidence.evidence_type,
        content: input.evidence.content,
        source: input.evidence.source,
        now,
      }
    );
  }
}

export function updateDecision(
  conn: Connection,
  userId: string,
  decisionId: string,
  patch: {
    description?: string;
    reasoning?: string;
    amount?: number;
    currency?: string;
    decision_date?: string;
    confirmation_status?: ConfirmationStatus;
  }
): DecisionWithContext | null {
  const existing = listDecisionsWithContext(conn, userId).find(
    (d) => d.decision.decision_id === decisionId
  );
  if (!existing) return null;

  const now = new Date().toISOString();
  conn.query(
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision {decision_id: $decisionId})
     SET d.description = $description,
         d.reasoning = $reasoning,
         d.amount_minor = $amountMinor,
         d.currency = $currency,
         d.decision_date = $decisionDate,
         d.confirmation_status = $confirmationStatus,
         d.updated_at = $now
     REMOVE d.amount`,

    {
      userId,
      decisionId,
      description: patch.description ?? existing.decision.description,
      reasoning: patch.reasoning ?? existing.decision.reasoning,
      amount: patch.amount ?? existing.decision.amount,
      amountMinor: Math.round((patch.amount ?? existing.decision.amount) * 100),
      currency: patch.currency ?? existing.decision.currency,
      decisionDate: patch.decision_date ?? existing.decision.decision_date,
      confirmationStatus:
        patch.confirmation_status ?? existing.decision.confirmation_status,
      now,
    }
  );

  return (
    listDecisionsWithContext(conn, userId).find(
      (d) => d.decision.decision_id === decisionId
    ) ?? null
  );
}

export function listDecisionsWithContext(
  conn: Connection,
  userId: string
): DecisionWithContext[] {
  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)
     OPTIONAL MATCH (d)-[:MOTIVATED_BY]->(g:Goal)
     OPTIONAL MATCH (d)-[:INVOLVES]->(a:Asset)
     OPTIONAL MATCH (d)-[:REVISES]->(prev:Decision)
     OPTIONAL MATCH (d)-[:INFLUENCED_BY]->(p:Preference)
     WITH d, g, a, prev,
          collect(DISTINCT CASE WHEN p IS NOT NULL THEN {
            preference_id: p.preference_id,
            category: p.category,
            value: p.value,
            description: p.description
          } END) AS preference_list
     OPTIONAL MATCH (d)-[:SUPPORTED_BY]->(e:Evidence)
     RETURN d.decision_id AS decision_id,
            d.user_id AS user_id,
            d.description AS description,
            d.reasoning AS reasoning,
            d.amount_minor / 100 AS amount,
            d.currency AS currency,
            d.decision_date AS decision_date,
            d.source AS source,
            d.confirmation_status AS confirmation_status,
            d.created_at AS created_at,
            d.updated_at AS updated_at,
            g.goal_id AS goal_id,
            g.title AS goal_title,
            g.status AS goal_status,
            a.asset_id AS asset_id,
            a.symbol AS asset_symbol,
            a.name AS asset_name,
            a.asset_type AS asset_type,
            prev.decision_id AS supersedes_decision_id,
            preference_list,
            collect(DISTINCT CASE WHEN e IS NOT NULL THEN {
              evidence_id: e.evidence_id,
              content: e.content,
              source: e.source,
              evidence_type: e.evidence_type
            } END) AS evidence_list
     ORDER BY d.decision_date DESC LIMIT 250`,
    { userId }
  );

  return res.rows.map((row) => ({
    decision: {
      decision_id: String(row.decision_id),
      user_id: String(row.user_id),
      description: String(row.description),
      reasoning: String(row.reasoning),
      amount: Number(row.amount),
      currency: String(row.currency),
      decision_date: String(row.decision_date),
      source: String(row.source),
      confirmation_status: row.confirmation_status as ConfirmationStatus,
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    },
    goal: row.goal_id
      ? {
          goal_id: String(row.goal_id),
          title: String(row.goal_title),
          status: row.goal_status as GoalStatus,
        }
      : null,
    asset: row.asset_id
      ? {
          asset_id: String(row.asset_id),
          symbol: String(row.asset_symbol),
          name: String(row.asset_name),
          asset_type: String(row.asset_type),
        }
      : null,
    preferences: Array.isArray(row.preference_list)
      ? (row.preference_list.filter(Boolean) as DecisionWithContext["preferences"])
      : [],
    evidence: Array.isArray(row.evidence_list)
      ? (row.evidence_list.filter(Boolean) as DecisionWithContext["evidence"])
      : [],
    supersedes_decision_id: row.supersedes_decision_id
      ? String(row.supersedes_decision_id)
      : null,
  }));
}

export function deleteDecision(
  conn: Connection,
  userId: string,
  decisionId: string
): boolean {
  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision {decision_id: $decisionId})
     DETACH DELETE d
     RETURN count(*) AS deleted_count`,
    { userId, decisionId }
  );
  const count = Number(res.rows[0]?.deleted_count ?? 0);
  return count > 0;
}

function extractNodeId(props: Record<string, unknown>): string {
  return String(
    props.goal_id ??
      props.decision_id ??
      props.evidence_id ??
      props.asset_id ??
      props.preference_id ??
      props.snapshot_id ??
      props.event_id ??
      props.note_id ??
      props.user_id ??
      ""
  );
}

function extractNodeLabel(props: Record<string, unknown>, fallback: string): string {
  for (const value of [
    props.title,
    props.event_title,
    props.name,
    props.symbol,
    props.category,
    props.description,
    props.value,
    props.snapshot_date,
    props.content,
  ]) {
    if (value !== null && value !== undefined && String(value).trim()) return String(value);
  }
  return fallback;
}

export function getGraphForUser(conn: Connection, userId: string): GraphViewData {
  const nodesMap = new Map<string, GraphNodeDTO>();
  const edges: GraphEdgeDTO[] = [];
  const edgeKeys = new Set<string>();

  const addEdge = (source: string, target: string, type: string, properties: Record<string, unknown> = {}) => {
    const key = `${source}->${type}->${target}`;
    if (!edgeKeys.has(key)) {
      edgeKeys.add(key);
      edges.push({ source, target, type, properties });
    }
  };

  // User -> primary nodes
  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[r]->(n)
     RETURN u.user_id AS uid, u.name AS uname, properties(u) AS uProps, type(r) AS relType, properties(r) AS rProps, labels(n) AS nLabels, properties(n) AS nProps`,
    { userId }
  );

  for (const row of res.rows) {
    const uid = String(row.uid);
    if (!nodesMap.has(uid)) {
      nodesMap.set(uid, {
        id: uid,
        label: String(row.uname ?? uid),
        type: "User",
        properties: (row.uProps ?? { user_id: uid, name: row.uname }) as Record<string, unknown>,
      });
    }

    const props = (row.nProps ?? {}) as Record<string, unknown>;
    const labels = (row.nLabels ?? []) as string[];
    const nodeType = (labels[0] ?? "Goal") as GraphNodeDTO["type"];
    const targetId = extractNodeId(props);
    if (!targetId) continue;

    if (!nodesMap.has(targetId)) {
      nodesMap.set(targetId, {
        id: targetId,
        label: extractNodeLabel(props, targetId),
        type: nodeType,
        properties: props,
      });
    }

    addEdge(uid, targetId, String(row.relType), (row.rProps ?? {}) as Record<string, unknown>);
  }

  const trackedGoalRows = conn.query(
    `MATCH (:User {user_id: $userId})-[:TRACKS]->(a:Asset)-[r:SUPPORTS_GOAL]->(g:Goal {user_id: $userId})
     RETURN properties(a) AS aProps, properties(g) AS gProps, properties(r) AS rProps`,
    { userId },
  );
  for (const row of trackedGoalRows.rows) {
    const asset = (row.aProps ?? {}) as Record<string, unknown>;
    const goal = (row.gProps ?? {}) as Record<string, unknown>;
    const assetId = extractNodeId(asset);
    const goalId = extractNodeId(goal);
    if (!assetId || !goalId) continue;
    if (!nodesMap.has(assetId)) nodesMap.set(assetId, { id: assetId, label: extractNodeLabel(asset, assetId), type: "Asset", properties: asset });
    if (!nodesMap.has(goalId)) nodesMap.set(goalId, { id: goalId, label: extractNodeLabel(goal, goalId), type: "Goal", properties: goal });
    addEdge(assetId, goalId, "SUPPORTS_GOAL", (row.rProps ?? {}) as Record<string, unknown>);
  }

  const noteEdges = conn.query(
    `MATCH (:User {user_id: $userId})-[:SAVED_NOTE]->(n:PlanningNote)-[r]->(target)
     RETURN n.note_id AS noteId, type(r) AS relType, properties(r) AS rProps,
            labels(target) AS targetLabels, properties(target) AS targetProps`,
    { userId },
  );
  for (const row of noteEdges.rows) {
    const props = (row.targetProps ?? {}) as Record<string, unknown>;
    const labels = (row.targetLabels ?? []) as string[];
    const targetId = extractNodeId(props);
    const noteId = String(row.noteId ?? "");
    if (!noteId || !targetId) continue;
    if (!nodesMap.has(targetId)) {
      nodesMap.set(targetId, {
        id: targetId,
        label: extractNodeLabel(props, targetId),
        type: (labels[0] ?? "Goal") as GraphNodeDTO["type"],
        properties: props,
      });
    }
    addEdge(noteId, targetId, String(row.relType), (row.rProps ?? {}) as Record<string, unknown>);
  }

  // Goal-scoped preferences make it possible to explain different risk choices
  // for separate goals without treating the investor as having one global risk level.
  const preferenceGoalRows = conn.query(
    `MATCH (u:User {user_id: $userId})-[:HAS_PREFERENCE]->(p:Preference)-[r:APPLIES_TO]->(g:Goal)<-[:HAS_GOAL]-(u)
     RETURN properties(p) AS pProps, properties(g) AS gProps, properties(r) AS rProps`,
    { userId },
  );
  for (const row of preferenceGoalRows.rows) {
    const preference = (row.pProps ?? {}) as Record<string, unknown>;
    const goal = (row.gProps ?? {}) as Record<string, unknown>;
    const preferenceId = extractNodeId(preference);
    const goalId = extractNodeId(goal);
    if (!preferenceId || !goalId) continue;
    if (!nodesMap.has(preferenceId)) {
      nodesMap.set(preferenceId, {
        id: preferenceId,
        label: extractNodeLabel(preference, preferenceId),
        type: "Preference",
        properties: preference,
      });
    }
    if (!nodesMap.has(goalId)) {
      nodesMap.set(goalId, {
        id: goalId,
        label: extractNodeLabel(goal, goalId),
        type: "Goal",
        properties: goal,
      });
    }
    addEdge(preferenceId, goalId, "APPLIES_TO", (row.rProps ?? {}) as Record<string, unknown>);
  }

  // Decision -> Goal / Asset / Preference / Evidence / Decision
  const dRes = conn.query(
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[r]->(m)
     RETURN d.decision_id AS did, type(r) AS relType, properties(r) AS rProps, labels(m) AS mLabels, properties(m) AS mProps`,
    { userId }
  );

  for (const row of dRes.rows) {
    const did = String(row.did);
    const props = (row.mProps ?? {}) as Record<string, unknown>;
    const labels = (row.mLabels ?? []) as string[];
    const nodeType = (labels[0] ?? "Asset") as GraphNodeDTO["type"];
    const targetId = extractNodeId(props);
    if (!targetId) continue;

    if (!nodesMap.has(targetId)) {
      nodesMap.set(targetId, {
        id: targetId,
        label: extractNodeLabel(props, targetId),
        type: nodeType,
        properties: props,
      });
    }

    addEdge(did, targetId, String(row.relType), (row.rProps ?? {}) as Record<string, unknown>);
  }

  // Asset -> OBSERVED_IN -> PortfolioSnapshot
  const snapshotTotals = new Map<string, number>();
  const totalRows = conn.query(
    `MATCH (s:PortfolioSnapshot {user_id: $userId})
     OPTIONAL MATCH (:Asset)-[obs:OBSERVED_IN]->(s)
     RETURN s.snapshot_id AS sid, sum(obs.value_minor) AS totalMinor`,
    { userId },
  );
  for (const row of totalRows.rows) snapshotTotals.set(String(row.sid), Number(row.totalMinor ?? 0));
  const sRes = conn.query(
    `MATCH (s:PortfolioSnapshot {user_id: $userId})
     WITH s ORDER BY s.snapshot_date DESC LIMIT 252
     OPTIONAL MATCH (a:Asset)-[r:OBSERVED_IN]->(s)
     RETURN properties(a) AS aProps, labels(a) AS aLabels,
            properties(s) AS sProps, s.snapshot_id AS sid, properties(r) AS rProps`,
    { userId }
  );

  for (const row of sRes.rows) {
    const props = (row.aProps ?? {}) as Record<string, unknown>;
    const labels = (row.aLabels ?? []) as string[];
    const assetId = extractNodeId(props);
    const sid = String(row.sid);
    if (!sid) continue;
    const snapshotProps: Record<string, unknown> = {
      ...((row.sProps ?? {}) as Record<string, unknown>),
      total_value: Number(snapshotTotals.get(sid) ?? 0) / 100,
    };
    if (!nodesMap.has(sid)) {
      nodesMap.set(sid, {
        id: sid,
        label: String(snapshotProps.snapshot_date ?? "Portfolio snapshot"),
        type: "PortfolioSnapshot",
        properties: snapshotProps,
      });
    }
    if (!assetId) continue;

    if (!nodesMap.has(assetId)) {
      nodesMap.set(assetId, {
        id: assetId,
        label: extractNodeLabel(props, assetId),
        type: (labels[0] ?? "Asset") as GraphNodeDTO["type"],
        properties: props,
      });
    }

    addEdge(assetId, sid, "OBSERVED_IN", (row.rProps ?? {}) as Record<string, unknown>);
  }


  // User -> lived timeline events and their directly connected graph entities.
  const eventRows = conn.query(
    `MATCH (u:User {user_id: $userId})-[r]->(e:PortfolioEvent)
     RETURN u.user_id AS uid, u.name AS uname, properties(u) AS uProps, type(r) AS relType, properties(r) AS rProps,
            properties(e) AS eProps` ,
    { userId },
  );
  for (const row of eventRows.rows) {
    const props = (row.eProps ?? {}) as Record<string, unknown>;
    const eventId = extractNodeId(props);
    if (!eventId) continue;
    if (!nodesMap.has(eventId)) {
      nodesMap.set(eventId, {
        id: eventId,
        label: String(props.title ?? eventId),
        type: "PortfolioEvent",
        properties: props,
      });
    }
    const userId = String(row.uid);
    if (!nodesMap.has(userId)) {
      nodesMap.set(userId, {
        id: userId,
        label: String(row.uname ?? userId),
        type: "User",
        properties: (row.uProps ?? { user_id: userId, name: row.uname }) as Record<string, unknown>,
      });
    }
    addEdge(userId, eventId, String(row.relType), (row.rProps ?? {}) as Record<string, unknown>);
  }

  const eventEdges = conn.query(
    `MATCH (u:User {user_id: $userId})-[:EXPERIENCED]->(e:PortfolioEvent)-[r]->(n)
     RETURN e.event_id AS eventId, type(r) AS relType, properties(r) AS rProps,
            labels(n) AS nLabels, properties(n) AS nProps`,
    { userId },
  );
  for (const row of eventEdges.rows) {
    const props = (row.nProps ?? {}) as Record<string, unknown>;
    const labels = (row.nLabels ?? []) as string[];
    const nodeType = (labels[0] ?? "Goal") as GraphNodeDTO["type"];
    const targetId = extractNodeId(props);
    const eventId = String(row.eventId ?? "");
    if (!eventId || !targetId) continue;
    if (!nodesMap.has(targetId)) {
      nodesMap.set(targetId, {
        id: targetId,
        label: extractNodeLabel(props, targetId),
        type: nodeType,
        properties: props,
      });
    }
    addEdge(eventId, targetId, String(row.relType), (row.rProps ?? {}) as Record<string, unknown>);
  }

  return {
    nodes: Array.from(nodesMap.values()),
    edges,
  };
}

/**
 * Multi-hop Cypher traversal:
 * (User)-[:HAS_GOAL]->(Goal)<-[:MOTIVATED_BY]-(Decision)-[:INVESTED_IN]->(Asset)
 * Also checks if any Decision was superseded by a newer Decision.
 */
export function getGoalImpactGraph(
  conn: Connection,
  userId: string,
  goalFilter?: string
): GoalImpactResult[] {
  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[:HAS_GOAL]->(g:Goal)
     OPTIONAL MATCH (u)-[:MADE_DECISION]->(d:Decision)-[:MOTIVATED_BY]->(g)
     OPTIONAL MATCH (d)-[:INVOLVES]->(a:Asset)
     OPTIONAL MATCH (newer:Decision)-[:REVISES]->(d)
     RETURN g.goal_id AS goal_id,
            g.title AS goal_title,
            g.target_amount AS target_amount,
            g.target_date AS target_date,
            g.status AS goal_status,
            d.decision_id AS decision_id,
            d.description AS description,
            d.reasoning AS reasoning,
            d.amount_minor / 100 AS amount,
            d.currency AS currency,
            d.decision_date AS decision_date,
            d.confirmation_status AS confirmation_status,
            newer.decision_id AS superseded_by,
            a.asset_id AS asset_id,
            a.symbol AS asset_symbol,
            a.name AS asset_name
     ORDER BY g.title ASC, d.decision_date DESC`,
    { userId }
  );

  const byGoal = new Map<string, GoalImpactResult>();
  const needle = goalFilter?.trim().toLowerCase();

  for (const row of res.rows) {
    const goalId = String(row.goal_id);
    const goalTitle = String(row.goal_title);
    if (
      needle &&
      !goalId.toLowerCase().includes(needle) &&
      !goalTitle.toLowerCase().includes(needle)
    ) {
      continue;
    }

    if (!byGoal.has(goalId)) {
      byGoal.set(goalId, {
        goal: {
          goal_id: goalId,
          title: goalTitle,
          target_amount: Number(row.target_amount),
          target_date: String(row.target_date),
          status: row.goal_status as GoalStatus,
        },
        decisions: [],
        total_allocated: 0,
      });
    }

    const entry = byGoal.get(goalId)!;
    if (row.decision_id) {
      const amount = Number(row.amount ?? 0);
      const supersededBy = row.superseded_by ? String(row.superseded_by) : null;
      entry.decisions.push({
        decision_id: String(row.decision_id),
        description: String(row.description),
        reasoning: String(row.reasoning),
        amount,
        currency: String(row.currency ?? "INR"),
        decision_date: String(row.decision_date),
        confirmation_status: row.confirmation_status as ConfirmationStatus,
        superseded_by: supersededBy,
        asset: row.asset_id
          ? {
              asset_id: String(row.asset_id),
              symbol: String(row.asset_symbol),
              name: String(row.asset_name),
            }
          : null,
      });
      if (!supersededBy) {
        entry.total_allocated += amount;
      }
    }
  }

  return Array.from(byGoal.values());
}

/**
 * Multi-hop Cypher traversal:
 * (newer:Decision)-[:SUPERSEDES]->(older:Decision) with connected Assets & Goal.
 */
export function getDecisionEvolutionChain(
  conn: Connection,
  userId: string
): DecisionEvolutionLink[] {
  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(newer:Decision)-[:REVISES]->(older:Decision)
     OPTIONAL MATCH (newer)-[:MOTIVATED_BY]->(g:Goal)
     OPTIONAL MATCH (newer)-[:INVOLVES]->(na:Asset)
     OPTIONAL MATCH (older)-[:INVOLVES]->(oa:Asset)
     RETURN newer.decision_id AS newer_decision_id,
            newer.description AS newer_description,
            newer.reasoning AS newer_reasoning,
            newer.decision_date AS newer_date,
            na.symbol AS newer_asset_symbol,
            older.decision_id AS older_decision_id,
            older.description AS older_description,
            older.reasoning AS older_reasoning,
            older.decision_date AS older_date,
            oa.symbol AS older_asset_symbol,
            g.title AS goal_title
     ORDER BY newer.decision_date DESC`,
    { userId }
  );

  return res.rows.map((row) => ({
    newer_decision_id: String(row.newer_decision_id),
    newer_description: String(row.newer_description),
    newer_reasoning: String(row.newer_reasoning),
    newer_date: String(row.newer_date),
    newer_asset_symbol: row.newer_asset_symbol ? String(row.newer_asset_symbol) : null,
    older_decision_id: String(row.older_decision_id),
    older_description: String(row.older_description),
    older_reasoning: String(row.older_reasoning),
    older_date: String(row.older_date),
    older_asset_symbol: row.older_asset_symbol ? String(row.older_asset_symbol) : null,
    goal_title: row.goal_title ? String(row.goal_title) : null,
  }));
}

/**
 * Multi-hop Cypher traversal:
 * (Preference)<-[:INFLUENCED_BY]-(Decision)-[:MOTIVATED_BY]->(Goal)
 */
export function getPreferenceInfluence(
  conn: Connection,
  userId: string
): PreferenceInfluenceResult[] {
  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[:HAS_PREFERENCE]->(p:Preference)
     OPTIONAL MATCH (u)-[:MADE_DECISION]->(d:Decision)-[:INFLUENCED_BY]->(p)
     OPTIONAL MATCH (d)-[:MOTIVATED_BY]->(g:Goal)
     RETURN p.preference_id AS preference_id,
            p.category AS category,
            p.value AS value,
            p.description AS description,
            d.decision_id AS decision_id,
            d.description AS decision_description,
            g.title AS goal_title
     ORDER BY p.category ASC`,
    { userId }
  );

  const byPref = new Map<string, PreferenceInfluenceResult>();
  for (const row of res.rows) {
    const pid = String(row.preference_id);
    if (!byPref.has(pid)) {
      byPref.set(pid, {
        preference_id: pid,
        category: String(row.category),
        value: String(row.value),
        description: String(row.description ?? ""),
        decision_count: 0,
        decisions: [],
      });
    }
    const entry = byPref.get(pid)!;
    if (row.decision_id) {
      entry.decisions.push({
        decision_id: String(row.decision_id),
        description: String(row.decision_description),
        goal_title: row.goal_title ? String(row.goal_title) : null,
      });
      entry.decision_count = entry.decisions.length;
    }
  }

  return Array.from(byPref.values()).sort(
    (a, b) => b.decision_count - a.decision_count
  );
}

/**
 * Multi-hop Cypher traversal:
 * (Decision)-[:INVESTED_IN]->(Asset)-[obs:OBSERVED_IN]->(PortfolioSnapshot)
 */
export function getAssetTimeline(
  conn: Connection,
  userId: string,
  assetFilter?: string
): AssetTimelineResult[] {
  const decRes = conn.query(
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[:INVOLVES]->(a:Asset)
     OPTIONAL MATCH (d)-[:MOTIVATED_BY]->(g:Goal)
     RETURN a.asset_id AS asset_id,
            a.symbol AS symbol,
            a.name AS name,
            a.asset_type AS asset_type,
            d.decision_id AS decision_id,
            d.description AS description,
            d.reasoning AS reasoning,
            d.amount_minor / 100 AS amount,
            d.decision_date AS decision_date,
            g.title AS goal_title
     ORDER BY d.decision_date ASC`,
    { userId }
  );

  const snapRes = conn.query(
    `MATCH (s:PortfolioSnapshot {user_id: $userId})<-[obs:OBSERVED_IN]-(a:Asset)
     OPTIONAL MATCH (:Asset)-[allObs:OBSERVED_IN]->(s)
     WITH s, a, obs, sum(allObs.value_minor) AS total_value_minor
     RETURN a.asset_id AS asset_id,
            a.symbol AS symbol,
            a.name AS name,
            a.asset_type AS asset_type,
            s.snapshot_id AS snapshot_id,
            s.snapshot_date AS snapshot_date,
            total_value_minor AS total_value_minor,
            obs.value_minor AS asset_value_minor
     ORDER BY s.snapshot_date ASC`,
    { userId }
  );

  const byAsset = new Map<string, AssetTimelineResult>();
  const needle = assetFilter?.trim().toLowerCase();

  const ensureAsset = (row: Record<string, unknown>): AssetTimelineResult | null => {
    const assetId = String(row.asset_id);
    const symbol = String(row.symbol);
    const name = String(row.name);
    if (
      needle &&
      !assetId.toLowerCase().includes(needle) &&
      !symbol.toLowerCase().includes(needle) &&
      !name.toLowerCase().includes(needle)
    ) {
      return null;
    }
    if (!byAsset.has(assetId)) {
      byAsset.set(assetId, {
        asset: {
          asset_id: assetId,
          symbol,
          name,
          asset_type: String(row.asset_type),
        },
        decisions: [],
        snapshots: [],
      });
    }
    return byAsset.get(assetId)!;
  };

  for (const row of decRes.rows) {
    const entry = ensureAsset(row);
    if (!entry) continue;
    entry.decisions.push({
      decision_id: String(row.decision_id),
      description: String(row.description),
      reasoning: String(row.reasoning),
      amount: Number(row.amount),
      decision_date: String(row.decision_date),
      goal_title: row.goal_title ? String(row.goal_title) : null,
    });
  }

  for (const row of snapRes.rows) {
    const snapshotTotal = Number(row.total_value_minor ?? 0);
    const entry = ensureAsset(row);
    if (!entry) continue;
    entry.snapshots.push({
      snapshot_id: String(row.snapshot_id),
      snapshot_date: String(row.snapshot_date),
      value: Number(row.asset_value_minor ?? 0) / 100,
      allocation_pct: snapshotTotal ? (Number(row.asset_value_minor ?? 0) / snapshotTotal) * 100 : 0,
      total_portfolio_value: snapshotTotal / 100,
    });
  }

  return Array.from(byAsset.values());
}
