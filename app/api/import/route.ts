import { NextResponse } from "next/server";
import { getUserIdFromRequest, handleApiError, parseJsonBody } from "@/src/memory/http";
import {
  importPortfolioJson,
  type PortfolioImportPayload,
} from "@/src/memory/service";
import { checkpointRelate, getRelateConnection } from "@/src/relate/client";

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody<PortfolioImportPayload>(req);
    const userId = getUserIdFromRequest(req, body.user?.user_id);
    const conn = getRelateConnection();
    const summary = importPortfolioJson(conn, body, userId);
    checkpointRelate();
    return NextResponse.json({ imported: true, ...summary }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
