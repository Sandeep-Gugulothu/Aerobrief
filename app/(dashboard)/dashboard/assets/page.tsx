import { connection } from "next/server";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getRelateConnection } from "@/src/relate/client";
import { DEFAULT_USER_ID } from "@/src/memory/service";

interface AssetRow {
  assetId: string;
  symbol: string;
  name: string;
  type: string;
  value: number;
}

const currencyFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function formatAssetType(type: string) {
  const labels: Record<string, string> = {
    equity_etf: "Equities · ETF",
    crypto: "Cryptocurrency",
    reit: "Real estate · REIT",
    physical_real_estate: "Real estate · Physical",
    gold_etf: "Gold · ETF",
    physical_gold: "Gold · Physical",
    debt_etf: "Debt · ETF",
    mutual_fund: "Equity mutual fund",
  };
  return labels[type] ?? type.replaceAll("_", " ");
}

async function getLatestAssets() {
  const conn = getRelateConnection();

  const latest = conn.query(
    `MATCH (s:PortfolioSnapshot {user_id: $userId})
       WITH s ORDER BY s.snapshot_date DESC LIMIT 1
       OPTIONAL MATCH (:Asset)-[obs:OBSERVED_IN]->(s)
       RETURN s.snapshot_id AS snapshot_id,
              s.snapshot_date AS snapshot_date,
              sum(obs.value_minor) AS total_value_minor,
              s.currency AS currency
       `,
    { userId: DEFAULT_USER_ID },
  ).rows[0];

  if (!latest) return null;

  const rows = conn.query(
    `MATCH (a:Asset)-[obs:OBSERVED_IN]->(s:PortfolioSnapshot {snapshot_id: $snapshotId})
       RETURN a.asset_id AS asset_id,
              a.symbol AS symbol,
              a.name AS name,
              a.asset_type AS asset_type,
              obs.value_minor AS value_minor
       ORDER BY obs.value_minor DESC`,
    { snapshotId: String(latest.snapshot_id) },
  ).rows;

  return {
    date: String(latest.snapshot_date ?? ""),
    total: Number(latest.total_value_minor ?? 0) / 100,
    currency: String(latest.currency ?? "INR"),
    assets: rows.map((row) => ({
      assetId: String(row.asset_id ?? row.symbol ?? row.name ?? "asset"),
      symbol: String(row.symbol ?? "—"),
      name: String(row.name ?? "Unnamed asset"),
      type: String(row.asset_type ?? "other"),
      value: Number(row.value_minor ?? 0) / 100,
    })),
  };
}

export default async function AssetsPage() {
  await connection();
  const portfolio = await getLatestAssets();

  if (!portfolio) {
    return (
      <main className="flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-semibold">Assets</h1>
          <p className="text-muted-foreground mt-1">No portfolio snapshot is stored in Relate yet.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Assets</h1>
        <p className="text-muted-foreground mt-1">
          Your holdings in the latest portfolio snapshot.
          {portfolio.date ? ` As of ${portfolio.date}.` : ""}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardDescription>Portfolio value</CardDescription>
          <CardTitle className="text-2xl">
            {currencyFormat.format(portfolio.total)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {portfolio.assets.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-3 pr-4 font-medium">Asset</th>
                    <th className="py-3 pr-4 font-medium">Type</th>
                    <th className="py-3 pr-4 text-right font-medium">Value</th>
                    <th className="py-3 text-right font-medium">Allocation</th>
                  </tr>
                </thead>
                <tbody>
                  {portfolio.assets.map((asset) => (
                    <tr key={asset.assetId} className="border-b last:border-0">
                      <td className="py-3 pr-4">
                        <div className="font-medium">{asset.name}</div>
                        <div className="text-muted-foreground text-xs">{asset.symbol}</div>
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {formatAssetType(asset.type)}
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums">
                        {currencyFormat.format(asset.value)}
                      </td>
                      <td className="py-3 text-right tabular-nums">
                        {portfolio.total > 0
                          ? `${((asset.value / portfolio.total) * 100).toFixed(1)}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-muted-foreground py-8 text-center">
              No assets were found in the latest Relate snapshot.
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
