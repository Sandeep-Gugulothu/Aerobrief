import { NextResponse } from "next/server";
import { getUserIdFromRequest, handleApiError, parseJsonBody } from "@/src/memory/http";
import {
  createPreferenceMemory,
  listPreferences,
  type CreatePreferenceRequest,
} from "@/src/memory/service";
import { checkpointRelate, getRelateConnection } from "@/src/relate/client";

export async function GET(req: Request) {
  try {
    const userId = getUserIdFromRequest(req);
    const conn = getRelateConnection();
    const preferences = listPreferences(conn, userId);
    return NextResponse.json({ user_id: userId, preferences });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody<CreatePreferenceRequest>(req);
    const userId = getUserIdFromRequest(req, body.user_id);
    const conn = getRelateConnection();
    const preference = createPreferenceMemory(conn, { ...body, user_id: userId });
    checkpointRelate();
    return NextResponse.json({ preference }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
