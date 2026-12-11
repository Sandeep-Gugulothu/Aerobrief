import { connection } from "next/server";

import { AssetsTable, type AssetTableItem } from "@/components/dashboard/assets/assets-table";
import { getServerUserId } from "@/src/memory/server-user";
import { getRelateConnection } from "@/src/relate/client";

function formatAssetClass(type: string) {
  if (["equity_etf", "mutual_fund"].includes(type)) return "Equity";
  if (type === "crypto") return "Crypto";
  if (["reit", "physical_real_estate", "land"].includes(type)) return "Real estate";
  if (["gold_etf", "physical_gold"].includes(type)) return "Gold";
  if (type === "debt_etf") return "Debt";
  if (type === "business") return "Business";
  return "Other";
}

function formatAssetType(type: string) {
  const labels: Record<string, string> = {
    equity_etf: "Equities · ETF",
    crypto: "Cryptocurrency",
    reit: "Real estate · REIT",
    physical_real_estate: "Real estate · Physical",
    land: "Land",
    gold_etf: "Gold · ETF",
    physical_gold: "Gold · Physical",
    debt_etf: "Debt · ETF",
    business: "Business ownership",
    mutual_fund: "Equity mutual fund",
  };
  return labels[type] ?? type.replaceAll("_", " ");
}

async function getLatestAssets(userId: string) {
  const conn = getRelateConnection();
  const latest = conn.query(
    `MATCH (s:PortfolioSnapshot {user_id: $userId})
     WITH s ORDER BY s.snapshot_date DESC LIMIT 1
     RETURN s.snapshot_id AS snapshot_id,
            s.snapshot_date AS snapshot_date,
            s.currency AS currency`,
    { userId },
  ).rows[0];

  const goalRows = conn.query(
    `MATCH (u:User {user_id: $userId})-[:HAS_GOAL]->(g:Goal)
     WHERE g.status IS NULL OR g.status <> 'archived'
     RETURN g.goal_id AS goal_id, g.title AS title
     ORDER BY g.created_at DESC`,
    { userId },
  ).rows;
  const goals = goalRows.map((row) => ({ id: String(row.goal_id), title: String(row.title ?? "Untitled goal") }));

  if (!latest) return { date: null, assets: [] as AssetTableItem[], goals };

  const rows = conn.query(
    `MATCH (u:User {user_id: $userId})-[tracked:TRACKS]->(a:Asset)-[obs:OBSERVED_IN]->(s:PortfolioSnapshot {user_id: $userId, snapshot_id: $snapshotId})
     OPTIONAL MATCH (a)-[:SUPPORTS_GOAL]->(goal:Goal {user_id: $userId})
     RETURN a.asset_id AS asset_id,
            a.symbol AS symbol,
            a.name AS name,
            a.asset_type AS asset_type,
            tracked.tags AS tags,
            tracked.allocation_purpose AS allocation_purpose,
            collect(DISTINCT goal.title) AS connected_goals,
            obs.currency AS currency,
            obs.quantity_e8 AS quantity_e8,
            obs.unit_value_minor AS unit_value_minor,
            obs.cost_basis_minor AS cost_basis_minor,
            obs.value_minor AS value_minor
     ORDER BY obs.value_minor DESC`,
    { userId, snapshotId: String(latest.snapshot_id) },
  ).rows;

  return {
    date: String(latest.snapshot_date ?? ""),
    goals,
    assets: rows.map((row) => {
      const type = String(row.asset_type ?? "other");
      const value = Number(row.value_minor ?? 0) / 100;
      const quantity = row.quantity_e8 == null ? null : Number(row.quantity_e8) / 100_000_000;
      const unitValue = row.unit_value_minor == null ? null : Number(row.unit_value_minor) / 100;
      const costBasis = row.cost_basis_minor == null ? null : Number(row.cost_basis_minor) / 100;
      const profitLoss = quantity !== null && unitValue !== null && costBasis !== null
        ? (unitValue - costBasis) * quantity
        : null;
      const tags = String(row.tags ?? "").split(",").map((tag) => tag.trim()).filter(Boolean);
      const connectedGoals = ((row.connected_goals ?? []) as unknown[]).filter((title): title is string => typeof title === "string" && Boolean(title.trim()));
      const allocationPurpose = String(row.allocation_purpose ?? (connectedGoals.length ? "goal" : "general"));
      return {
        id: String(row.asset_id ?? row.symbol ?? row.name ?? "asset"),
        symbol: String(row.symbol ?? "—"),
        name: String(row.name ?? "Unnamed asset"),
        type: formatAssetType(type),
        assetClass: formatAssetClass(type),
        tags,
        goalLabel: connectedGoals.length ? connectedGoals.join(", ") : allocationPurpose === "emergency_fund" ? "Emergency funds" : "No specific goal",
        value,
        currency: String(row.currency ?? latest.currency ?? "INR"),
        quantity,
        unitValue,
        costBasis,
        profitLoss,
        profitLossPercentage: profitLoss !== null && quantity !== null && costBasis !== null && costBasis > 0
          ? (profitLoss / (quantity * costBasis)) * 100
          : null,
      };
    }),
  };
}

export default async function AssetsPage() {
  await connection();
  const portfolio = await getLatestAssets(await getServerUserId());

  return (
    <main className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Portfolio Assets</h1>
        <p className="mt-1 text-muted-foreground">
          Your holdings in your portfolio{portfolio.date ? `, as of ${portfolio.date}` : ""}.
        </p>
      </div>
      <AssetsTable
        assets={portfolio.assets}
        goals={portfolio.goals}
        today={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())}
      />
    </main>
  );
}
