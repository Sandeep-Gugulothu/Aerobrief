export type ConfirmationStatus = "confirmed" | "inferred";
export type GoalStatus = "active" | "completed" | "paused";

export interface GoalNode {
  goal_id: string;
  user_id: string;
  title: string;
  description: string;
  target_amount: number | null;
  target_date: string | null;
  horizon_years?: number | null;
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

export interface PreferenceNode {
  preference_id: string;
  user_id: string;
  category: string;
  description: string;
  value: string;
  created_at: string;
  updated_at: string;
}

export interface PortfolioSnapshotNode {
  snapshot_id: string;
  user_id: string;
  snapshot_date: string;
  total_value: number;
  currency: string;
  source: string;
  created_at: string;
}

export interface SnapshotAssetObservation {
  asset_id: string;
  symbol: string;
  name: string;
  value: number;
  allocation_pct: number;
}

export interface GoalImpactResult {
  goal: Pick<GoalNode, "goal_id" | "title" | "target_amount" | "target_date" | "status">;
  decisions: Array<{
    decision_id: string;
    description: string;
    reasoning: string;
    amount: number;
    currency: string;
    decision_date: string;
    confirmation_status: ConfirmationStatus;
    superseded_by: string | null;
    asset: Pick<AssetNode, "asset_id" | "symbol" | "name"> | null;
  }>;
  total_allocated: number;
}

export interface DecisionEvolutionLink {
  newer_decision_id: string;
  newer_description: string;
  newer_reasoning: string;
  newer_date: string;
  newer_asset_symbol: string | null;
  older_decision_id: string;
  older_description: string;
  older_reasoning: string;
  older_date: string;
  older_asset_symbol: string | null;
  goal_title: string | null;
}

export interface PreferenceInfluenceResult {
  preference_id: string;
  category: string;
  value: string;
  description: string;
  decision_count: number;
  decisions: Array<{ decision_id: string; description: string; goal_title: string | null }>;
}

export interface AssetTimelineResult {
  asset: Pick<AssetNode, "asset_id" | "symbol" | "name" | "asset_type">;
  decisions: Array<{
    decision_id: string;
    description: string;
    reasoning: string;
    amount: number;
    decision_date: string;
    goal_title: string | null;
  }>;
  snapshots: Array<{
    snapshot_id: string;
    snapshot_date: string;
    value: number;
    allocation_pct: number;
    total_portfolio_value: number;
  }>;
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
  preferences: Pick<PreferenceNode, "preference_id" | "category" | "value" | "description">[];
  evidence: Pick<EvidenceNode, "evidence_id" | "content" | "source" | "evidence_type">[];
  supersedes_decision_id?: string | null;
}

export interface GraphNodeDTO {
  id: string;
  label: string;
  type: "User" | "Goal" | "Decision" | "Asset" | "Evidence" | "Preference" | "PortfolioSnapshot" | "PortfolioEvent" | "PlanningNote";
  properties: Record<string, unknown>;
}

export interface GraphEdgeDTO {
  source: string;
  target: string;
  type: string;
  properties?: Record<string, unknown>;
}

export interface GraphViewData {
  nodes: GraphNodeDTO[];
  edges: GraphEdgeDTO[];
}

export interface RankedMemoryDTO extends DecisionWithContext {
  relevance_score: number;
  matched_terms: string[];
}

export interface AdvisorAnswerDTO {
  answer: string;
  mode: "openai" | "gemini" | "cpp-fallback";
  engine: "cpp" | "ts-fallback";
  retrieval_intent?: string;
  retrieval_context?: string;
  prompt_used: string;
  supporting_memories: RankedMemoryDTO[];
}
