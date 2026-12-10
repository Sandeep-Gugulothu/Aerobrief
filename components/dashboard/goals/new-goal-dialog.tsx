"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, LoaderCircle, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { GoalEntryFields, goalChoices } from "@/components/dashboard/onboarding/goal-entry-fields";

export function NewGoalDialog({ today }: { today: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [choice, setChoice] = useState("");
  const [title, setTitle] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [description, setDescription] = useState("");

  function reset() {
    setReviewing(false);
    setError("");
    setChoice("");
    setTitle("");
    setTargetAmount("");
    setTargetDate("");
    setDescription("");
  }

  const goalTitle = choice === "other" ? title.trim() : goalChoices.find((item) => item.id === choice)?.title ?? "";
  const canReview = Boolean(choice && targetDate && targetDate >= today && Number(targetAmount) > 0 && (choice !== "other" || title.trim()));

  async function saveGoal() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "goal",
          title: goalTitle,
          target_amount: Number(targetAmount),
          target_date: targetDate,
          description: description.trim(),
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Couldn’t save that goal.");
      setOpen(false);
      reset();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn’t save that goal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) reset(); }}>
      <DialogTrigger asChild>
        <Button><Plus data-icon="inline-start" />New goal</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{reviewing ? "Review your goal" : "What are you working towards?"}</DialogTitle>
          <DialogDescription>{reviewing ? "Make sure these details look right before adding the goal." : "Pick the closest one, then set a target and date. You can add more goals later."}</DialogDescription>
        </DialogHeader>
        {!reviewing ? (
          <div className="flex flex-col gap-5">
            <GoalEntryFields
              today={today}
              includeExplore={false}
              goalChoice={choice}
              onGoalChoiceChange={setChoice}
              goalTitle={title}
              onGoalTitleChange={setTitle}
              targetAmount={targetAmount}
              onTargetAmountChange={setTargetAmount}
              targetDate={targetDate}
              onTargetDateChange={setTargetDate}
              goalDescription={description}
              onGoalDescriptionChange={setDescription}
            />
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <div className="flex justify-end border-t pt-4">
              <Button type="button" onClick={() => { setError(""); setReviewing(true); }} disabled={!canReview}>Review goal <ArrowRight className="ml-2 size-4" /></Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="rounded-lg border bg-muted/20 p-4">
              <p className="text-sm text-muted-foreground">Your goal</p>
              <p className="mt-1 text-lg font-medium">{goalTitle}</p>
              <p className="mt-2 text-sm text-muted-foreground">₹{Number(targetAmount).toLocaleString("en-IN")} target · Target date {targetDate}{description.trim() ? ` · ${description.trim()}` : ""}</p>
            </div>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <div className="flex justify-between border-t pt-4">
              <Button type="button" variant="ghost" onClick={() => { setError(""); setReviewing(false); }}><ArrowLeft className="mr-2 size-4" />Edit goal</Button>
              <Button type="button" onClick={saveGoal} disabled={saving}>{saving ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : <Check className="mr-2 size-4" />}Add goal</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
