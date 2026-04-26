import type { MetaRequest } from "../../types/content.ts";
import { META_SYSTEM_PROMPT } from "../../shared/prompts/system.ts";
import { metaPrompt } from "./prompt.ts";
import { ApiError } from "../../utils/http.ts";
import { aiComplete, parseJSON } from "../../shared/ai/openrouter.ts";

interface MetaResult {
  meta_title?: string;
  meta_description?: string;
}

export async function generateMeta(input: MetaRequest): Promise<{
  meta_title: string;
  meta_description: string;
}> {
  const excerpt = input.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600);
  const prompt = metaPrompt({ title: input.title, excerpt });
  const raw = await aiComplete(prompt, {
    maxTokens: 250,
    systemPrompt: META_SYSTEM_PROMPT,
    temperature: 0.2,
  });

  try {
    const data = parseJSON<MetaResult>(raw);
    return {
      meta_title: (data.meta_title || "").slice(0, 60),
      meta_description: (data.meta_description || "").slice(0, 160),
    };
  } catch {
    throw new ApiError(500, "parse_error", "Lỗi xử lý kết quả AI. Vui lòng thử lại.");
  }
}
