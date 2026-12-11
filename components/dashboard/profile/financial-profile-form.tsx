"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveFinancialProfile, type FinancialProfileActionState } from "@/app/(dashboard)/dashboard/profile/actions";

const initialState: FinancialProfileActionState = { message: "", saved: false };
const ageBands = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
const riskOptions = [
  { value: "very_conservative", title: "Very cautious", description: "Focus on preserving capital with minimal volatility." },
  { value: "conservative", title: "Cautious", description: "Prefer lower risk with steady, predictable returns." },
  { value: "moderate", title: "Balanced", description: "Balance potential growth with stability." },
  { value: "aggressive", title: "Comfortable with risk", description: "Accept more ups and downs for long-term growth." },
  { value: "very_aggressive", title: "Very comfortable with risk", description: "Can tolerate significant volatility for higher growth potential." },
];

export function FinancialProfileForm({
  initialValues,
  onCancel,
}: {
  initialValues: {
    ageBand: string;
    incomeAmount: string;
    incomeCurrency: string;
    riskPreference: string;
    financialAbout: string;
  };
  onCancel: () => void;
}) {
  const [state, formAction, pending] = useActionState(saveFinancialProfile, initialState);

  return (
    <form action={formAction} className="flex min-h-0 w-full min-w-0 flex-1 flex-col">
      <div className="min-h-0 w-full min-w-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Age</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ageBands.map((age) => (
              <label key={age} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border bg-background px-3 text-sm shadow-xs transition-colors has-[:checked]:border-foreground has-[:checked]:bg-muted">
                <input className="accent-foreground" type="radio" name="age_band" value={age} defaultChecked={initialValues.ageBand === age} />
                {age}
              </label>
            ))}
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border bg-background px-3 text-sm shadow-xs transition-colors has-[:checked]:border-foreground has-[:checked]:bg-muted">
              <input className="accent-foreground" type="radio" name="age_band" value="" defaultChecked={!initialValues.ageBand} />
              Prefer not to say
            </label>
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-[1.5fr_1fr]">
          <div className="space-y-2">
            <Label htmlFor="income_amount">Yearly income</Label>
            <Input id="income_amount" name="income_amount" type="number" min="0" step="0.01" defaultValue={initialValues.incomeAmount} placeholder="Optional" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="income_currency">Income currency</Label>
            <select id="income_currency" name="income_currency" defaultValue={initialValues.incomeCurrency || "INR"} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              {[["INR", "INR – Indian Rupee"], ["USD", "USD – US Dollar"], ["GBP", "GBP – British Pound"], ["EUR", "EUR – Euro"]].map(([code, label]) => <option key={code} value={code}>{label}</option>)}
            </select>
          </div>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">General risk preference</legend>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {riskOptions.map((option) => (
              <label key={option.value} className="flex min-h-[82px] cursor-pointer items-start gap-3 rounded-lg border bg-background p-3 shadow-xs transition-colors has-[:checked]:border-foreground has-[:checked]:bg-muted">
                <input className="mt-1 accent-foreground" type="radio" name="risk_preference" value={option.value} defaultChecked={initialValues.riskPreference === option.value} />
                <span><span className="block text-sm font-medium">{option.title}</span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{option.description}</span></span>
              </label>
            ))}
            <label className="flex min-h-[82px] cursor-pointer items-start gap-3 rounded-lg border bg-background p-3 shadow-xs transition-colors has-[:checked]:border-foreground has-[:checked]:bg-muted">
              <input className="mt-1 accent-foreground" type="radio" name="risk_preference" value="" defaultChecked={!initialValues.riskPreference} />
              <span><span className="block text-sm font-medium">Not set</span><span className="mt-1 block text-xs text-muted-foreground">Skip this for now.</span></span>
            </label>
          </div>
          <p className="text-xs text-muted-foreground">This is your general starting point. Your preference can differ for each goal.</p>
        </fieldset>

        <div className="space-y-2">
          <Label htmlFor="financial_about">What should Aerovest know about you?</Label>
          <Textarea id="financial_about" name="financial_about" maxLength={1000} rows={3} defaultValue={initialValues.financialAbout} placeholder="For example: saving for a home, avoiding crypto, or planning a big purchase soon." />
        </div>
        <p aria-live="polite" className={state.saved ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>{state.message}</p>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t bg-background px-6 py-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
      </div>
    </form>
  );
}
