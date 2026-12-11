import { NextResponse } from "next/server";
import { DEFAULT_USER_ID, resolveUserId, ValidationError } from "./service";

export const USER_ID_COOKIE = "aerobrief_user_id";

export function getUserIdFromCookieHeader(cookieHeader?: string | null): string | null {
  const value = cookieHeader?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${USER_ID_COOKIE}=`))?.slice(USER_ID_COOKIE.length + 1);
  if (!value) return null;
  try { return resolveUserId(decodeURIComponent(value)); } catch { return null; }
}

export function getUserIdFromRequest(req: Request, bodyUserId?: string): string {
  const urlUserId = new URL(req.url).searchParams.get("user_id");
  const requested = req.headers.get("x-user-id")
    ?? getUserIdFromCookieHeader(req.headers.get("cookie"))
    ?? urlUserId
    ?? bodyUserId;
  return resolveUserId(requested ?? DEFAULT_USER_ID);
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
