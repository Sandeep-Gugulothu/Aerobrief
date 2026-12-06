import { NextResponse } from "next/server";
import { getUserIdFromRequest, handleApiError, parseJsonBody } from "@/src/memory/http";
import {
  deleteGoalMemory,
  updateGoalMemory,
  type CreateGoalRequest,
} from "@/src/memory/service";
import { checkpointRelate, getRelateConnection } from "@/src/relate/client";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await parseJsonBody<
      Partial<Omit<CreateGoalRequest, "user_id" | "goal_id">> & { user_id?: string }
    >(req);
    const userId = getUserIdFromRequest(req, body.user_id);
    const conn = getRelateConnection();
    const updated = updateGoalMemory(conn, userId, id, body);
    if (!updated) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }
    checkpointRelate();
    return NextResponse.json({ goal: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = getUserIdFromRequest(req);
    const conn = getRelateConnection();
    const deleted = deleteGoalMemory(conn, userId, id);
    if (!deleted) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }
    checkpointRelate();
    return NextResponse.json({ deleted: true, goal_id: id });
  } catch (error) {
    return handleApiError(error);
  }
}
