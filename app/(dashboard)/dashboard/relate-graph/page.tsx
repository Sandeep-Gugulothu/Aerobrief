import { connection } from "next/server";

import { RelateGraphExplorer } from "@/components/dashboard/relate-graph/graph-explorer";
import { getRelateConnection } from "@/src/relate/client";
import { DEFAULT_USER_ID } from "@/src/memory/service";
import { getGraphForUser } from "@/src/relate/repository";

export default async function RelateGraphPage() {
  await connection();
  const conn = getRelateConnection();
  const graph = getGraphForUser(conn, DEFAULT_USER_ID);

  return (
    <main className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Relate Graph</h1>
        <p className="text-muted-foreground mt-1">Explore how the portfolio’s snapshots, assets, decisions, goals, preferences, and evidence connect in Relate.</p>
      </div>
      <RelateGraphExplorer graph={graph} />
    </main>
  );
}
