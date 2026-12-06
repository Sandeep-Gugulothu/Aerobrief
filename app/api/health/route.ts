import { NextResponse } from "next/server";
import { getConfiguredProviderStatus } from "@/src/ai/provider";
import { isCppEngineAvailable } from "@/src/memory/cpp-bridge";
import { getRelateConnection } from "@/src/relate/client";

export async function GET() {
  try {
    const conn = getRelateConnection();
    const res = conn.query("RETURN 1 AS ok");
    const relateOk = res.rows[0]?.ok === 1;
    const ai = getConfiguredProviderStatus();

    return NextResponse.json({
      status: relateOk ? "ok" : "degraded",
      relate: { connected: relateOk },
      cpp_engine: { available: isCppEngineAvailable() },
      ai_provider: ai,
    });
  } catch {
    return NextResponse.json(
      { status: "error", relate: { connected: false } },
      { status: 500 }
    );
  }
}
