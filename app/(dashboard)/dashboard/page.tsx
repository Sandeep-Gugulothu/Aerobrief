import { Suspense } from "react";
import { connection } from "next/server";

import { Skeleton } from "@/components/ui/custom/skeleton";
import { Greetings } from "@/components/dashboard/greetings";
import { MarketDataDisclaimer } from "@/components/dashboard/market-data-disclaimer";
import { AssetAllocationDonut } from "@/components/dashboard/charts/asset-allocation-donut";
import { NetWorthAreaChart } from "@/components/dashboard/charts/net-worth";
import { NewsWidget } from "@/components/dashboard/news/widget";
import { ProjectedIncomeWidget } from "@/components/dashboard/charts/projected-income/widget";
import { PortfolioRecordsWidget } from "@/components/dashboard/portfolio-records/widget";
import { GuidedStart } from "@/components/dashboard/onboarding/guided-start";
import { NetWorthModeToggle } from "@/components/dashboard/net-worth-mode/net-worth-mode-toggle";
import type { CivilDateKey } from "@/lib/date/date-utils";
import { getRelateConnection } from "@/src/relate/client";
import { getServerUserId } from "@/src/memory/server-user";
import { getGraphForUser } from "@/src/relate/repository";

interface PortfolioDashboardData {
  currency: string;
  netWorth: number;
  history: Array<{ date: string; dateKey: CivilDateKey; value: number }>;
  change: { absoluteChange: number; percentageChange: number; previousValue: number };
  assetAllocation: Array<{ category_id: string; name: string; total_value: number }>;
  todayDateKey: CivilDateKey;
  snapshotCount: number;
}

async function getPortfolioDashboardData(userId: string): Promise<PortfolioDashboardData> {
  const conn = getRelateConnection();
  const result = conn.query(
    `MATCH (s:PortfolioSnapshot {user_id: $userId})
       OPTIONAL MATCH (a:Asset)-[obs:OBSERVED_IN]->(s)
       RETURN s.snapshot_id AS snapshot_id,
              s.snapshot_date AS snapshot_date,
              s.currency AS currency,
              a.asset_type AS asset_type,
              a.name AS asset_name,
              obs.value_minor AS asset_value_minor
       ORDER BY s.snapshot_date ASC`,
    { userId },
  );

  const snapshots = new Map<string, {
    date: string;
    total: number;
    currency: string;
    assets: Map<string, number>;
  }>();
  for (const row of result.rows) {
    const id = String(row.snapshot_id ?? "");
    const date = String(row.snapshot_date ?? "");
    if (!id || !date) continue;
    const snapshot = snapshots.get(id) ?? {
      date,
      total: 0,
      currency: String(row.currency ?? "INR"),
      assets: new Map<string, number>(),
    };
    const assetValue = Number(row.asset_value_minor ?? 0) / 100;
    if (row.asset_type && assetValue > 0) {
      snapshot.total += assetValue;
      const type = String(row.asset_type).toLowerCase();
      const category = type.includes("equity")
        ? "Equity ETFs"
        : type === "crypto"
          ? "Crypto"
          : type.includes("real_estate") || type === "reit" || type === "land"
            ? "Real Estate (REIT + physical)"
            : type === "business"
              ? "Business ownership"
            : type.includes("gold")
              ? "Gold (ETF + physical)"
              : type.includes("debt")
                ? "Debt ETF"
                : String(row.asset_name ?? type);
      snapshot.assets.set(category, (snapshot.assets.get(category) ?? 0) + assetValue);
    }
    snapshots.set(id, snapshot);
  }

  const ordered = [...snapshots.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (!ordered.length) {
    return {
      currency: "INR",
      netWorth: 0,
      history: [],
      change: { absoluteChange: 0, percentageChange: 0, previousValue: 0 },
      assetAllocation: [],
      todayDateKey: new Date().toISOString().slice(0, 10) as CivilDateKey,
      snapshotCount: 0,
    };
  }

  const latest = ordered[ordered.length - 1];
  const previous = ordered.length > 1 ? ordered[0] : latest;
  const absoluteChange = latest.total - previous.total;
  const allocation = [...latest.assets.entries()].map(([category, total_value]) => ({
    category_id: category.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name: category,
    total_value,
  }));

  return {
    currency: latest.currency,
    netWorth: latest.total,
    history: ordered.map((snapshot) => ({
      date: snapshot.date,
      dateKey: snapshot.date as CivilDateKey,
      value: snapshot.total,
    })),
    change: {
      absoluteChange,
      percentageChange: previous.total ? (absoluteChange / previous.total) * 100 : 0,
      previousValue: previous.total,
    },
    assetAllocation: allocation,
    todayDateKey: latest.date as CivilDateKey,
    snapshotCount: ordered.length,
  };
}

function GreetingsWrapper({ username }: { username: string }) {
  return <Greetings username={username} />;
}

function NetWorthChartWrapper({ data }: { data: PortfolioDashboardData }) {
  return (
    <NetWorthAreaChart
      currency={data.currency}
      netWorth={data.netWorth}
      netWorthMode="gross"
      estimatedCapitalGainsTax={null}
      todayDateKey={data.todayDateKey}
      history={data.history}
      change={data.change}
      performanceEligibility={{ isEligible: true }}
    />
  );
}

function AssetAllocationChartWrapper({ data }: { data: PortfolioDashboardData }) {
  return (
    <AssetAllocationDonut
      currency={data.currency}
      netWorth={data.netWorth}
      assetAllocation={data.assetAllocation}
    />
  );
}

function NewsWidgetWrapper() {
  return <NewsWidget newsData={{ success: true, data: [] }} />;
}

function ProjectedIncomeWidgetWrapper() {
  return (
    <ProjectedIncomeWidget
      projectedIncome={{ success: true, data: [] }}
      projectedIncomeByAsset={{ success: true, data: [], series: [] }}
      currency="INR"
    />
  );
}

function PortfolioRecordsWidgetWrapper() {
  return <PortfolioRecordsWidget />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[42rem]" />}>
      <DashboardPageContent />
    </Suspense>
  );
}

async function DashboardPageContent() {
  // Relate is a synchronous embedded database. Wait for the request before
  // reading it so the page does not reuse a prerendered portfolio snapshot.
  await connection();
  const userId = await getServerUserId();
  const conn = getRelateConnection();
  const user = conn.query(
    `MATCH (u:User {user_id: $userId}) RETURN u.name AS name LIMIT 1`,
    { userId },
  ).rows[0];
  const userName = String(user?.name ?? "there");
  const portfolio = await getPortfolioDashboardData(userId);
  if (portfolio.snapshotCount === 0) {
    const graph = getGraphForUser(conn, userId);
    const savedNodes = graph.nodes.filter((node) => ["Goal", "Asset", "Preference", "PlanningNote", "Decision"].includes(node.type));
    const goals = graph.nodes.filter((node) => node.type === "Goal").map((node) => ({ id: node.id, title: node.label }));
    const records = savedNodes.map((node) => {
      const p = node.properties;
      const kind = node.type === "PlanningNote" ? "Idea to revisit" : node.type === "Preference" ? "Investing preference" : node.type === "Asset" ? "Asset you’re tracking" : node.type;
      const detail = node.type === "Goal"
        ? [p.target_amount ? `Target ₹${Number(p.target_amount).toLocaleString("en-IN")}` : "Target not set", p.target_date ? `Target date ${String(p.target_date)}` : "Date not set"].join(" · ")
        : node.type === "Asset" ? String(p.asset_type ?? "Asset")
          : node.type === "Preference" ? String(p.description || p.value || "")
            : node.type === "PlanningNote" ? String(p.content ?? "")
              : String(p.reasoning ?? "");
      return { id: node.id, kind, title: node.label, detail };
    });
    return (
      <GuidedStart
        today={new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}
        records={records}
        userName={userName === "there" ? "" : userName}
        goals={goals}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 @[40rem]/dashboard:flex-row @[40rem]/dashboard:items-end @[40rem]/dashboard:justify-between">
        <div>
          <Suspense
            fallback={<h1 className="text-2xl font-semibold">Welcome Back</h1>}
          >
            <GreetingsWrapper username={userName} />
          </Suspense>
          <p className="text-muted-foreground">Here&apos;s your summary</p>
        </div>
        <div className="flex items-center justify-between gap-4 lg:justify-end">
          <MarketDataDisclaimer />
          <NetWorthModeToggle />
        </div>
      </div>
      <div className="grid grid-cols-6 gap-4">
        <div className="col-span-6 @[64rem]/dashboard:col-span-4">
          <Suspense fallback={<Skeleton className="h-80" />}>
            <NetWorthChartWrapper data={portfolio} />
          </Suspense>
        </div>
        <div className="col-span-6 @[40rem]/dashboard:col-span-3 @[64rem]/dashboard:col-span-2">
          <Suspense fallback={<Skeleton className="h-80" />}>
            <AssetAllocationChartWrapper data={portfolio} />
          </Suspense>
        </div>
        <div className="col-span-6 @[40rem]/dashboard:col-span-3">
          <Suspense fallback={<Skeleton className="h-80" />}>
            <NewsWidgetWrapper />
          </Suspense>
        </div>
        <div className="col-span-6 @[64rem]/dashboard:col-span-3">
          <Suspense fallback={<Skeleton className="h-80" />}>
            <ProjectedIncomeWidgetWrapper />
          </Suspense>
        </div>
        <div className="col-span-full">
          <Suspense fallback={<Skeleton className="h-80" />}>
            <PortfolioRecordsWidgetWrapper />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
