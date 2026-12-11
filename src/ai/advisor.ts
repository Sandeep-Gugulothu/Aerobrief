import type { Connection } from "@relate/relate";
import { rankMemoriesViaCpp } from "@/src/memory/cpp-bridge";
import { resolveUserId, ValidationError } from "@/src/memory/service";
import { retrieveRelateContext } from "@/src/relate/retrieval";
import type { AdvisorAnswerDTO } from "@/src/relate/types";
import {
  generateAdvisorCompletion,
  SYSTEM_INSTRUCTIONS,
  type AIProviderName,
} from "./provider";

export interface AskAdvisorInput {
  conn: Connection;
  userId?: string;
  question: string;
  provider?: AIProviderName;
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}

export async function askAdvisor(
  input: AskAdvisorInput
): Promise<AdvisorAnswerDTO> {
  const question = (input.question ?? "").trim();
  if (!question) {
    throw new ValidationError("Question is required.");
  }

  const userId = resolveUserId(input.userId);
  const retrieved = retrieveRelateContext(input.conn, userId, question);
  const isAssetSaleQuestion = retrieved.intent === "asset_context" && /\b(sell|selling|sold|sale|liquidate)\b/i.test(question);
  const richDecisionById = new Map((retrieved.records as Array<Record<string, unknown>>)
    .map((record) => [String(record.decision_id ?? ""), record]));
  let topMemories: ReturnType<typeof rankMemoriesViaCpp>["rankedMemories"] = [];
  let deterministicFallback: string | null = null;
  let prompt = JSON.stringify({ question, intent: retrieved.intent, records: retrieved.records, notes: retrieved.notes }, null, 2);
  let engine = retrieved.intent_engine;
  if (retrieved.decision_candidates.length) {
    const ranked = rankMemoriesViaCpp(question, retrieved.decision_candidates);
    topMemories = ranked.rankedMemories.slice(0, 5);
    deterministicFallback = ranked.fallback;
    engine = ranked.engine;
    prompt = JSON.stringify({
      question,
      intent: retrieved.intent,
      memories: topMemories.map((memory) => ({
        decision: memory.decision,
        goal: memory.goal,
        asset: memory.asset,
        preferences: memory.preferences,
        evidence: memory.evidence,
        graph_connections: richDecisionById.get(memory.decision.decision_id) ?? null,
        matched_terms: memory.matched_terms,
        relevance_score: memory.relevance_score,
      })),
      notes: retrieved.notes,
    }, null, 2);
  }

  const hasContext = retrieved.records.length > 0 || topMemories.length > 0;
  const returnedRecords = retrieved.decision_candidates.length
    ? topMemories.map((memory) => richDecisionById.get(memory.decision.decision_id) ?? memory)
    : retrieved.records;
  const retrievalContext = JSON.stringify({ intent: retrieved.intent, records: returnedRecords, notes: retrieved.notes }, null, 2);

  const aiResult =
    hasContext
      ? await generateAdvisorCompletion(
          {
            systemPrompt: SYSTEM_INSTRUCTIONS,
            userPrompt: prompt,
            provider: input.provider,
            apiKey: input.apiKey,
            model: input.model,
          },
          input.fetchImpl
        )
      : null;

  const firstRecord = retrieved.records[0] as Record<string, unknown> | undefined;
  return {
    answer: aiResult?.answer ?? (isAssetSaleQuestion ? (firstRecord ? assetSaleAnswer(firstRecord, retrieved.notes) : assetSaleMissingAnswer(retrieved.notes)) : topMemories[0] ? decisionAnswer(topMemories[0]) : deterministicFallback ?? fallbackAnswer(retrieved.intent, retrieved.records, topMemories.length)),
    mode: aiResult?.mode ?? "cpp-fallback",
    engine,
    retrieval_intent: retrieved.intent,
    retrieval_context: retrievalContext,
    prompt_used: prompt,
    supporting_memories: topMemories,
  };
}

function assetSaleMissingAnswer(notes: string[]): string {
  const lines = [
    "I couldn’t find a Bitcoin holding or a linked investment decision in your Relate records, so I can’t check which goal or preference it supports.",
    "I also couldn’t find saved recent sales of other assets or a cash-like holding in the latest snapshot.",
  ];
  if (notes.length) lines.push(notes.join(" "));
  lines.push("Have you planned what you’d do with the sale proceeds or any idle cash?");
  return lines.join("\n\n");
}

function assetSaleAnswer(record: Record<string, unknown>, notes: string[]): string {
  const asset = (record.asset ?? {}) as Record<string, unknown>;
  const name = String(asset.name ?? asset.symbol ?? "This asset");
  const symbol = asset.symbol ? ` (${String(asset.symbol)})` : "";
  const lines = [`You’re considering selling ${name}${symbol}. Here’s the relevant context I found in Relate.`];
  const positions = Array.isArray(record.latest_observations) ? record.latest_observations as Array<Record<string, unknown>> : [];
  const position = positions[0];
  if (position) {
    const quantity = position.quantity == null ? "quantity not recorded" : `${Number(position.quantity).toLocaleString("en-IN", { maximumFractionDigits: 8 })} units`;
    const value = position.value == null ? "value not recorded" : `₹${Number(position.value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
    lines.push(`Your latest recorded position is ${quantity}, valued at ${value} as of ${String(record.as_of ?? "a date not recorded")}.`);
  } else {
    lines.push("I don’t see this asset in your latest recorded snapshot.");
  }
  const decisions = Array.isArray(record.decisions) ? record.decisions as Array<Record<string, unknown>> : [];
  const latestDecision = decisions[0];
  if (latestDecision) {
    lines.push(`Your latest recorded decision for it was “${String(latestDecision.description ?? "investment decision")}” on ${String(latestDecision.date ?? "an undated record")}${latestDecision.reasoning ? `. Reason recorded: ${String(latestDecision.reasoning)}` : ""}.`);
    if (latestDecision.goal_title) lines.push(`That decision is connected to “${String(latestDecision.goal_title)}”.`);
  }
  const connectedGoals = Array.isArray(record.connected_goals) ? record.connected_goals as Array<Record<string, unknown>> : [];
  const goalNames = [...new Set(connectedGoals.map((goal) => String(goal.title ?? "")).filter(Boolean))];
  if (goalNames.length) lines.push(`The asset is also connected to these goals: ${goalNames.join(", ")}.`);

  const preferences = Array.isArray(record.preferences) ? record.preferences as Array<Record<string, unknown>> : [];
  const relevantPreferences = preferences.filter((item) => !latestDecision || item.decision_id === latestDecision.decision_id);
  if (relevantPreferences.length) {
    lines.push(`Preference recorded for that decision: ${relevantPreferences.map((item) => `${String(item.value ?? item.category)}${item.description ? ` — ${String(item.description)}` : ""}`).join("; ")}.`);
  }
  const evidence = Array.isArray(record.evidence) ? record.evidence as Array<Record<string, unknown>> : [];
  const relevantEvidence = evidence.filter((item) => !latestDecision || item.decision_id === latestDecision.decision_id);
  if (relevantEvidence.length) {
    lines.push(`Research or notes linked to it: ${relevantEvidence.map((item) => String(item.title ?? item.content ?? "Saved evidence")).join("; ")}.`);
  }

  const recentSales = Array.isArray(record.recent_sales) ? record.recent_sales as Array<Record<string, unknown>> : [];
  if (recentSales.length) {
    lines.push(`You’ve also recorded recent sales: ${recentSales.map((sale) => `${String(sale.asset_name ?? sale.asset_symbol)} on ${String(sale.date ?? "an undated record")}${sale.amount != null ? ` for ₹${Number(sale.amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : ""}`).join("; ")}.`);
  } else {
    lines.push("I don’t see a recent sale of another asset recorded in Relate.");
  }

  const cashLike = Array.isArray(record.cash_like_positions) ? record.cash_like_positions as Array<Record<string, unknown>> : [];
  if (cashLike.length) {
    const total = Number(record.cash_like_total ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
    lines.push(`Your latest snapshot (${String(record.cash_like_as_of ?? "date not recorded")}) shows ₹${total} in cash-like holdings: ${cashLike.map((position) => `${String(position.name ?? position.symbol)} ₹${Number(position.value ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`).join(", ")}.`);
  } else {
    lines.push("I don’t see a cash-like holding in your latest recorded snapshot.");
  }
  if (notes.length) lines.push(notes.join(" "));
  lines.push("Have you planned what you’d do with the sale proceeds or idle cash? Is that money meant for one of your goals, or would it sit unassigned for now?");
  return lines.join("\n\n");
}

function decisionAnswer(memory: ReturnType<typeof rankMemoriesViaCpp>["rankedMemories"][number]): string {
  const decision = memory.decision;
  const lines = [
    `You recorded “${decision.description}” on ${decision.decision_date}.`,
    decision.reasoning ? `Reason recorded: ${decision.reasoning}` : "No reason was recorded for this decision.",
  ];
  if (memory.asset) lines.push(`Asset: ${memory.asset.name} (${memory.asset.symbol}).`);
  if (memory.goal) lines.push(`Goal connected with MOTIVATED_BY: ${memory.goal.title}.`);
  if (memory.preferences.length) {
    lines.push(`Preference connected with INFLUENCED_BY: ${memory.preferences.map((item) => `${item.value}${item.description ? ` — ${item.description}` : ""}`).join("; ")}.`);
  } else {
    lines.push("No preference is connected to this decision.");
  }
  if (memory.evidence.length) {
    lines.push(`Evidence connected with SUPPORTED_BY: ${memory.evidence.map((item) => `${item.content}${item.source ? ` (${item.source})` : ""}`).join("; ")}.`);
  } else {
    lines.push("No supporting evidence is connected to this decision.");
  }
  return lines.join("\n\n");
}

function fallbackAnswer(intent: string, records: unknown[], decisionCount: number): string {
  if (decisionCount > 0) return `I found ${decisionCount} connected decision${decisionCount === 1 ? "" : "s"} in Relate. Their goals, assets, preferences, and evidence are included below.`;
  if (!records.length) return "I don't have a matching record in Relate yet.";
  const first = records[0] as Record<string, unknown>;
  if (intent === "portfolio_value") {
    const amount = Number(first.total_value ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
    return `Your recorded portfolio value is ₹${amount} as of ${String(first.as_of ?? "the latest snapshot")}. The total is calculated from the asset observations in Relate.`;
  }
  if (intent === "portfolio_allocation") {
    const assets = Array.isArray(first.assets) ? first.assets as Array<Record<string, unknown>> : [];
    const lines = assets.map((asset) => `${String(asset.name ?? asset.symbol ?? "Asset")}: ₹${Number(asset.value ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })} (${Number(asset.allocation_pct ?? 0).toFixed(1)}%)`);
    return `As of ${String(first.as_of ?? "the latest snapshot")}, your recorded allocation is:\n${lines.join("\n")}`;
  }
  return `Relate returned ${records.length} record${records.length === 1 ? "" : "s"} for this question. The connected details are included below.`;
}
