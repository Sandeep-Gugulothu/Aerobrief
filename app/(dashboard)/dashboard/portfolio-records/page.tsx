import { Suspense } from "react";
import { connection } from "next/server";

import { PortfolioGraph } from "@/components/dashboard/portfolio-records/portfolio-graph";
import { Skeleton } from "@/components/ui/custom/skeleton";
import { getGraphForUser } from "@/src/relate/repository";
import { getRelateConnection } from "@/src/relate/client";
import { DEFAULT_USER_ID } from "@/src/memory/service";

interface SnapshotRecord {
  snapshotId: string;
  date: string;
  total: number;
  currency: string;
  assets: Array<{
    assetId: string;
    symbol: string;
    name: string;
    type: string;
    value: number;
  }>;
}

async function getPortfolioRecords() {
  const conn = getRelateConnection();
  const rows = conn.query(
    `MATCH (s:PortfolioSnapshot {user_id: $userId})
     OPTIONAL MATCH (a:Asset)-[obs:OBSERVED_IN]->(s)
     RETURN s.snapshot_id AS snapshot_id,
            s.snapshot_date AS snapshot_date,
            s.currency AS currency,
            a.asset_id AS asset_id,
            a.symbol AS symbol,
            a.name AS asset_name,
            a.asset_type AS asset_type,
            obs.value_minor AS asset_value_minor
     ORDER BY s.snapshot_date ASC`,
    { userId: DEFAULT_USER_ID },
  ).rows;

  const byId = new Map<string, SnapshotRecord>();
  for (const row of rows) {
    const id = String(row.snapshot_id ?? "");
    const date = String(row.snapshot_date ?? "");
    if (!id || !date) continue;
    const snapshot = byId.get(id) ?? {
      snapshotId: id,
      date,
      total: 0,
      currency: String(row.currency ?? "INR"),
      assets: [],
    };
    const assetValue = Number(row.asset_value_minor ?? 0) / 100;
    if (row.asset_id && assetValue > 0) {
      snapshot.total += assetValue;
      snapshot.assets.push({
        assetId: String(row.asset_id),
        symbol: String(row.symbol ?? "—"),
        name: String(row.asset_name ?? "Unnamed asset"),
        type: String(row.asset_type ?? "other"),
        value: assetValue,
      });
    }
    byId.set(id, snapshot);
  }

  const snapshots = [...byId.values()].sort((a, b) => a.date.localeCompare(b.date));
  const graph = getGraphForUser(conn, DEFAULT_USER_ID);

  return { snapshots, graph };
}

export default function PortfolioRecordsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[42rem]" />}>
      <PortfolioRecordsContent />
    </Suspense>
  );
}

async function PortfolioRecordsContent() {
  await connection();
  const data = await getPortfolioRecords();

  return (
    <main className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Portfolio Records</h1>
        <p className="text-muted-foreground mt-1">
          Explore how daily values, holdings, and investment decisions connect.
        </p>
      </div>
      <PortfolioGraph snapshots={data.snapshots} graph={data.graph} />
    </main>
  );
}
