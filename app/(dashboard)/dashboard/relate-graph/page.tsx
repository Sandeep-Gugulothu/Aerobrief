import { connection } from "next/server";

import { RelateGraphExplorer } from "@/components/dashboard/relate-graph/graph-explorer";
import { getRelateConnection } from "@/src/relate/client";
import { getServerUserId } from "@/src/memory/server-user";
import { getGraphForUser } from "@/src/relate/repository";

export default async function RelateGraphPage() {
  await connection();
  const conn = getRelateConnection();
  const graph = getGraphForUser(conn, await getServerUserId());

  return <RelateGraphExplorer graph={graph} />;
}
