"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoalEntryFields, goalChoices } from "@/components/dashboard/onboarding/goal-entry-fields";

const assetTypes = [
  ["equity_etf", "Equity funds / ETFs"],
  ["crypto", "Crypto"],
  ["reit", "Real estate fund / REIT"],
  ["physical_real_estate", "Real estate property"],
  ["land", "Land"],
  ["gold_etf", "Gold fund / ETF"],
  ["physical_gold", "Physical gold"],
  ["debt_etf", "Debt or cash fund"],
  ["business", "Business ownership"],
  ["other", "Other"],
] as const;

export function NewAssetDialog({
  today,
  goals,
}: {
  today: string;
  goals: Array<{ id: string; title: string }>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [assetType, setAssetType] = useState<string>(assetTypes[0][0]);
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unitValue, setUnitValue] = useState("");
  const [costBasis, setCostBasis] = useState("");
  const [manualValue, setManualValue] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [tags, setTags] = useState("");
  const [asOf, setAsOf] = useState(today);
  const [goalId, setGoalId] = useState("");
  const [newGoalTitle, setNewGoalTitle] = useState("");
  const [newGoalTargetAmount, setNewGoalTargetAmount] = useState("");
  const [newGoalTargetDate, setNewGoalTargetDate] = useState("");
  const [newGoalDescription, setNewGoalDescription] = useState("");
  const [newGoalChoice, setNewGoalChoice] = useState("");
  const [newGoalReviewed, setNewGoalReviewed] = useState(false);
  const [purpose, setPurpose] = useState("");

  const calculatedValue = useMemo(() => {
    const count = Number(quantity);
    const price = Number(unitValue);
    return quantity && unitValue && count > 0 && price > 0 ? count * price : null;
  }, [quantity, unitValue]);

  function resetForm() {
    setAssetType(assetTypes[0][0]);
    setName("");
    setSymbol("");
    setQuantity("");
    setUnitValue("");
    setCostBasis("");
    setManualValue("");
    setCurrency("INR");
    setTags("");
    setAsOf(today);
    setGoalId("");
    setNewGoalTitle("");
    setNewGoalTargetAmount("");
    setNewGoalTargetDate("");
    setNewGoalDescription("");
    setNewGoalChoice("");
    setNewGoalReviewed(false);
    setPurpose("");
    setError("");
  }

  async function saveAsset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "asset",
          name: name.trim(),
          symbol: symbol.trim(),
          asset_type: assetType,
          value: calculatedValue ?? Number(manualValue),
          quantity: quantity || null,
          unit_value: unitValue || null,
          cost_basis_per_unit: costBasis || null,
          currency: currency.trim().toUpperCase(),
          tags,
          as_of: asOf,
          goal_id: goalId === "__emergency__" || goalId === "__new_goal__" ? "" : goalId,
          allocation_purpose: goalId === "__emergency__" ? "emergency_fund" : goalId ? "goal" : "general",
          new_goal: goalId === "__new_goal__" ? {
            title: newGoalChoice === "other" ? newGoalTitle.trim() : goalChoices.find((choice) => choice.id === newGoalChoice)?.title ?? "",
            target_amount: newGoalTargetAmount || null,
            target_date: newGoalTargetDate,
            description: newGoalDescription.trim(),
          } : undefined,
          purpose: purpose.trim(),
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Couldn’t save this asset.");
      setOpen(false);
      resetForm();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn’t save this asset.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) resetForm(); }}>
      <DialogTrigger asChild>
        <Button><Plus data-icon="inline-start" />New asset</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add an asset</DialogTitle>
          <DialogDescription>Record its current position and the purchase details you want to track.</DialogDescription>
        </DialogHeader>
        <form onSubmit={saveAsset} className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="asset-class">Asset class</Label>
              <select id="asset-class" value={assetType} onChange={(event) => setAssetType(event.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                {assetTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="asset-currency">Currency</Label>
              <Input id="asset-currency" value={currency} onChange={(event) => setCurrency(event.target.value)} maxLength={3} required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="asset-name">Name</Label>
              <Input id="asset-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Reliance Industries" required maxLength={120} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="asset-symbol">Symbol / ticker</Label>
              <Input id="asset-symbol" value={symbol} onChange={(event) => setSymbol(event.target.value)} placeholder="RELIANCE.NS" maxLength={32} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="asset-quantity">Quantity</Label>
              <Input id="asset-quantity" type="number" min="0" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="Leave blank if not applicable" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="asset-unit-value">Unit value</Label>
              <Input id="asset-unit-value" type="number" min="0" step="0.01" value={unitValue} onChange={(event) => setUnitValue(event.target.value)} placeholder="Current price per unit" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="asset-cost-basis">Cost basis per unit</Label>
              <Input id="asset-cost-basis" type="number" min="0" step="0.01" value={costBasis} onChange={(event) => setCostBasis(event.target.value)} placeholder="What you paid per unit" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="asset-total-value">Total value</Label>
              <Input id="asset-total-value" type="number" min="0" step="0.01" value={calculatedValue === null ? manualValue : calculatedValue.toFixed(2)} onChange={(event) => setManualValue(event.target.value)} placeholder={calculatedValue === null ? "Enter total current value" : "Calculated from quantity × unit value"} readOnly={calculatedValue !== null} required={calculatedValue === null} />
              {calculatedValue !== null ? <p className="text-xs text-muted-foreground">Calculated from quantity × unit value.</p> : null}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="asset-tags">Tags</Label>
              <Input id="asset-tags" value={tags} onChange={(event) => setTags(event.target.value)} placeholder="Long-term, income, family" />
              <p className="text-xs text-muted-foreground">Separate tags with commas.</p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="asset-as-of">Value as of</Label>
              <Input id="asset-as-of" type="date" value={asOf} onChange={(event) => setAsOf(event.target.value)} required />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="asset-goal">Connected goal</Label>
              <select id="asset-goal" value={goalId} onChange={(event) => { setGoalId(event.target.value); setNewGoalReviewed(false); if (event.target.value === "__new_goal__") { setNewGoalChoice(""); setNewGoalTitle(""); setNewGoalTargetAmount(""); setNewGoalTargetDate(""); setNewGoalDescription(""); } }} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">No specific goal</option>
                <option value="__emergency__">Emergency funds</option>
                {goals.map((goal) => <option key={goal.id} value={goal.id}>{goal.title}</option>)}
                <option value="__new_goal__">+ Add a new goal</option>
              </select>
            </div>
            {goalId === "__new_goal__" ? (
              <div className="rounded-lg border bg-muted/20 p-4 sm:col-span-2">
                <p className="mb-4 text-sm font-medium">New goal</p>
                {!newGoalReviewed ? (
                  <>
                    <GoalEntryFields today={today} includeExplore={false} goalChoice={newGoalChoice} onGoalChoiceChange={setNewGoalChoice} goalTitle={newGoalTitle} onGoalTitleChange={setNewGoalTitle} targetAmount={newGoalTargetAmount} onTargetAmountChange={setNewGoalTargetAmount} targetDate={newGoalTargetDate} onTargetDateChange={setNewGoalTargetDate} goalDescription={newGoalDescription} onGoalDescriptionChange={setNewGoalDescription} />
                    {newGoalChoice ? <div className="mt-4 flex justify-end border-t pt-4"><Button type="button" variant="outline" onClick={() => setNewGoalReviewed(true)} disabled={!newGoalTargetDate || newGoalTargetDate < today || !newGoalTargetAmount || (newGoalChoice === "other" && !newGoalTitle.trim())}>Review goal</Button></div> : null}
                  </>
                ) : (
                  <div className="rounded-md border bg-background p-4">
                    <p className="text-sm text-muted-foreground">Your goal</p>
                    <p className="mt-1 font-medium">{newGoalChoice === "other" ? newGoalTitle : goalChoices.find((choice) => choice.id === newGoalChoice)?.title}</p>
                    <p className="mt-2 text-sm text-muted-foreground">₹{Number(newGoalTargetAmount).toLocaleString("en-IN")} target · Target date {newGoalTargetDate}{newGoalDescription ? ` · ${newGoalDescription}` : ""}</p>
                    <Button type="button" variant="ghost" className="mt-3 px-0" onClick={() => setNewGoalReviewed(false)}>Edit goal</Button>
                  </div>
                )}
              </div>
            ) : null}
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="asset-purpose">Why does this asset matter?</Label>
              <Input id="asset-purpose" value={purpose} onChange={(event) => setPurpose(event.target.value)} maxLength={500} placeholder="Optional context to remember" />
            </div>
          </div>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || (goalId === "__new_goal__" && !newGoalReviewed)}>{saving ? "Saving…" : "Save asset"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
