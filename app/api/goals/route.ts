import { NextResponse } from "next/server";
import { getUserIdFromRequest, handleApiError, parseJsonBody } from "@/src/memory/http";
import {
  createGoalMemory,
  listGoals,
  type CreateGoalRequest,
} from "@/src/memory/service";
import { checkpointRelate, getRelateConnection } from "@/src/relate/client";

export async function GET(req: Request) {
  try {
    const userId = getUserIdFromRequest(req);
    const conn = getRelateConnection();
    const goals = listGoals(conn, userId);
    return NextResponse.json({ user_id: userId, goals });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody<CreateGoalRequest>(req);
    const userId = getUserIdFromRequest(req, body.user_id);
    const conn = getRelateConnection();
    const goal = createGoalMemory(conn, { ...body, user_id: userId });
    checkpointRelate();
    return NextResponse.json({ goal }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
