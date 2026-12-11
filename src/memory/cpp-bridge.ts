import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { DecisionWithContext, RankedMemoryDTO } from "@/src/relate/types";

export interface CppValidationResult {
  valid: boolean;
  error: string;
  id: string;
  engine: "cpp" | "ts-fallback";
}

export interface CppRankOutput {
  ranked: Array<{
    decision_id: string;
    score: number;
    matched_terms: string[];
  }>;
  prompt: string;
  fallback: string;
  engine: "cpp" | "ts-fallback";
}

export type RetrievalIntent =
  | "portfolio_value"
  | "portfolio_allocation"
  | "portfolio_history"
  | "goals"
  | "goal_context"
  | "asset_context"
  | "asset_history"
  | "decision_context"
  | "evidence"
  | "preference_context"
  | "events"
  | "profile"
  | "notes"
  | "journey";

const RETRIEVAL_INTENTS = new Set<RetrievalIntent>([
  "portfolio_value", "portfolio_allocation", "portfolio_history", "goals",
  "goal_context", "asset_context", "asset_history", "decision_context",
  "evidence", "preference_context", "events", "profile", "notes", "journey",
]);

let verifiedCppBinary: string | null | undefined;

function classifyRetrievalIntentFallback(query: string): RetrievalIntent {
  const q = query.toLowerCase();
  if (/\b(sell|selling|sold|sale|liquidate)\b/.test(q) && /\b(asset|holding|position|bitcoin|btc|crypto|gold|etf|stock|property)\b/.test(q)) return "asset_context";
  if (/saved thought|planning note|what did i discuss|what did i ask aero|conversation|saved notes|notes about|what notes|my notes/.test(q)) return "notes";
  if (/what happened|happened before|happened after|around this time|around a portfolio change|portfolio events|salary|income received|rental income|cashflow|cash flow/.test(q)) return "events";
  if (/risk preference|risk tolerance|preference|what do i prefer|conservative|aggressive|moderate risk/.test(q)) return "preference_context";
  if (/research|evidence|source|what supported|supporting evidence|what did i conclude/.test(q)) return "evidence";
  if (/goal|goals|target|down payment|retirement|house|car|iphone|emergency fund/.test(q) && /progress|how far|coverage|how much toward|funded|at risk|fund this|what supports|connected to|linked assets|which assets|value of assets|done toward|actions toward|for this goal|goal behind|which decisions support|decisions for my goal|support my goal|covered|assets are linked|assets linked to this goal|decisions are recorded for my goal/.test(q)) return "goal_context";
  if (/why did i|why did we|why i chose|reason for|decision|investment action|what did i decide|change my mind|revised|supersed/.test(q)) return "decision_context";
  if (/goal|goals|target|down payment|retirement|house|car|iphone|emergency fund/.test(q)) {
    if (/progress|how far|coverage|how much toward|funded|at risk|fund this|what supports/.test(q)) return "goal_context";
    return "goals";
  }
  if (/allocation|asset mix|portfolio mix|percentage|weight of|weights|diversification|contribute most|largest holdings|top assets|what makes up my portfolio/.test(q)) return "portfolio_allocation";
  if (/cost basis|bought for|purchase price|sell history|over time|what is this asset worth|what did i pay/.test(q)) return "asset_history";
  if (/history|over the last|over the past|trend|how has|changed between|change over|lowest|highest|performance|fell|rose|dropped|gained|lost|declined|increased/.test(q)) {
    if (/asset|gold|bitcoin|btc|reit|etf|stock|crypto|property|land/.test(q)) return "asset_history";
    return "portfolio_history";
  }
  if (/worth|net worth|portfolio value|total value|how much do i have/.test(q)) return "portfolio_value";
  if (/event|happened|salary|income received|rental income|cashflow|cash flow|around this time/.test(q)) return "events";
  if (/profile|yearly income|age band|financial situation/.test(q)) return "profile";
  if (/tell me about|describe this|details for/.test(q) && !/goal|goals/.test(q)) return "asset_context";
  if (/note|notes/.test(q)) return "notes";
  if (/asset|holding|investment|own|position|ticker|symbol|gold|bitcoin|btc|reit|etf|stock|crypto|property|land/.test(q)) return "asset_context";
  if (/journey|everything|show me all|story so far/.test(q)) return "journey";
  return "decision_context";
}

export function classifyRetrievalQuestion(query: string): {
  intent: RetrievalIntent;
  engine: "cpp" | "ts-fallback";
} {
  const question = query.toLowerCase();
  const saleReview = /\b(sell|selling|sold|sale|liquidate)\b/.test(question) &&
    /\b(asset|holding|position|bitcoin|btc|crypto|gold|etf|stock|property)\b/.test(question);
  const raw = invokeCpp(["--classify-query"], `QUERY:${sanitizeLine(query)}`);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { intent?: string };
      if (parsed.intent && RETRIEVAL_INTENTS.has(parsed.intent as RetrievalIntent)) {
        const detectedIntent = parsed.intent as RetrievalIntent;
        const intent = saleReview ? "asset_context" : detectedIntent;
        return { intent, engine: detectedIntent === intent ? "cpp" : "ts-fallback" };
      }
    } catch {
      // Fall back to deterministic intent routing if the native binary is stale.
    }
  }
  return { intent: classifyRetrievalIntentFallback(query), engine: "ts-fallback" };
}

function getCppBinaryPath(): string | null {
  if (verifiedCppBinary !== undefined) return verifiedCppBinary;
  const candidates = [
    path.resolve(process.cwd(), "cpp", "build", "aerobrief_engine.exe"),
    path.resolve(process.cwd(), "cpp", "build", "aerobrief_engine"),
  ];
  for (const candidate of candidates) {
    if (!fs.existsSync(/*turbopackIgnore: true*/ candidate)) continue;
    try {
      const probe = execFileSync(/*turbopackIgnore: true*/ candidate, ["--classify-query"], {
        input: "QUERY:What is my portfolio worth now?",
        encoding: "utf8",
        timeout: 3000,
      });
      const parsed = JSON.parse(probe) as { intent?: string };
      if (parsed.intent === "portfolio_value") {
        verifiedCppBinary = candidate;
        return verifiedCppBinary;
      }
    } catch {
      // A present but stale or unlaunchable binary is not an available engine.
    }
  }
  verifiedCppBinary = null;
  return verifiedCppBinary;
}

function sanitizeLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function invokeCpp(args: string[], stdin: string): string | null {
  const bin = getCppBinaryPath();
  if (!bin) return null;

  try {
    return execFileSync(/*turbopackIgnore: true*/ bin, args, {
      input: stdin,
      encoding: "utf8",
      timeout: 5000,
    });
  } catch {
    return null;
  }
}

function fnv1aHex(userId: string, key: string): string {
  const combined = `${userId.trim()}::${key.trim()}`.toLowerCase();
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < combined.length; i += 1) {
    hash ^= BigInt(combined.charCodeAt(i) & 0xff);
    hash = (hash * prime) & mask;
  }
  return `mem-${hash.toString(16).padStart(16, "0")}`;
}

export function validateGoalViaCpp(
  userId: string,
  title: string,
  targetAmount: number,
  targetDate: string
): CppValidationResult {
  const stdin = [
    `USER_ID:${sanitizeLine(userId)}`,
    `TITLE:${sanitizeLine(title)}`,
    `AMOUNT:${Number.isFinite(targetAmount) ? targetAmount : 0}`,
    `DATE:${sanitizeLine(targetDate)}`,
  ].join("\n");

  const raw = invokeCpp(["--validate-goal"], stdin);
  if (raw) {
    const parsed = JSON.parse(raw) as { valid: boolean; error: string; id: string };
    return { ...parsed, engine: "cpp" };
  }

  if (!title.trim()) return { valid: false, error: "Goal title is required.", id: "", engine: "ts-fallback" };
  if (!(targetAmount > 0)) return { valid: false, error: "Target amount must be greater than zero.", id: "", engine: "ts-fallback" };
  if (!targetDate.trim()) return { valid: false, error: "Target date is required.", id: "", engine: "ts-fallback" };
  return { valid: true, error: "", id: fnv1aHex(userId, `goal:${title}`), engine: "ts-fallback" };
}

export function validateDecisionViaCpp(
  userId: string,
  description: string,
  reasoning: string,
  amount: number,
  decisionDate: string
): CppValidationResult {
  const stdin = [
    `USER_ID:${sanitizeLine(userId)}`,
    `DESC:${sanitizeLine(description)}`,
    `REASON:${sanitizeLine(reasoning)}`,
    `AMOUNT:${Number.isFinite(amount) ? amount : 0}`,
    `DATE:${sanitizeLine(decisionDate)}`,
  ].join("\n");

  const raw = invokeCpp(["--validate-decision"], stdin);
  if (raw) {
    const parsed = JSON.parse(raw) as { valid: boolean; error: string; id: string };
    return { ...parsed, engine: "cpp" };
  }

  if (!description.trim()) return { valid: false, error: "Decision description is required.", id: "", engine: "ts-fallback" };
  if (!reasoning.trim()) return { valid: false, error: "Decision reasoning is required.", id: "", engine: "ts-fallback" };
  if (!(amount > 0)) return { valid: false, error: "Investment amount must be greater than zero.", id: "", engine: "ts-fallback" };
  if (!decisionDate.trim()) return { valid: false, error: "Decision date is required.", id: "", engine: "ts-fallback" };
  return { valid: true, error: "", id: fnv1aHex(userId, `dec:${description}:${decisionDate}`), engine: "ts-fallback" };
}

export function validatePreferenceViaCpp(
  userId: string,
  category: string,
  value: string
): CppValidationResult {
  const stdin = [
    `USER_ID:${sanitizeLine(userId)}`,
    `CATEGORY:${sanitizeLine(category)}`,
    `VALUE:${sanitizeLine(value)}`,
  ].join("\n");

  const raw = invokeCpp(["--validate-preference"], stdin);
  if (raw) {
    const parsed = JSON.parse(raw) as { valid: boolean; error: string; id: string };
    return { ...parsed, engine: "cpp" };
  }

  if (!category.trim()) return { valid: false, error: "Preference category is required.", id: "", engine: "ts-fallback" };
  if (!value.trim()) return { valid: false, error: "Preference value is required.", id: "", engine: "ts-fallback" };
  return { valid: true, error: "", id: fnv1aHex(userId, `pref:${category}`), engine: "ts-fallback" };
}

export function rankMemoriesViaCpp(
  query: string,
  memories: DecisionWithContext[]
): { rankedMemories: RankedMemoryDTO[]; prompt: string; fallback: string; engine: "cpp" | "ts-fallback" } {
  const lines: string[] = [`QUERY:${sanitizeLine(query)}`];

  for (const item of memories) {
    const d = item.decision;
    lines.push("---RECORD---");
    lines.push(`ID:${sanitizeLine(d.decision_id)}`);
    lines.push(`DESC:${sanitizeLine(d.description)}`);
    lines.push(`REASON:${sanitizeLine(d.reasoning)}`);
    lines.push(`AMOUNT:${d.amount}`);
    lines.push(`CURRENCY:${sanitizeLine(d.currency)}`);
    lines.push(`DATE:${sanitizeLine(d.decision_date)}`);
    lines.push(`STATUS:${sanitizeLine(d.confirmation_status)}`);
    if (item.goal) {
      lines.push(`GOAL_ID:${sanitizeLine(item.goal.goal_id)}`);
      lines.push(`GOAL_TITLE:${sanitizeLine(item.goal.title)}`);
      lines.push(`GOAL_STATUS:${sanitizeLine(item.goal.status)}`);
    }
    if (item.asset) {
      lines.push(`ASSET_ID:${sanitizeLine(item.asset.asset_id)}`);
      lines.push(`ASSET_SYMBOL:${sanitizeLine(item.asset.symbol)}`);
      lines.push(`ASSET_NAME:${sanitizeLine(item.asset.name)}`);
      lines.push(`ASSET_TYPE:${sanitizeLine(item.asset.asset_type)}`);
    }
    for (const p of item.preferences) {
      lines.push(`PREF:${sanitizeLine(p.category)}|${sanitizeLine(p.value)}|${sanitizeLine(p.description)}`);
    }
    for (const ev of item.evidence) {
      lines.push(`EVIDENCE:${sanitizeLine(ev.evidence_id)}|${sanitizeLine(ev.source)}|${sanitizeLine(ev.content)}`);
    }
  }

  const raw = invokeCpp(["--rank"], lines.join("\n"));
  const byId = new Map(memories.map((m) => [m.decision.decision_id, m]));

  if (raw) {
    const parsed = JSON.parse(raw) as Omit<CppRankOutput, "engine">;
    const rankedMemories: RankedMemoryDTO[] = [];
    for (const entry of parsed.ranked) {
      const mem = byId.get(entry.decision_id);
      if (mem) {
        rankedMemories.push({
          ...mem,
          relevance_score: entry.score,
          matched_terms: entry.matched_terms,
        });
      }
    }
    return {
      rankedMemories,
      prompt: parsed.prompt,
      fallback: parsed.fallback,
      engine: "cpp",
    };
  }

  // Deterministic TS fallback mirroring C++ logic if binary is absent
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);

  const rankedMemories: RankedMemoryDTO[] = memories
    .map((m) => {
      const text = [
        m.decision.description,
        m.decision.reasoning,
        m.goal?.title ?? "",
        m.asset?.symbol ?? "",
        m.asset?.name ?? "",
      ]
        .join(" ")
        .toLowerCase();
      const matched = tokens.filter((t) => text.includes(t));
      const score =
        matched.length * 10 +
        (m.goal ? 2 : 0) +
        (m.asset ? 2 : 0) +
        (m.evidence.length > 0 ? 2 : 0);
      return { ...m, relevance_score: score, matched_terms: matched };
    })
    .sort((a, b) => b.relevance_score - a.relevance_score);

  const top = rankedMemories[0];
  const fallback = top
    ? `Based on your connected financial memories (${top.decision.confirmation_status}), you recorded: "${top.decision.description}" (${top.decision.amount} ${top.decision.currency} on ${top.decision.decision_date}).\n\nReasoning: ${top.decision.reasoning}.${top.goal ? `\nConnected Goal: ${top.goal.title}.` : ""}`
    : `No connected financial memories were found for: "${query}".`;

  const prompt = `Question: ${query}\n\nConnected Financial Memories:\n${rankedMemories
    .map((r) => `- [${r.decision.confirmation_status}] ${r.decision.description} (${r.decision.reasoning})`)
    .join("\n")}`;

  return { rankedMemories, prompt, fallback, engine: "ts-fallback" };
}

export function isCppEngineAvailable(): boolean {
  return getCppBinaryPath() !== null;
}
