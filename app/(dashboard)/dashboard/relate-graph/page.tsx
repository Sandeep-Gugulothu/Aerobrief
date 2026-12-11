import { connection } from "next/server";

import { RelateGraphExplorer } from "@/components/dashboard/relate-graph/graph-explorer";
import { getRelateConnection } from "@/src/relate/client";
import { getServerUserId } from "@/src/memory/server-user";
import { getGraphForUser } from "@/src/relate/repository";

export default async function RelateGraphPage({
  searchParams,
}: {
  searchParams: Promise<{ node?: string | string[] }>;
}) {
  await connection();
  const params = await searchParams;
  const initialNodeId = typeof params.node === "string" ? params.node : null;
  const conn = getRelateConnection();
  const graph = getGraphForUser(conn, await getServerUserId());

  return <RelateGraphExplorer graph={graph} initialNodeId={initialNodeId} />;
}
