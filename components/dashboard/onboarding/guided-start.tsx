"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { GoalEntryFields, goalChoices } from "@/components/dashboard/onboarding/goal-entry-fields";

type RecordSummary = { id: string; kind: string; title: string; detail: string };
type Phase = "name" | "goal" | "goal-review" | "explore" | "assets-question" | "asset" | "asset-review" | "done";

const assetTypes = [
  ["equity_etf", "Equity funds / ETFs"], ["crypto", "Crypto"], ["reit", "Real estate fund / REIT"],
  ["physical_real_estate", "Real estate property"], ["land", "Land"], ["gold_etf", "Gold fund / ETF"],
  ["physical_gold", "Physical gold"], ["business", "Business ownership"], ["debt_etf", "Debt or cash fund"], ["other", "Something else"],
];

export function GuidedStart({ today, records, userName, goals }: {
  today: string;
  records: RecordSummary[];
  userName: string;
  goals: Array<{ id: string; title: string }>;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(userName ? (records.length ? "done" : "goal") : "name");
  const [name, setName] = useState(userName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<RecordSummary[]>(records);
  const [startingFresh, setStartingFresh] = useState(false);

  const [goalChoice, setGoalChoice] = useState("");
  const [goalTitle, setGoalTitle] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [goalDescription, setGoalDescription] = useState("");
  const [goalId, setGoalId] = useState("");
  const [returnToAssetAfterGoal, setReturnToAssetAfterGoal] = useState(false);

  const [assetName, setAssetName] = useState("");
  const [assetType, setAssetType] = useState("equity_etf");
  const [assetValue, setAssetValue] = useState("");
  const [assetQuantity, setAssetQuantity] = useState("");
  const [assetUnitValue, setAssetUnitValue] = useState("");
  const [assetCostBasis, setAssetCostBasis] = useState("");
  const [assetTags, setAssetTags] = useState("");
  const [assetPurpose, setAssetPurpose] = useState("");
  const [assetGoalChoice, setAssetGoalChoice] = useState("");
  const [otherAssetType, setOtherAssetType] = useState("");
  const [asOf, setAsOf] = useState(today);
  const computedAssetValue = assetQuantity && assetUnitValue && Number(assetQuantity) > 0 && Number(assetUnitValue) > 0
    ? Number(assetQuantity) * Number(assetUnitValue)
    : Number(assetValue);
  const hasPartialPosition = Boolean(assetQuantity) !== Boolean(assetUnitValue);

  const readSavedGraph = async () => {
    const response = await fetch("/api/graph", { cache: "no-store" });
    if (!response.ok) throw new Error("Your details were saved, but I couldn’t read them back from Relate.");
    const graph = await response.json() as { nodes?: Array<{ id: string; label: string; type: string; properties: Record<string, unknown> }>; edges?: Array<{ source: string; target: string; type: string; properties?: Record<string, unknown> }> };
    const nodes = graph.nodes ?? [];
    const edges = graph.edges ?? [];
    const snapshots = new Map(nodes.filter((node) => node.type === "PortfolioSnapshot").map((node) => [node.id, String(node.properties.snapshot_date ?? "")]));
    const assetNoteIds = new Set(edges.filter((edge) => edge.type === "ABOUT_ASSET").map((edge) => edge.source));
    setSaved(nodes.filter((node) => ["Goal", "Asset", "Preference", "PlanningNote", "Decision"].includes(node.type) && !(node.type === "PlanningNote" && assetNoteIds.has(node.id))).map((node): RecordSummary => {
      const p = node.properties;
      if (node.type === "Goal") return { id: node.id, kind: "Your goal", title: node.label, detail: [p.target_amount ? `₹${Number(p.target_amount).toLocaleString("en-IN")} target` : "Target not set", p.target_date ? `Target date ${String(p.target_date)}` : "Date not set", p.description].filter(Boolean).join(" · ") };
      if (node.type === "Asset") {
        const observation = edges.find((edge) => edge.source === node.id && edge.type === "OBSERVED_IN");
        const date = observation ? snapshots.get(observation.target) : "";
        const value = observation?.properties?.value_minor;
        const linkedGoal = edges.find((edge) => edge.source === node.id && edge.type === "SUPPORTS_GOAL");
        const goal = linkedGoal ? nodes.find((item) => item.id === linkedGoal.target)?.label : "";
        const assetNote = edges.find((edge) => edge.type === "ABOUT_ASSET" && edge.target === node.id);
        const note = assetNote ? nodes.find((item) => item.id === assetNote.source)?.properties.content : "";
        const assetClass = String(p.asset_type ?? "Asset") === "other" ? String(p.description || "Other asset") : assetTypes.find(([key]) => key === String(p.asset_type))?.[1] ?? String(p.asset_type ?? "Asset").replaceAll("_", " ");
        return { id: node.id, kind: "Asset you own", title: node.label, detail: [assetClass, value == null ? "Value not recorded" : `₹${(Number(value) / 100).toLocaleString("en-IN")} as of ${date}`, note, goal ? `Connected to ${goal}` : ""].filter(Boolean).join(" · ") };
      }
      const kind = node.type === "Preference" ? "Investing preference" : node.type === "PlanningNote" ? "Idea to revisit" : node.type;
      return { id: node.id, kind, title: node.label, detail: String(p.description ?? p.content ?? p.reasoning ?? "") };
    }));
  };

  const post = async (body: Record<string, string | number | null>) => {
    const response = await fetch("/api/onboarding", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const result = await response.json() as { error?: string; record_id?: string; user_id?: string };
    if (!response.ok) throw new Error(result.error || "Couldn’t save that yet. Try again?");
    return result;
  };

  const saveName = async () => {
    setSaving(true); setError("");
    try {
      await post({ kind: "profile", name: name.trim() });
      setPhase("goal");
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn’t save your name."); }
    finally { setSaving(false); }
  };

  const addGoal = async () => {
    setSaving(true); setError("");
    try {
      const title = goalChoice === "other" ? goalTitle.trim() : goalChoices.find((item) => item.id === goalChoice)?.title ?? "";
      const result = await post({ kind: "goal", goal_id: goalId || null, title, description: goalDescription.trim(), target_amount: Number(targetAmount), target_date: targetDate });
      const id = result.record_id ?? "goal";
      setGoalId(id);
      setAssetGoalChoice(id);
      if (returnToAssetAfterGoal) {
        setReturnToAssetAfterGoal(false);
        setPhase("asset");
      } else {
        setPhase("assets-question");
      }
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn’t save your goal."); }
    finally { setSaving(false); }
  };

  const saveAsset = async () => {
    setSaving(true); setError("");
    try {
      const type = assetType === "other" ? "other" : assetType;
      const linkedGoalId = assetGoalChoice && !["new", "general", "emergency"].includes(assetGoalChoice) ? assetGoalChoice : null;
      const context = assetGoalChoice === "general" ? "General investment, not linked to a specific goal." : assetGoalChoice === "emergency" ? "Held for emergency funds." : "";
      await post({ kind: "asset", name: assetName.trim(), symbol: ["equity_etf", "crypto", "reit", "gold_etf", "debt_etf"].includes(type) ? assetName.trim() : "", description: otherAssetType.trim(), asset_type: type, value: Number(assetValue), quantity: assetQuantity || null, unit_value: assetUnitValue || null, cost_basis_per_unit: assetCostBasis || null, tags: assetTags, as_of: asOf, purpose: [context, assetPurpose.trim()].filter(Boolean).join(" "), goal_id: linkedGoalId });
      await readSavedGraph();
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn’t save that asset."); }
    finally { setSaving(false); }
  };

  const finishStartingFresh = async () => {
    setSaving(true); setError("");
    try { await readSavedGraph(); setStartingFresh(true); setPhase("done"); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn’t load your saved details from Relate."); }
    finally { setSaving(false); }
  };

  const goalTitleForSummary = () => goalChoice === "other" ? goalTitle : goalChoices.find((item) => item.id === goalChoice)?.title ?? "your goal";
  const selectedAssetGoalTitle = () => assetGoalChoice === goalId ? goalTitleForSummary() : goals.find((goal) => goal.id === assetGoalChoice)?.title ?? "";
  const back = (next: Phase) => { setError(""); setPhase(next); };

  if (phase === "done") {
    const visible = saved.length ? saved : records;
    return <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-5">
      <div><p className="text-sm font-medium text-primary">You’re in, {name || userName || "buddy"}</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Your starting point is saved.</h1><p className="mt-2 text-muted-foreground">These are the details in your Relate graph. You can build on them whenever you’re ready.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">{visible.map((record) => <Card key={record.id} className="bg-card/70"><CardHeader className="pb-2"><CardDescription>{record.kind}</CardDescription><CardTitle>{record.title}</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">{record.detail}</p></CardContent></Card>)}</div>
      <div className="flex flex-wrap gap-3">{startingFresh ? <Button variant="ghost" onClick={() => setPhase("assets-question")}>Back to my answer</Button> : null}<Button onClick={() => { setError(""); setAssetName(""); setAssetValue(""); setAssetQuantity(""); setAssetUnitValue(""); setAssetCostBasis(""); setAssetTags(""); setAssetPurpose(""); setAssetGoalChoice(""); setAsOf(today); setPhase("assets-question"); }}>Add an asset</Button><Button variant="outline" onClick={() => { setGoalId(""); setGoalChoice(""); setGoalTitle(""); setTargetAmount(""); setTargetDate(""); setPhase("goal"); }}>Add another goal</Button></div>
    </div>;
  }

  return <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-5">
    <div className="max-w-2xl">
      <p className="text-sm font-medium text-primary">Aero here 👋</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">
        {phase === "name" ? "First up, what should I call you?" : phase === "goal" ? `What brings you here${name ? `, ${name}` : ""}?` : phase === "goal-review" ? "One last check." : phase === "explore" ? "No pressure. Let’s make it make sense." : phase.startsWith("asset") ? "Let’s get your starting picture right." : "Quick check before we wrap."}
      </h1>
      <p className="mt-2 text-muted-foreground">
        {phase === "name" ? "Just your name for now. I’ll set up your profile in the background." : phase === "goal" ? "Got a goal in mind? House, car, a new iPhone… pick one, or make your own." : phase === "goal-review" ? "Check these details before adding the goal." : phase === "explore" ? "Your graph connects what you’re planning for, what you own, and the decisions and value changes around them. You can look around before adding anything personal." : "No pressure to have it all figured out. We’ll save only what you confirm."}
      </p>
    </div>

    {phase === "name" ? <Card><CardHeader><CardTitle>What should I call you?</CardTitle><CardDescription>Your name will be saved to your profile in Relate.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4"><Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={80} onKeyDown={(e) => { if (e.key === "Enter" && name.trim()) void saveName(); }} />{error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}<Button onClick={saveName} disabled={saving || !name.trim()}>{saving ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : null}Let’s go <ArrowRight className="ml-2 size-4" /></Button></CardContent></Card> : null}

    {phase === "goal" ? (
      <Card>
        <CardHeader>
          <CardTitle>What are you working towards?</CardTitle>
          <CardDescription>Pick the closest one. You can always add another later.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <GoalEntryFields today={today} goalChoice={goalChoice} onGoalChoiceChange={setGoalChoice} goalTitle={goalTitle} onGoalTitleChange={setGoalTitle} targetAmount={targetAmount} onTargetAmountChange={setTargetAmount} targetDate={targetDate} onTargetDateChange={setTargetDate} goalDescription={goalDescription} onGoalDescriptionChange={setGoalDescription} />
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {goalChoice === "explore" ? <div className="flex justify-end border-t pt-4"><Button onClick={() => setPhase("explore")}>Show me how it works <ArrowRight className="ml-2 size-4" /></Button></div> : null}
          {goalChoice && goalChoice !== "explore" ? <>
            <div className="flex justify-between border-t pt-4">
              <Button variant="ghost" onClick={() => { if (returnToAssetAfterGoal) { setReturnToAssetAfterGoal(false); setAssetGoalChoice(""); setPhase("asset"); } else back("name"); }}><ArrowLeft className="mr-2 size-4" />Back</Button>
              <Button onClick={() => setPhase("goal-review")} disabled={!targetDate || targetDate < today || !targetAmount || (goalChoice === "other" && !goalTitle.trim())}>
                Review goal <ArrowRight className="ml-2 size-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Next, review your details before adding this goal.</p>
          </> : null}
        </CardContent>
      </Card>
    ) : null}

    {phase === "goal-review" ? (
      <Card>
        <CardHeader><CardTitle>Does this look right?</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="rounded-lg border bg-muted/20 p-4">
            <p className="text-sm text-muted-foreground">Your goal</p>
            <p className="mt-1 text-lg font-medium">{goalChoice === "other" ? goalTitle : goalChoices.find((item) => item.id === goalChoice)?.title}</p>
            <p className="mt-2 text-sm text-muted-foreground">₹{Number(targetAmount).toLocaleString("en-IN")} target · Target date {targetDate}{goalDescription ? ` · ${goalDescription}` : ""}</p>
          </div>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-between border-t pt-4">
            <Button variant="ghost" onClick={() => back("goal")}><ArrowLeft className="mr-2 size-4" />Edit goal</Button>
            <Button onClick={addGoal} disabled={saving}>{saving ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : <Check className="mr-2 size-4" />}Add the goal</Button>
          </div>
        </CardContent>
      </Card>
    ) : null}

    {phase === "explore" ? (
      <Card>
        <CardHeader><CardTitle>Your money story, connected</CardTitle><CardDescription>Start with whatever feels easiest. You can add the rest later.</CardDescription></CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-2 sm:grid-cols-4">
            {["What you’re planning for", "What you already own", "Choices you make", "How values change over time"].map((item, index) => <div key={item} className="rounded-lg border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">0{index + 1}</p><p className="mt-2 text-sm font-medium">{item}</p></div>)}
          </div>
          <p className="text-sm text-muted-foreground">A goal can connect to assets you set aside for it. Each asset can keep its own value history. When you record a decision, you can connect it to the goal and the reason behind it.</p>
          <div className="flex flex-wrap gap-3"><Button onClick={() => { setGoalChoice(""); setPhase("goal"); }}>I have a goal in mind</Button><Button variant="outline" onClick={() => { setGoalId(""); setAssetName(""); setAssetValue(""); setAssetPurpose(""); setAssetGoalChoice(""); setPhase("asset"); }}>I already own something</Button></div>
        </CardContent>
      </Card>
    ) : null}

    {phase === "assets-question" ? <Card><CardHeader><CardTitle>That’s great clarity on what you’re aiming for{name ? `, ${name}` : ""}.</CardTitle><CardDescription>Do you already own anything for this goal—like property, land, gold, a business, or investments—or are you starting fresh?</CardDescription></CardHeader><CardContent className="flex flex-col gap-3 sm:flex-row"><Button onClick={() => setPhase("asset")}>I already own or invested in something</Button><Button variant="outline" onClick={finishStartingFresh} disabled={saving}>{saving ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : null}I’m starting fresh</Button><Button variant="ghost" onClick={() => back("goal")}>Back</Button>{error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}</CardContent></Card> : null}

    {phase === "asset" || phase === "asset-review" ? (
      <Card>
        <CardHeader>
          <CardTitle>{phase === "asset" ? "What do you already own?" : "Here’s what I’ll add"}</CardTitle>
          <CardDescription>Choose a class like property, land, gold, a business, or an investment. Then add its details and current value.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {phase === "asset" ? (
            <>
              <Field label="Asset class">
                <select value={assetType} onChange={(e) => setAssetType(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                  {assetTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </Field>
              {assetType === "other" ? <Field label="What kind of asset is it?"><Input value={otherAssetType} onChange={(e) => setOtherAssetType(e.target.value)} placeholder="Describe the asset class" /></Field> : null}
              <Field label={["equity_etf", "crypto", "reit", "gold_etf", "debt_etf"].includes(assetType) ? "Symbol / ticker" : "Asset name"} hint={["equity_etf", "crypto", "reit", "gold_etf", "debt_etf"].includes(assetType) ? "Use the market symbol, for example NIFTYBEES, BTC, or GOLDBEES" : undefined}>
                <Input autoFocus value={assetName} onChange={(e) => setAssetName(e.target.value)} placeholder={["equity_etf", "crypto", "reit", "gold_etf", "debt_etf"].includes(assetType) ? "Symbol or ticker" : assetType === "physical_real_estate" || assetType === "land" ? "For example, family land or rental property" : assetType === "business" ? "For example, family business" : "For example, gold coins"} maxLength={120} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Quantity"><Input type="number" min="0" step="any" value={assetQuantity} onChange={(e) => setAssetQuantity(e.target.value)} placeholder="Optional" /></Field>
                <Field label="Unit value"><Input type="number" min="0" step="0.01" value={assetUnitValue} onChange={(e) => setAssetUnitValue(e.target.value)} placeholder="Current price per unit" /></Field>
                <Field label="Cost basis per unit"><Input type="number" min="0" step="0.01" value={assetCostBasis} onChange={(e) => setAssetCostBasis(e.target.value)} placeholder="Optional" /></Field>
                <Field label="Total value"><Input type="number" min="1" step="0.01" value={computedAssetValue > 0 ? computedAssetValue.toFixed(2) : assetValue} onChange={(e) => setAssetValue(e.target.value)} placeholder={assetQuantity && assetUnitValue ? "Calculated from quantity × unit value" : "Value in ₹"} readOnly={computedAssetValue > 0 && Boolean(assetQuantity && assetUnitValue)} /></Field>
                <Field label="Tags" hint="Optional — separate tags with commas"><Input value={assetTags} onChange={(e) => setAssetTags(e.target.value)} placeholder="Long-term, income" /></Field>
                <Field label="Value as of"><Input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} /></Field>
              </div>
              <Field label="Connect this to">
                <select value={assetGoalChoice} onChange={(e) => setAssetGoalChoice(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                  <option value="">Choose a goal or purpose</option>
                  {goals.map((goal) => <option key={goal.id} value={goal.id}>{goal.title}</option>)}
                  <option value="new">Add a new goal</option>
                  <option value="general">General investment · no specific goal</option>
                  <option value="emergency">Emergency funds</option>
                </select>
              </Field>
              {assetGoalChoice === "new" ? <div className="flex items-center justify-between gap-3 rounded-lg border p-3"><p className="text-sm text-muted-foreground">Add a goal first, then connect this asset to it.</p><Button type="button" variant="outline" onClick={() => { setReturnToAssetAfterGoal(true); setGoalId(""); setGoalChoice(""); setGoalTitle(""); setTargetAmount(""); setTargetDate(""); setGoalDescription(""); setPhase("goal"); }}>Create a goal</Button></div> : null}
              <Field label="Why does this asset matter?" hint="Optional — for example, rental income or family security"><Textarea value={assetPurpose} onChange={(e) => setAssetPurpose(e.target.value)} placeholder="Add the reason you want to remember" rows={2} /></Field>
            </>
          ) : (
            <div className="rounded-lg border bg-muted/20 p-4">
              <p className="font-medium">{assetName}</p>
              <p className="mt-1 text-sm text-muted-foreground">{assetTypes.find(([key]) => key === assetType)?.[1]} · ₹{computedAssetValue.toLocaleString("en-IN")} as of {asOf}{assetPurpose ? ` · ${assetPurpose}` : ""}</p>
              {assetQuantity && assetUnitValue ? <p className="mt-1 text-xs text-muted-foreground">{assetQuantity} units × ₹{Number(assetUnitValue).toLocaleString("en-IN")} · cost basis {assetCostBasis ? `₹${Number(assetCostBasis).toLocaleString("en-IN")} per unit` : "not recorded"}</p> : null}
              {assetGoalChoice ? <p className="mt-2 text-xs text-muted-foreground">Connected to: {assetGoalChoice === "general" ? "General investment" : assetGoalChoice === "emergency" ? "Emergency funds" : selectedAssetGoalTitle()}</p> : null}
            </div>
          )}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-between border-t pt-4">
            <Button variant="ghost" onClick={() => back(phase === "asset" ? "assets-question" : "asset")}><ArrowLeft className="mr-2 size-4" />Back</Button>
            {phase === "asset" ? <Button onClick={() => setPhase("asset-review")} disabled={!assetName.trim() || computedAssetValue <= 0 || hasPartialPosition || !asOf || !assetGoalChoice || assetGoalChoice === "new" || (assetType === "other" && !otherAssetType.trim())}>Review asset <ArrowRight className="ml-2 size-4" /></Button> : <Button onClick={saveAsset} disabled={saving}>{saving ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : <Check className="mr-2 size-4" />}Save to Relate</Button>}
          </div>
        </CardContent>
      </Card>
    ) : null}

  </div>;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="flex flex-col gap-1.5 text-sm"><span className="font-medium">{label}</span>{children}{hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}</label>;
}
