"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const goalChoices = [
  { id: "house", title: "Buy a house", detail: "A place to call yours" },
  { id: "car", title: "Buy a car", detail: "Your next ride" },
  { id: "phone", title: "Get a new iPhone", detail: "That upgrade you’ve been eyeing" },
  { id: "savings", title: "Build my savings", detail: "More breathing room" },
  { id: "travel", title: "Travel somewhere", detail: "Make that trip happen" },
  { id: "other", title: "Something else", detail: "Make it your own" },
  { id: "explore", title: "I’m just exploring", detail: "Show me how this works first" },
] as const;

export function GoalEntryFields({
  today,
  goalChoice,
  onGoalChoiceChange,
  goalTitle,
  onGoalTitleChange,
  targetAmount,
  onTargetAmountChange,
  targetDate,
  onTargetDateChange,
  goalDescription,
  onGoalDescriptionChange,
  includeExplore = true,
}: {
  today: string;
  goalChoice: string;
  onGoalChoiceChange: (value: string) => void;
  goalTitle: string;
  onGoalTitleChange: (value: string) => void;
  targetAmount: string;
  onTargetAmountChange: (value: string) => void;
  targetDate: string;
  onTargetDateChange: (value: string) => void;
  goalDescription: string;
  onGoalDescriptionChange: (value: string) => void;
  includeExplore?: boolean;
}) {
  const choices = includeExplore ? goalChoices : goalChoices.filter((choice) => choice.id !== "explore");

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {choices.map((choice) => (
          <button key={choice.id} type="button" onClick={() => onGoalChoiceChange(choice.id)} className={`rounded-lg border p-4 text-left transition hover:border-primary/50 ${goalChoice === choice.id ? "border-primary bg-primary/5" : "bg-background"}`}>
            <span className="block font-medium">{choice.title}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{choice.detail}</span>
          </button>
        ))}
      </div>
      {goalChoice === "other" ? (
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">What’s your goal?</span>
          <Input autoFocus value={goalTitle} onChange={(event) => onGoalTitleChange(event.target.value)} placeholder="Tell me what you’re planning for" maxLength={100} />
        </label>
      ) : null}
      {goalChoice && goalChoice !== "explore" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">By what date do you want to reach it?</span>
              <Input type="date" min={today} value={targetDate} onChange={(event) => onTargetDateChange(event.target.value)} />
              <span className="text-xs text-muted-foreground">Pick the day you’re aiming for.</span>
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">How much do you want to save?</span>
              <Input type="number" min="1" inputMode="numeric" value={targetAmount} onChange={(event) => onTargetAmountChange(event.target.value)} placeholder="Target amount in ₹" />
              <span className="text-xs text-muted-foreground">A rough target is totally fine.</span>
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Anything else I should know?</span>
            <Textarea value={goalDescription} onChange={(event) => onGoalDescriptionChange(event.target.value)} placeholder="What makes this goal matter to you?" rows={2} maxLength={500} />
            <span className="text-xs text-muted-foreground">Optional.</span>
          </label>
        </>
      ) : null}
    </div>
  );
}
