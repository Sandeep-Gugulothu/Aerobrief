import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getUserIdFromRequest, handleApiError, parseJsonBody, USER_ID_COOKIE } from "@/src/memory/http";
import { DEFAULT_USER_ID } from "@/src/memory/service";
import { checkpointRelate, getRelateConnection } from "@/src/relate/client";
import { savePlanningNote, saveTrackedAsset, upsertGoal, upsertPreference, upsertUser } from "@/src/relate/repository";
import { ValidationError } from "@/src/memory/service";

type OnboardingRecord = {
  kind: "profile" | "goal" | "asset" | "preference" | "note";
  user_id?: string;
  name?: string;
  title?: string;
  goal_id?: string | null;
  new_goal?: {
    title?: string;
    description?: string;
    target_amount?: number | string | null;
    target_date?: string;
  };
  description?: string;
  target_amount?: number | string | null;
  target_date?: string;
  preference_value?: string;
  preference_description?: string;
  symbol?: string;
  asset_type?: string;
  value?: number | string;
  quantity?: number | string;
  unit_value?: number | string;
  cost_basis_per_unit?: number | string;
  currency?: string;
  tags?: string;
  allocation_purpose?: string;
  as_of?: string;
  purpose?: string;
  category?: string;
  note?: string;
};

const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const allowedAssetTypes = new Set(["equity_etf", "crypto", "reit", "physical_real_estate", "land", "gold_etf", "physical_gold", "business", "debt_etf", "other"]);

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody<OnboardingRecord>(req);
    const userId = body.kind === "profile" ? DEFAULT_USER_ID : getUserIdFromRequest(req, body.user_id);
    const conn = getRelateConnection();
    if (body.kind === "profile") {
      const name = body.name?.trim() ?? "";
      if (!name) throw new ValidationError("Tell me what to call you first.");
      if (name.length > 80) throw new ValidationError("Keep your name under 80 characters.");
      upsertUser(conn, userId, name);
      checkpointRelate();
      const response = NextResponse.json({ record_id: userId, user_id: userId }, { status: 201 });
      response.cookies.set(USER_ID_COOKIE, userId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
      return response;
    }
    let recordId: string;

    if (body.kind === "goal") {
      const title = body.title?.trim() ?? "";
      if (!title) throw new ValidationError("Give your goal a name before saving it.");
      const rawTarget = body.target_amount === "" || body.target_amount == null ? null : Number(body.target_amount);
      if (rawTarget !== null && (!Number.isFinite(rawTarget) || rawTarget <= 0)) {
        throw new ValidationError("Enter a target greater than zero, or leave it blank for now.");
      }
      const targetDate = body.target_date?.trim() || null;
      if (!targetDate || !validDate(targetDate)) throw new ValidationError("Choose a valid target date.");
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
      if (targetDate < today) throw new ValidationError("Choose today or a future date for this goal.");
      const requestedGoalId = body.goal_id?.trim();
      if (requestedGoalId) {
        const ownedGoal = conn.query(
          `MATCH (u:User {user_id: $userId})-[:HAS_GOAL]->(g:Goal {goal_id: $goalId})
           RETURN g.goal_id AS goal_id LIMIT 1`,
          { userId, goalId: requestedGoalId },
        ).rows[0];
        if (!ownedGoal) throw new ValidationError("That goal isn’t in your profile. Start a new goal instead.");
        recordId = requestedGoalId;
      } else {
        recordId = `goal-${randomUUID()}`;
      }
      upsertGoal(conn, {
        goal_id: recordId,
        user_id: userId,
        title,
        description: body.description?.trim() ?? "",
        target_amount: rawTarget,
        target_date: targetDate,
      });

      const preferenceValue = body.preference_value?.trim();
      if (preferenceValue) {
        const preferenceId = `pref-${randomUUID()}`;
        upsertPreference(conn, {
          preference_id: preferenceId,
          user_id: userId,
          category: "risk_tolerance",
          value: preferenceValue,
          description: body.preference_description?.trim() ?? "",
        });
        conn.query(
          `MATCH (p:Preference {preference_id: $preferenceId, user_id: $userId})
           MATCH (g:Goal {goal_id: $goalId, user_id: $userId})
           MERGE (p)-[:APPLIES_TO]->(g)`,
          { preferenceId, goalId: recordId, userId },
        );
      }
    } else if (body.kind === "asset") {
      const name = body.name?.trim() ?? "";
      const quantity = body.quantity === "" || body.quantity == null ? null : Number(body.quantity);
      const unitValue = body.unit_value === "" || body.unit_value == null ? null : Number(body.unit_value);
      const costBasis = body.cost_basis_per_unit === "" || body.cost_basis_per_unit == null ? null : Number(body.cost_basis_per_unit);
      const enteredValue = body.value === "" || body.value == null ? null : Number(body.value);
      const hasUnitPosition = quantity !== null || unitValue !== null;
      const value = hasUnitPosition && quantity !== null && unitValue !== null
        ? quantity * unitValue
        : enteredValue;
      const asOf = body.as_of?.trim() ?? "";
      if (!name) throw new ValidationError("Enter the name of the thing you own.");
      if (hasUnitPosition && (quantity === null || unitValue === null || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitValue) || unitValue <= 0)) {
        throw new ValidationError("Enter both a quantity and a unit value, or leave both blank.");
      }
      if (costBasis !== null && (!Number.isFinite(costBasis) || costBasis < 0)) {
        throw new ValidationError("Enter a valid cost basis per unit.");
      }
      if (value === null || !Number.isFinite(value) || value <= 0 || value * 100 > Number.MAX_SAFE_INTEGER) {
        throw new ValidationError("Enter a valid total value, or provide quantity and unit value.");
      }
      if (!validDate(asOf)) throw new ValidationError("Choose the date this value is for.");
      const assetType = body.asset_type?.trim() || "other";
      if (!allowedAssetTypes.has(assetType)) throw new ValidationError("Choose an asset type from the list.");
      const symbol = body.symbol?.trim().toUpperCase() || name.toUpperCase().replace(/[^A-Z0-9]+/g, "-");
      const assetId = `asset-${symbol.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}`;
      const currency = body.currency?.trim().toUpperCase() || "INR";
      if (!/^[A-Z]{3}$/.test(currency)) throw new ValidationError("Enter a valid three-letter currency code.");
      const tags = [...new Set((body.tags ?? "").split(",").map((tag) => tag.trim()).filter(Boolean))].slice(0, 12);
      let goalId = body.goal_id?.trim() ?? "";
      if (body.new_goal) {
        if (goalId) throw new ValidationError("Choose an existing goal or add a new one, not both.");
        const title = body.new_goal.title?.trim() ?? "";
        const targetDate = body.new_goal.target_date?.trim() ?? "";
        const targetAmount = body.new_goal.target_amount == null || body.new_goal.target_amount === ""
          ? null
          : Number(body.new_goal.target_amount);
        const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
        if (!title || title.length > 120) throw new ValidationError("Give the new goal a name up to 120 characters.");
        if (!validDate(targetDate) || targetDate < today) throw new ValidationError("Choose today or a future target date for the new goal.");
        if (targetAmount !== null && (!Number.isFinite(targetAmount) || targetAmount <= 0 || targetAmount * 100 > Number.MAX_SAFE_INTEGER)) {
          throw new ValidationError("Enter a valid target amount, or leave it blank.");
        }
        goalId = `goal-${randomUUID()}`;
        upsertGoal(conn, {
          goal_id: goalId,
          user_id: userId,
          title,
          description: body.new_goal.description?.trim() ?? "",
          target_amount: targetAmount,
          target_date: targetDate,
        });
      }
      const allocationPurpose = body.allocation_purpose?.trim() || (goalId ? "goal" : "general");
      if (!["general", "emergency_fund", "goal"].includes(allocationPurpose)) {
        throw new ValidationError("Choose a valid asset purpose.");
      }
      if ((allocationPurpose === "goal") !== Boolean(goalId)) {
        throw new ValidationError("Choose a current goal, emergency funds, or no specific goal.");
      }
      if (goalId) {
        const activeGoal = conn.query(
          `MATCH (u:User {user_id: $userId})-[:HAS_GOAL]->(g:Goal {goal_id: $goalId})
           WHERE g.status IS NULL OR g.status <> 'archived'
           RETURN g.goal_id AS goal_id
           LIMIT 1`,
          { userId, goalId },
        ).rows[0];
        if (!activeGoal) throw new ValidationError("That goal isn’t current. Refresh and choose one of your active goals.");
      }
      saveTrackedAsset(conn, {
        user_id: userId,
        asset_id: assetId,
        symbol,
        name,
        asset_type: assetType,
        description: body.description?.trim(),
        value,
        quantity,
        unit_value: unitValue,
        cost_basis_per_unit: costBasis,
        currency,
        tags,
        as_of: asOf,
        purpose: body.purpose?.trim(),
        goal_id: goalId || undefined,
        allocation_purpose: allocationPurpose as "general" | "emergency_fund" | "goal",
      });
      recordId = assetId;
    } else if (body.kind === "preference") {
      const value = body.preference_value?.trim() ?? "";
      if (!value) throw new ValidationError("Choose the investing approach you want to record.");
      recordId = `pref-${randomUUID()}`;
      upsertPreference(conn, {
        preference_id: recordId,
        user_id: userId,
        category: body.category?.trim() || "risk_tolerance",
        value,
        description: body.preference_description?.trim() ?? "",
      });
      if (body.goal_id?.trim()) {
        conn.query(
          `MATCH (p:Preference {preference_id: $preferenceId, user_id: $userId})
           MATCH (g:Goal {goal_id: $goalId, user_id: $userId})
           MERGE (p)-[:APPLIES_TO]->(g)`,
          { preferenceId: recordId, goalId: body.goal_id.trim(), userId },
        );
      }
    } else if (body.kind === "note") {
      const note = body.note?.trim() ?? "";
      if (!note) throw new ValidationError("Write a short idea you want to revisit.");
      recordId = savePlanningNote(conn, {
        user_id: userId,
        title: body.title?.trim() || "Something to explore",
        content: note,
        goal_id: body.goal_id?.trim() || undefined,
      });
    } else {
      throw new ValidationError("Choose what you want to save.");
    }

    checkpointRelate();
    return NextResponse.json({ record_id: recordId }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
