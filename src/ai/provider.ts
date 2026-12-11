export type AIProviderName = "openai" | "gemini";

export interface ProviderRequest {
  systemPrompt: string;
  userPrompt: string;
  provider?: AIProviderName;
  apiKey?: string;
  model?: string;
}

export interface ProviderResult {
  answer: string;
  mode: AIProviderName;
}

const SYSTEM_INSTRUCTIONS =
  "You are AeroBrief, a connected financial memory advisor. " +
  "Answer the user's question ONLY from the provided Relate retrieval context. " +
  "Use the recorded connection names when explaining why facts belong together. Distinguish confirmed facts from inferred records, cite dates and evidence sources, and say when a fact or relationship is not recorded. " +
  "Never claim that timing proves causation, never invent goal progress or missing values, and do not treat the full conversation as stored unless it is present in the returned context. " +
  "When the user is considering selling an asset, summarize its recorded position, linked goal and investment decision, the preference and evidence behind that decision when present, recent sales of other assets, and dated cash-like holdings when present. Explicitly say when any of these are missing, distinguish saved portfolio context from live wallet or market data, and finish by asking whether sale proceeds or idle cash are planned for a goal. " +
  "When the context says live market data or a wallet movement is not verified, say so plainly. Do not invent current prices, market conditions, or a recommendation to buy or sell.";

function resolveProviderConfig(req: ProviderRequest): {
  provider: AIProviderName;
  apiKey: string;
  model: string;
} | null {
  const preferred =
    req.provider ??
    (process.env.LLM_PROVIDER === "gemini" ? "gemini" : "openai");

  if (preferred === "gemini") {
    const key = (req.apiKey || process.env.GEMINI_API_KEY || "").trim();
    if (!key) return null;
    return {
      provider: "gemini",
      apiKey: key,
      model: (req.model || process.env.LLM_MODEL || "gemini-2.5-flash").trim(),
    };
  }

  const openaiKey = (req.apiKey || process.env.OPENAI_API_KEY || "").trim();
  if (openaiKey) {
    return {
      provider: "openai",
      apiKey: openaiKey,
      model: (req.model || process.env.LLM_MODEL || "gpt-4o-mini").trim(),
    };
  }

  // Automatic fallback to Gemini env key if OpenAI key isn't set
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (geminiKey) {
    return {
      provider: "gemini",
      apiKey: geminiKey,
      model: (req.model || process.env.LLM_MODEL || "gemini-2.5-flash").trim(),
    };
  }

  return null;
}

export function getConfiguredProviderStatus(): {
  configured: boolean;
  provider: AIProviderName | "none";
} {
  if (process.env.OPENAI_API_KEY?.trim()) {
    return { configured: true, provider: "openai" };
  }
  if (process.env.GEMINI_API_KEY?.trim()) {
    return { configured: true, provider: "gemini" };
  }
  return { configured: false, provider: "none" };
}

export async function generateAdvisorCompletion(
  req: ProviderRequest,
  fetchImpl: typeof fetch = fetch
): Promise<ProviderResult | null> {
  const cfg = resolveProviderConfig(req);
  if (!cfg) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    if (cfg.provider === "openai") {
      const res = await fetchImpl("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0.2,
          messages: [
            { role: "system", content: req.systemPrompt || SYSTEM_INSTRUCTIONS },
            { role: "user", content: req.userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) return null;
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content?.trim();
      return text ? { answer: text, mode: "openai" } : null;
    }

    // Gemini generateContent endpoint
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: req.systemPrompt || SYSTEM_INSTRUCTIONS }],
        },
        contents: [{ role: "user", parts: [{ text: req.userPrompt }] }],
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text ? { answer: text, mode: "gemini" } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export { SYSTEM_INSTRUCTIONS };
