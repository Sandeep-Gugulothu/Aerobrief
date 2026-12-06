export type ConfirmationStatus = "confirmed" | "inferred";
export type GoalStatus = "active" | "completed" | "paused";

export interface GoalNode {
  goal_id: string;
  user_id: string;
  title: string;
  description: string;
  target_amount: number;
  target_date: string;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface AssetNode {
  asset_id: string;
  symbol: string;
  name: string;
  asset_type: string;
  description: string;
}

export interface EvidenceNode {
  evidence_id: string;
  user_id: string;
  evidence_type: string;
  content: string;
  source: string;
  created_at: string;
}

export interface DecisionNode {
  decision_id: string;
  user_id: string;
  description: string;
  reasoning: string;
  amount: number;
  currency: string;
  decision_date: string;
  source: string;
  confirmation_status: ConfirmationStatus;
  created_at: string;
  updated_at: string;
}

export interface DecisionWithContext {
  decision: DecisionNode;
  goal: Pick<GoalNode, "goal_id" | "title" | "status"> | null;
  asset: Pick<AssetNode, "asset_id" | "symbol" | "name" | "asset_type"> | null;
  evidence: Pick<EvidenceNode, "evidence_id" | "content" | "source" | "evidence_type">[];
}

export interface GraphNodeDTO {
  id: string;
  label: string;
  type: "User" | "Goal" | "Decision" | "Asset" | "Evidence" | "Preference" | "PortfolioSnapshot";
  properties: Record<string, unknown>;
}

export interface GraphEdgeDTO {
  source: string;
  target: string;
  type: string;
}

export interface GraphViewData {
  nodes: GraphNodeDTO[];
  edges: GraphEdgeDTO[];
}
