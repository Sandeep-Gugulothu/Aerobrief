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
  "Answer the user's question ONLY using the provided connected financial memories (goals, decisions, assets, preferences, and supporting evidence). " +
  "Distinguish [confirmed] facts from [inferred] notes, cite the relevant goal and evidence source, and clearly state if information is missing.";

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
