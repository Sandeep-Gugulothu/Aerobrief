"use server";

import { revalidatePath } from "next/cache";

import { checkpointRelate, getRelateConnection } from "@/src/relate/client";
import { updateUserFinancialProfile } from "@/src/relate/repository";
import { getServerUserId } from "@/src/memory/server-user";

export type FinancialProfileActionState = {
  message: string;
  saved: boolean;
};

const ageBands = new Set(["18-24", "25-34", "35-44", "45-54", "55-64", "65+"]);
const riskPreferences = new Set([
  "very_conservative",
  "conservative",
  "moderate",
  "aggressive",
  "very_aggressive",
]);

export async function saveFinancialProfile(
  _previousState: FinancialProfileActionState,
  formData: FormData,
): Promise<FinancialProfileActionState> {
  const ageBand = String(formData.get("age_band") ?? "").trim();
  const riskPreference = String(formData.get("risk_preference") ?? "").trim();
  const incomeRaw = String(formData.get("income_amount") ?? "").trim();
  const incomeCurrency = String(formData.get("income_currency") ?? "INR").trim().toUpperCase();
  const financialAbout = String(formData.get("financial_about") ?? "").trim();
  const incomeAmount = incomeRaw ? Number(incomeRaw) : null;

  if (ageBand && !ageBands.has(ageBand)) {
    return { message: "Choose one of the listed age ranges.", saved: false };
  }
  if (riskPreference && !riskPreferences.has(riskPreference)) {
    return { message: "Choose one of the listed risk comfort levels.", saved: false };
  }
  if (incomeAmount !== null && (!Number.isFinite(incomeAmount) || incomeAmount < 0 || incomeAmount * 100 > Number.MAX_SAFE_INTEGER)) {
    return { message: "Enter a valid income amount.", saved: false };
  }
  if (incomeAmount !== null && !/^[A-Z]{3}$/.test(incomeCurrency)) {
    return { message: "Enter a valid three-letter currency code.", saved: false };
  }
  if (financialAbout.length > 1000) {
    return { message: "Keep the note under 1,000 characters.", saved: false };
  }

  const saved = updateUserFinancialProfile(getRelateConnection(), await getServerUserId(), {
    age_band: ageBand || null,
    income_amount_minor: incomeAmount === null ? null : Math.round(incomeAmount * 100),
    income_currency: incomeAmount === null ? null : incomeCurrency,
    risk_preference: riskPreference || null,
    financial_about: financialAbout || null,
  });

  if (!saved) {
    return { message: "Your Relate user profile could not be found. Refresh and try again.", saved: false };
  }

  checkpointRelate();
  revalidatePath("/dashboard", "layout");
  return { message: "Financial profile saved to Relate.", saved: true };
}
