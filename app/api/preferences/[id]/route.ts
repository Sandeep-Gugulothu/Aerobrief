import { NextResponse } from "next/server";
import { getUserIdFromRequest, handleApiError } from "@/src/memory/http";
import { deletePreferenceMemory } from "@/src/memory/service";
import { checkpointRelate, getRelateConnection } from "@/src/relate/client";

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = getUserIdFromRequest(req);
    const conn = getRelateConnection();
    const deleted = deletePreferenceMemory(conn, userId, id);
    if (!deleted) {
      return NextResponse.json({ error: "Preference not found." }, { status: 404 });
    }
    checkpointRelate();
    return NextResponse.json({ deleted: true, preference_id: id });
  } catch (error) {
    return handleApiError(error);
  }
}
