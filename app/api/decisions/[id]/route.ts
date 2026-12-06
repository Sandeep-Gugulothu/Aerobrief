import { NextResponse } from "next/server";
import { getUserIdFromRequest, handleApiError, parseJsonBody } from "@/src/memory/http";
import {
  deleteDecisionMemory,
  updateDecisionMemory,
} from "@/src/memory/service";
import { checkpointRelate, getRelateConnection } from "@/src/relate/client";
import type { ConfirmationStatus } from "@/src/relate/types";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await parseJsonBody<{
      user_id?: string;
      description?: string;
      reasoning?: string;
      amount?: number;
      currency?: string;
      decision_date?: string;
      confirmation_status?: ConfirmationStatus;
    }>(req);
    const userId = getUserIdFromRequest(req, body.user_id);
    const conn = getRelateConnection();
    const updated = updateDecisionMemory(conn, userId, id, body);
    if (!updated) {
      return NextResponse.json({ error: "Decision not found." }, { status: 404 });
    }
    checkpointRelate();
    return NextResponse.json({ decision: updated });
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
    const deleted = deleteDecisionMemory(conn, userId, id);
    if (!deleted) {
      return NextResponse.json({ error: "Decision not found." }, { status: 404 });
    }
    checkpointRelate();
    return NextResponse.json({ deleted: true, decision_id: id });
  } catch (error) {
    return handleApiError(error);
  }
}
