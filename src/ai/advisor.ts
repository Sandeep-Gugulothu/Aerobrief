import type { Connection } from "@relate/relate";
import { rankMemoriesViaCpp } from "@/src/memory/cpp-bridge";
import { resolveUserId, ValidationError } from "@/src/memory/service";
import { listDecisionsWithContext } from "@/src/relate/repository";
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
  const allMemories = listDecisionsWithContext(input.conn, userId);

  const { rankedMemories, prompt, fallback, engine } = rankMemoriesViaCpp(
    question,
    allMemories
  );

  // Send only the top 5 most relevant connected memories to minimize external context exposure (NFR-04)
  const topMemories = rankedMemories.slice(0, 5);

  const aiResult =
    topMemories.length > 0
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

  return {
    answer: aiResult?.answer ?? fallback,
    mode: aiResult?.mode ?? "cpp-fallback",
    engine,
    prompt_used: prompt,
    supporting_memories: topMemories,
  };
}
