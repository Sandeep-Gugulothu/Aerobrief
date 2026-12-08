import type { Connection } from "@relate/relate";
import {
  deleteDecision,
  deleteGoal,
  deletePreference,
  listDecisionsWithContext,
  listGoals,
  listPortfolioSnapshots,
  listPreferences,
  recordDecision,
  updateDecision,
  updateGoal,
  upsertGoal,
  upsertPortfolioSnapshot,
  upsertPreference,
  upsertUser,
  type RecordDecisionInput,
  type UpsertGoalInput,
  type UpsertPreferenceInput,
  type UpsertSnapshotInput,
} from "@/src/relate/repository";
import type {
  ConfirmationStatus,
  DecisionWithContext,
  GoalNode,
  GoalStatus,
  PreferenceNode,
} from "@/src/relate/types";
import {
  validateDecisionViaCpp,
  validateGoalViaCpp,
  validatePreferenceViaCpp,
} from "./cpp-bridge";

export const DEFAULT_USER_ID = "sandeep-1";

export function resolveUserId(raw?: string | null): string {
  const cleaned = (raw ?? "").trim();
  if (!cleaned) return DEFAULT_USER_ID;
  // Restrict to safe identifier chars
  return cleaned.replace(/[^a-zA-Z0-9_-]/g, "") || DEFAULT_USER_ID;
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export interface CreateGoalRequest {
  user_id?: string;
  goal_id?: string;
  title: string;
  description?: string;
  target_amount: number;
  target_date: string;
  status?: GoalStatus;
}

export interface CreateDecisionRequest {
  user_id?: string;
  decision_id?: string;
  description: string;
  reasoning: string;
  amount: number;
  currency?: string;
  decision_date: string;
  source?: string;
  confirmation_status?: ConfirmationStatus;
  goal_id?: string;
  preference_ids?: string[];
  supersedes_decision_id?: string;
  asset?: {
    asset_id?: string;
    symbol: string;
    name: string;
    asset_type: string;
    description?: string;
  };
  evidence?: {
    evidence_id?: string;
    evidence_type?: string;
    content: string;
    source?: string;
  };
}

export interface CreatePreferenceRequest {
  user_id?: string;
  preference_id?: string;
  category: string;
  value: string;
  description?: string;
}

export interface PortfolioImportPayload {
  user?: { user_id?: string; name?: string };
  goals?: Array<{
    goal_id?: string;
    title: string;
    description?: string;
    target_amount: number;
    target_date: string;
    status?: GoalStatus;
  }>;
  preferences?: Array<{
    preference_id?: string;
    category: string;
    value: string;
    description?: string;
  }>;
  decisions?: Array<Omit<CreateDecisionRequest, "user_id">>;
  snapshots?: Array<{
    snapshot_id?: string;
    snapshot_date: string;
    total_value: number;
    currency?: string;
    source?: string;
    asset_ids?: string[];
  }>;
}

export function createGoalMemory(
  conn: Connection,
  req: CreateGoalRequest
): GoalNode {
  const userId = resolveUserId(req.user_id);
  const check = validateGoalViaCpp(
    userId,
    req.title ?? "",
    Number(req.target_amount),
    req.target_date ?? ""
  );
  if (!check.valid) {
    throw new ValidationError(check.error);
  }

  const goalId = req.goal_id?.trim() || check.id;
  const input: UpsertGoalInput = {
    goal_id: goalId,
    user_id: userId,
    title: req.title.trim(),
    description: (req.description ?? "").trim(),
    target_amount: Number(req.target_amount),
    target_date: req.target_date.trim(),
    status: req.status ?? "active",
  };

  upsertGoal(conn, input);
  const created = listGoals(conn, userId).find((g) => g.goal_id === goalId);
  if (!created) {
    throw new Error("Goal was persisted but could not be retrieved.");
  }
  return created;
}

export function updateGoalMemory(
  conn: Connection,
  userId: string,
  goalId: string,
  patch: Partial<Omit<CreateGoalRequest, "user_id" | "goal_id">>
): GoalNode | null {
  if (patch.target_amount !== undefined && !(Number(patch.target_amount) > 0)) {
    throw new ValidationError("Target amount must be greater than zero.");
  }
  return updateGoal(conn, resolveUserId(userId), goalId, patch);
}

export function deleteGoalMemory(
  conn: Connection,
  userId: string,
  goalId: string
): boolean {
  return deleteGoal(conn, resolveUserId(userId), goalId);
}

export function createDecisionMemory(
  conn: Connection,
  req: CreateDecisionRequest
): DecisionWithContext {
  const userId = resolveUserId(req.user_id);
  const check = validateDecisionViaCpp(
    userId,
    req.description ?? "",
    req.reasoning ?? "",
    Number(req.amount),
    req.decision_date ?? ""
  );
  if (!check.valid) {
    throw new ValidationError(check.error);
  }

  const decisionId = req.decision_id?.trim() || check.id;
  const input: RecordDecisionInput = {
    decision_id: decisionId,
    user_id: userId,
    description: req.description.trim(),
    reasoning: req.reasoning.trim(),
    amount: Number(req.amount),
    currency: (req.currency ?? "INR").trim().toUpperCase(),
    decision_date: req.decision_date.trim(),
    source: (req.source ?? "user_input").trim(),
    confirmation_status: req.confirmation_status ?? "confirmed",
    goal_id: req.goal_id?.trim() || undefined,
    preference_ids: req.preference_ids,
    supersedes_decision_id: req.supersedes_decision_id?.trim() || undefined,
    asset: req.asset
      ? {
          asset_id:
            req.asset.asset_id?.trim() ||
            `asset-${req.asset.symbol.trim().toLowerCase().replace(/[^a-z0-9]/g, "")}`,
          symbol: req.asset.symbol.trim().toUpperCase(),
          name: req.asset.name.trim(),
          asset_type: req.asset.asset_type.trim(),
          description: req.asset.description?.trim(),
        }
      : undefined,
    evidence: req.evidence?.content?.trim()
      ? {
          evidence_id:
            req.evidence.evidence_id?.trim() || `ev-${decisionId}`,
          evidence_type: (req.evidence.evidence_type ?? "note").trim(),
          content: req.evidence.content.trim(),
          source: (req.evidence.source ?? "user_note").trim(),
        }
      : undefined,
  };

  recordDecision(conn, input);
  const created = listDecisionsWithContext(conn, userId).find(
    (d) => d.decision.decision_id === decisionId
  );
  if (!created) {
    throw new Error("Decision was persisted but could not be retrieved.");
  }
  return created;
}

export function updateDecisionMemory(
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
  if (patch.amount !== undefined && !(Number(patch.amount) > 0)) {
    throw new ValidationError("Investment amount must be greater than zero.");
  }
  return updateDecision(conn, resolveUserId(userId), decisionId, patch);
}

export function deleteDecisionMemory(
  conn: Connection,
  userId: string,
  decisionId: string
): boolean {
  return deleteDecision(conn, resolveUserId(userId), decisionId);
}

export function createPreferenceMemory(
  conn: Connection,
  req: CreatePreferenceRequest
): PreferenceNode {
  const userId = resolveUserId(req.user_id);
  const check = validatePreferenceViaCpp(
    userId,
    req.category ?? "",
    req.value ?? ""
  );
  if (!check.valid) {
    throw new ValidationError(check.error);
  }

  const prefId = req.preference_id?.trim() || check.id;
  const input: UpsertPreferenceInput = {
    preference_id: prefId,
    user_id: userId,
    category: req.category.trim(),
    value: req.value.trim(),
    description: (req.description ?? "").trim(),
  };

  upsertPreference(conn, input);
  const created = listPreferences(conn, userId).find(
    (p) => p.preference_id === prefId
  );
  if (!created) {
    throw new Error("Preference was persisted but could not be retrieved.");
  }
  return created;
}

export function deletePreferenceMemory(
  conn: Connection,
  userId: string,
  preferenceId: string
): boolean {
  return deletePreference(conn, resolveUserId(userId), preferenceId);
}

export function importPortfolioJson(
  conn: Connection,
  payload: PortfolioImportPayload,
  fallbackUserId?: string
): {
  user_id: string;
  goals_imported: number;
  preferences_imported: number;
  decisions_imported: number;
  snapshots_imported: number;
} {
  if (!payload || typeof payload !== "object") {
    throw new ValidationError("Import payload must be a JSON object.");
  }

  const userId = resolveUserId(payload.user?.user_id ?? fallbackUserId);
  upsertUser(conn, userId, payload.user?.name?.trim() || userId);

  let goalsCount = 0;
  for (const g of payload.goals ?? []) {
    createGoalMemory(conn, { ...g, user_id: userId });
    goalsCount += 1;
  }

  let prefsCount = 0;
  for (const p of payload.preferences ?? []) {
    createPreferenceMemory(conn, { ...p, user_id: userId });
    prefsCount += 1;
  }

  let decisionsCount = 0;
  for (const d of payload.decisions ?? []) {
    createDecisionMemory(conn, { ...d, user_id: userId });
    decisionsCount += 1;
  }

  let snapshotsCount = 0;
  for (const s of payload.snapshots ?? []) {
    if (!s.snapshot_date || !(Number(s.total_value) >= 0)) {
      throw new ValidationError("Snapshot requires snapshot_date and non-negative total_value.");
    }
    const snapshotInput: UpsertSnapshotInput = {
      snapshot_id: s.snapshot_id?.trim() || `snap-${userId}-${s.snapshot_date}`,
      user_id: userId,
      snapshot_date: s.snapshot_date.trim(),
      total_value: Number(s.total_value),
      currency: (s.currency ?? "INR").trim().toUpperCase(),
      source: (s.source ?? "json_import").trim(),
      asset_ids: s.asset_ids,
    };
    upsertPortfolioSnapshot(conn, snapshotInput);
    snapshotsCount += 1;
  }

  return {
    user_id: userId,
    goals_imported: goalsCount,
    preferences_imported: prefsCount,
    decisions_imported: decisionsCount,
    snapshots_imported: snapshotsCount,
  };
}

export { listGoals, listDecisionsWithContext, listPreferences, listPortfolioSnapshots };
