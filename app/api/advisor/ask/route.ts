import { NextResponse } from "next/server";
import { askAdvisor } from "@/src/ai/advisor";
import type { AIProviderName } from "@/src/ai/provider";
import { getUserIdFromRequest, handleApiError, parseJsonBody } from "@/src/memory/http";
import { getRelateConnection } from "@/src/relate/client";

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody<{
      user_id?: string;
      question: string;
      provider?: AIProviderName;
      api_key?: string;
      model?: string;
    }>(req);

    const userId = getUserIdFromRequest(req, body.user_id);
    const conn = getRelateConnection();

    const result = await askAdvisor({
      conn,
      userId,
      question: body.question,
      provider: body.provider,
      apiKey: body.api_key,
      model: body.model,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
