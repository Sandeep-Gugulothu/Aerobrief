import { createUIMessageStream, createUIMessageStreamResponse, type UIMessage } from "ai";
import { askAdvisor } from "@/src/ai/advisor";
import { handleApiError } from "@/src/memory/http";
import { getServerUserId } from "@/src/memory/server-user";
import { getRelateConnection } from "@/src/relate/client";

type TraceConnection = {
  relationship: string;
  nodeId: string;
  nodeType: string;
  label: string;
  direction: "outgoing" | "incoming";
};

type GraphTrace = {
  intent: string;
  engine: "cpp" | "ts-fallback";
  primaryNodeId: string;
  primaryType: "Decision" | "Asset";
  primaryLabel: string;
  connections: TraceConnection[];
};

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function text(value: unknown): string {
  return value == null ? "" : String(value);
}

function buildGraphTrace(serializedContext: string, engine: GraphTrace["engine"]): GraphTrace | null {
  let context: Record<string, unknown> | null = null;
  try {
    context = record(JSON.parse(serializedContext));
  } catch {
    return null;
  }
  const connections: TraceConnection[] = [];
  const add = (value: unknown, relationship: string, nodeType: string, idKey: string, labelKey: string, direction: TraceConnection["direction"]) => {
    if (!Array.isArray(value)) return;
    for (const item of value) {
      const linked = record(item);
      if (!linked) continue;
      const nodeId = text(linked[idKey]);
      const label = text(linked[labelKey]);
      if (nodeId && label) connections.push({ relationship, nodeId, nodeType, label, direction });
    }
  };

  if (!Array.isArray(context?.records)) return null;
  const first = record(context.records[0]);
  if (!first) return null;

  if (context.intent === "decision_context") {
    const primaryNodeId = text(first.decision_id);
    if (!primaryNodeId) return null;
    add(first.goals, "MOTIVATED_BY", "Goal", "goal_id", "title", "outgoing");
    add(first.involvements, "INVOLVES", "Asset", "asset_id", "name", "outgoing");
    add(first.preferences, "INFLUENCED_BY", "Preference", "preference_id", "value", "outgoing");
    add(first.evidence, "SUPPORTED_BY", "Evidence", "evidence_id", "content", "outgoing");
    add(first.events, "RECORDED_DECISION", "PortfolioEvent", "event_id", "title", "incoming");
    add(first.revisions, "REVISED_BY", "Decision", "revised_by", "revision", "incoming");
    return {
      intent: "decision_context", engine, primaryNodeId, primaryType: "Decision",
      primaryLabel: text(first.description) || "Investment decision", connections: connections.slice(0, 8),
    };
  }

  if (context.intent === "asset_context") {
    const asset = record(first.asset);
    const primaryNodeId = text(asset?.asset_id);
    if (!primaryNodeId) return null;
    add(first.connected_goals, "SUPPORTS_GOAL", "Goal", "goal_id", "title", "outgoing");
    add(first.decisions, "INVOLVES", "Decision", "decision_id", "description", "incoming");
    return {
      intent: "asset_context", engine, primaryNodeId, primaryType: "Asset",
      primaryLabel: text(asset?.name) || text(asset?.symbol) || "Asset", connections: connections.slice(0, 8),
    };
  }
  return null;
}

function getLatestQuestion(messages: UIMessage[]): string {
  const latestUserMessage = [...messages].reverse().find((message) => message.role === "user");
  return latestUserMessage?.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join(" ")
    .trim() ?? "";
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { messages?: UIMessage[] };
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const question = getLatestQuestion(messages);
    if (!question) {
      return Response.json({ error: "Enter a question to search your financial graph." }, { status: 400 });
    }

    const result = await askAdvisor({
      conn: getRelateConnection(),
      userId: await getServerUserId(),
      question,
    });
    const graphTrace = buildGraphTrace(result.retrieval_context ?? "", result.engine);

    const stream = createUIMessageStream({
      execute: ({ writer }) => {
        const textId = crypto.randomUUID();
        writer.write({
          type: "start",
          messageId: crypto.randomUUID(),
          ...(graphTrace ? { messageMetadata: { graphTrace } } : {}),
        });
        writer.write({ type: "text-start", id: textId });
        writer.write({ type: "text-delta", id: textId, delta: result.answer });
        writer.write({ type: "text-end", id: textId });
        writer.write({ type: "finish", finishReason: "stop" });
        writer.setOutcome({ status: "completed" });
      },
      onError: () => "Couldn’t retrieve an answer from your Relate graph.",
    });

    return createUIMessageStreamResponse({ stream });
  } catch (error) {
    return handleApiError(error);
  }
}
