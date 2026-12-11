import type { Connection } from "@relate/relate";

export interface GoalProgressRecord {
  id: string;
  title: string;
  target: number | null;
  targetDate: string | null;
  status: string;
  linkedAssets: string[];
  linkedValue: number | null;
  snapshotDate: string | null;
}

export function getGoalProgress(conn: Connection, userId: string): GoalProgressRecord[] {
  const latest = conn.query(
    `MATCH (s:PortfolioSnapshot {user_id: $userId})
     WITH s ORDER BY s.snapshot_date DESC LIMIT 1
     RETURN s.snapshot_id AS snapshot_id, s.snapshot_date AS snapshot_date`,
    { userId },
  ).rows[0];

  const goalRows = conn.query(
    `MATCH (u:User {user_id: $userId})-[:HAS_GOAL]->(g:Goal)
     RETURN g.goal_id AS goal_id,
            g.title AS title,
            g.target_amount AS target_amount,
            g.target_date AS target_date,
            g.status AS status
     ORDER BY g.created_at DESC`,
    { userId },
  ).rows;

  const directGoalAssets = conn.query(
    `MATCH (u:User {user_id: $userId})-[:TRACKS]->(a:Asset)-[:SUPPORTS_GOAL]->(g:Goal {user_id: $userId})
     RETURN g.goal_id AS goal_id, a.asset_id AS asset_id`,
    { userId },
  ).rows;

  const decisionGoalAssets = conn.query(
    `MATCH (u:User {user_id: $userId})-[:MADE_DECISION]->(d:Decision)-[:MOTIVATED_BY]->(g:Goal {user_id: $userId})
     MATCH (d)-[:INVOLVES]->(a:Asset)
     RETURN DISTINCT g.goal_id AS goal_id, a.asset_id AS asset_id`,
    { userId },
  ).rows;

  const currentAssets = latest ? conn.query(
    `MATCH (a:Asset)-[obs:OBSERVED_IN]->(s:PortfolioSnapshot {user_id: $userId, snapshot_id: $snapshotId})
     RETURN a.asset_id AS asset_id, a.name AS name, a.symbol AS symbol, obs.value_minor AS value_minor`,
    { userId, snapshotId: String(latest.snapshot_id) },
  ).rows : [];

  const currentValueByAsset = new Map(
    currentAssets.map((row) => [String(row.asset_id), Number(row.value_minor ?? 0) / 100]),
  );
  const currentNameByAsset = new Map(
    currentAssets.map((row) => [String(row.asset_id), String(row.name ?? row.symbol ?? "Asset")]),
  );
  const assetIdsByGoal = new Map<string, Set<string>>();

  for (const row of [...directGoalAssets, ...decisionGoalAssets]) {
    const goalId = String(row.goal_id ?? "");
    const assetId = String(row.asset_id ?? "");
    if (!goalId || !assetId) continue;
    const assetIds = assetIdsByGoal.get(goalId) ?? new Set<string>();
    assetIds.add(assetId);
    assetIdsByGoal.set(goalId, assetIds);
  }

  return goalRows.map((row) => {
    const assetIds = [...(assetIdsByGoal.get(String(row.goal_id)) ?? [])];
    return {
      id: String(row.goal_id ?? ""),
      title: String(row.title ?? "Untitled goal"),
      target: row.target_amount == null ? null : Number(row.target_amount),
      targetDate: row.target_date == null ? null : String(row.target_date),
      status: String(row.status ?? "active"),
      linkedAssets: assetIds.map((id) => currentNameByAsset.get(id) ?? id),
      linkedValue: latest
        ? assetIds.reduce((sum, id) => sum + (currentValueByAsset.get(id) ?? 0), 0)
        : null,
      snapshotDate: latest ? String(latest.snapshot_date ?? "") : null,
    };
  });
}
