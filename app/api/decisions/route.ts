import { NextResponse } from "next/server";
import { getUserIdFromRequest, handleApiError, parseJsonBody } from "@/src/memory/http";
import {
  createDecisionMemory,
  listDecisionsWithContext,
  type CreateDecisionRequest,
} from "@/src/memory/service";
import { checkpointRelate, getRelateConnection } from "@/src/relate/client";

export async function GET(req: Request) {
  try {
    const userId = getUserIdFromRequest(req);
    const conn = getRelateConnection();
    const decisions = listDecisionsWithContext(conn, userId);
    return NextResponse.json({ user_id: userId, decisions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody<CreateDecisionRequest>(req);
    const userId = getUserIdFromRequest(req, body.user_id);
    const conn = getRelateConnection();
    const decision = createDecisionMemory(conn, { ...body, user_id: userId });
    checkpointRelate();
    return NextResponse.json({ decision }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
