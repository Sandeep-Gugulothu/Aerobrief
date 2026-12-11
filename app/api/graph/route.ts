import { NextResponse } from "next/server";
import { getUserIdFromRequest, handleApiError } from "@/src/memory/http";
import { getRelateConnection } from "@/src/relate/client";
import { getGraphForUser } from "@/src/relate/repository";

export async function GET(req: Request) {
  try {
    const userId = getUserIdFromRequest(req);
    const conn = getRelateConnection();
    const graph = getGraphForUser(conn, userId);

    const counts: Record<string, number> = {};
    for (const node of graph.nodes) {
      counts[node.type] = (counts[node.type] ?? 0) + 1;
    }

    return NextResponse.json({
      user_id: userId,
      ...graph,
      stats: {
        total_nodes: graph.nodes.length,
        total_edges: graph.edges.length,
        by_type: counts,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
