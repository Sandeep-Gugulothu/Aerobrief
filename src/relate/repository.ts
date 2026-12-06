import type { Connection } from "@relate/relate";
import type {
  ConfirmationStatus,
  DecisionWithContext,
  GoalNode,
  GoalStatus,
  GraphEdgeDTO,
  GraphNodeDTO,
  GraphViewData,
} from "./types";

export interface UpsertGoalInput {
  goal_id: string;
  user_id: string;
  title: string;
  description: string;
  target_amount: number;
  target_date: string;
  status?: GoalStatus;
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
       g.status = $status,
       g.created_at = $now,
       g.updated_at = $now
     ON MATCH SET
       g.title = $title,
       g.description = $description,
       g.target_amount = $targetAmount,
       g.target_date = $targetDate,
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
      status: input.status ?? "active",
      now,
    }
  );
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
            g.status AS status,
            g.created_at AS created_at,
            g.updated_at AS updated_at
     ORDER BY g.created_at DESC`,
    { userId }
  );
  return res.rows as unknown as GoalNode[];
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
       d.amount = $amount,
       d.currency = $currency,
       d.decision_date = $decisionDate,
       d.source = $source,
       d.confirmation_status = $confirmationStatus,
       d.created_at = $now,
       d.updated_at = $now
     ON MATCH SET
       d.description = $description,
       d.reasoning = $reasoning,
       d.amount = $amount,
       d.currency = $currency,
       d.decision_date = $decisionDate,
       d.source = $source,
       d.confirmation_status = $confirmationStatus,
       d.updated_at = $now
     MERGE (u)-[:MADE_DECISION]->(d)`,
    {
      userId: input.user_id,
      decisionId: input.decision_id,
      description: input.description,
      reasoning: input.reasoning,
      amount: input.amount,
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

  if (input.asset) {
    conn.query(
      `MATCH (d:Decision {decision_id: $decisionId, user_id: $userId})
       MERGE (a:Asset {asset_id: $assetId})
       ON CREATE SET
         a.symbol = $symbol,
         a.name = $name,
         a.asset_type = $assetType,
         a.description = $description
       MERGE (d)-[:INVESTED_IN]->(a)`,
      {
        userId: input.user_id,
        decisionId: input.decision_id,
        assetId: input.asset.asset_id,
        symbol: input.asset.symbol,
        name: input.asset.name,
        assetType: input.asset.asset_type,
        description: input.asset.description ?? "",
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
       MERGE (u)-[:HAS_EVIDENCE]->(e)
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

export function listDecisionsWithContext(
  conn: Connection,
  userId: string
): DecisionWithContext[] {
  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)
     OPTIONAL MATCH (d)-[:MOTIVATED_BY]->(g:Goal)
     OPTIONAL MATCH (d)-[:INVESTED_IN]->(a:Asset)
     OPTIONAL MATCH (d)-[:SUPPORTED_BY]->(e:Evidence)
     RETURN d.decision_id AS decision_id,
            d.user_id AS user_id,
            d.description AS description,
            d.reasoning AS reasoning,
            d.amount AS amount,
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
            collect(DISTINCT CASE WHEN e IS NOT NULL THEN {
              evidence_id: e.evidence_id,
              content: e.content,
              source: e.source,
              evidence_type: e.evidence_type
            } END) AS evidence_list
     ORDER BY d.decision_date DESC`,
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
    evidence: Array.isArray(row.evidence_list)
      ? (row.evidence_list.filter(Boolean) as DecisionWithContext["evidence"])
      : [],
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

export function getGraphForUser(conn: Connection, userId: string): GraphViewData {
  const nodesMap = new Map<string, GraphNodeDTO>();
  const edges: GraphEdgeDTO[] = [];

  const res = conn.query(
    `MATCH (u:User {user_id: $userId})-[r]->(n)
     RETURN u.user_id AS uid, u.name AS uname, type(r) AS relType, labels(n) AS nLabels, properties(n) AS nProps`,
    { userId }
  );

  for (const row of res.rows) {
    const uid = String(row.uid);
    if (!nodesMap.has(uid)) {
      nodesMap.set(uid, {
        id: uid,
        label: String(row.uname ?? uid),
        type: "User",
        properties: { user_id: uid, name: row.uname },
      });
    }

    const props = (row.nProps ?? {}) as Record<string, unknown>;
    const labels = (row.nLabels ?? []) as string[];
    const nodeType = (labels[0] ?? "Goal") as GraphNodeDTO["type"];
    const targetId = String(
      props.goal_id ?? props.decision_id ?? props.evidence_id ?? props.asset_id ?? ""
    );
    if (!targetId) continue;

    if (!nodesMap.has(targetId)) {
      nodesMap.set(targetId, {
        id: targetId,
        label: String(props.title ?? props.description ?? props.name ?? props.content ?? targetId),
        type: nodeType,
        properties: props,
      });
    }

    edges.push({
      source: uid,
      target: targetId,
      type: String(row.relType),
    });
  }

  const dRes = conn.query(
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[r]->(m)
     RETURN d.decision_id AS did, type(r) AS relType, labels(m) AS mLabels, properties(m) AS mProps`,
    { userId }
  );

  for (const row of dRes.rows) {
    const did = String(row.did);
    const props = (row.mProps ?? {}) as Record<string, unknown>;
    const labels = (row.mLabels ?? []) as string[];
    const nodeType = (labels[0] ?? "Asset") as GraphNodeDTO["type"];
    const targetId = String(
      props.goal_id ?? props.asset_id ?? props.evidence_id ?? props.decision_id ?? ""
    );
    if (!targetId) continue;

    if (!nodesMap.has(targetId)) {
      nodesMap.set(targetId, {
        id: targetId,
        label: String(props.title ?? props.name ?? props.symbol ?? props.content ?? targetId),
        type: nodeType,
        properties: props,
      });
    }

    edges.push({
      source: did,
      target: targetId,
      type: String(row.relType),
    });
  }

  return {
    nodes: Array.from(nodesMap.values()),
    edges,
  };
}
