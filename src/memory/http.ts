import { NextResponse } from "next/server";
import { resolveUserId, ValidationError } from "./service";

export function getUserIdFromRequest(req: Request, bodyUserId?: string): string {
  const headerUserId = req.headers.get("x-user-id");
  const url = new URL(req.url);
  const queryUserId = url.searchParams.get("user_id");
  return resolveUserId(bodyUserId ?? headerUserId ?? queryUserId);
}

export async function parseJsonBody<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json(
    { error: "An internal error occurred while processing the request." },
    { status: 500 }
  );
}
