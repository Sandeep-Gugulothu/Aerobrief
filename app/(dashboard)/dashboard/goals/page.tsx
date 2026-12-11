import { connection } from "next/server";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getServerUserId } from "@/src/memory/server-user";
import { getRelateConnection } from "@/src/relate/client";
import { getGoalProgress } from "@/src/relate/goal-progress";
import { NewGoalDialog } from "@/components/dashboard/goals/new-goal-dialog";

const currencyFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default async function GoalsPage() {
  await connection();
  const goals = getGoalProgress(getRelateConnection(), await getServerUserId());

  return (
    <main className="flex flex-col gap-5">
      <div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Goals</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              See what you’re working toward and which tracked assets support it.
            </p>
          </div>
          <NewGoalDialog today={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())} />
        </div>
      </div>
      {goals.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {goals.map((goal) => {
            const progress = goal.target && goal.target > 0 && goal.linkedValue !== null
              ? (goal.linkedValue / goal.target) * 100
              : null;
            return (
              <Card key={goal.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-lg">{goal.title}</CardTitle>
                      <CardDescription className="mt-1 capitalize">
                        {goal.status.replaceAll("_", " ")}
                        {goal.targetDate ? ` · Target ${goal.targetDate}` : ""}
                      </CardDescription>
                    </div>
                    {progress !== null ? <span className="shrink-0 text-sm font-medium tabular-nums">{Math.round(progress)}%</span> : null}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium tabular-nums">
                      {goal.linkedValue === null ? "Not tracked yet" : currencyFormat.format(goal.linkedValue)}
                    </span>
                    <span className="text-right text-muted-foreground">
                      {goal.target === null ? "Target not set" : `of ${currencyFormat.format(goal.target)}`}
                    </span>
                  </div>
                  {progress !== null ? (
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${goal.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0, Math.min(Math.round(progress), 100))}>
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(progress, 100))}%` }} />
                    </div>
                  ) : null}
                  <p className="mt-3 text-xs text-muted-foreground">
                    {goal.linkedAssets.length ? `Connected: ${goal.linkedAssets.join(", ")}` : "No holdings are connected to this goal yet."}
                    {goal.snapshotDate ? ` · Value as of ${goal.snapshotDate}` : ""}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">No goals saved yet</CardTitle>
            <CardDescription>Your goals will show here once you add them to your Relate profile.</CardDescription>
          </CardHeader>
        </Card>
      )}
      {goals.length ? (
        <p className="text-xs text-muted-foreground">
          Progress uses the full current value of connected assets. An asset may support more than one goal.
        </p>
      ) : null}
    </main>
  );
}
