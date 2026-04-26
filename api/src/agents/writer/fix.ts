import { aiComplete } from "../../shared/ai/openrouter.ts";
import { WRITER_SYSTEM_PROMPT } from "../../shared/prompts/system.ts";
import { logger } from "../../shared/logs/logger.ts";
import { writerMaxTokens } from "./prompt.ts";
import type { WriterResult } from "./run.ts";

/**
 * Targeted Fix Writer:
 * Chỉ sửa đúng các lỗi cấu trúc từ reviewGate — không editorial review, không full rewrite.
 * Giữ nguyên toàn bộ nội dung, giọng văn, cấu trúc còn lại.
 */
export async function runTargetedFix(
  content: string,
  failures: string[],
  keyword: string,
  length: string,
  language: string,
  onChunk?: (text: string) => void,
): Promise<WriterResult> {
  onChunk?.("[Fix] Đang sửa lỗi cấu trúc...\n");

  const outputLanguage = language === "en" ? "English" : "Tiếng Việt";
  const fixList = failures.map((f) => `- ${f}`).join("\n");

  const prompt = `# ROLE
Bạn là WordPress content formatter. Nhiệm vụ DUY NHẤT là sửa đúng các lỗi cấu trúc được liệt kê.

# LỖI CẤU TRÚC CẦN SỬA:
${fixList}

# QUY TẮC TUYỆT ĐỐI:
- Chỉ sửa đúng những gì được liệt kê ở trên
- Giữ nguyên 100% nội dung, giọng văn, số liệu, ví dụ, cấu trúc H2 còn lại
- KHÔNG thêm phần không liên quan đến lỗi
- KHÔNG viết lại bài — chỉ fix cấu trúc
- Output phải là bài hoàn chỉnh dạng Gutenberg HTML, bằng ${outputLanguage}
- Keyword chính: "${keyword}"

# BÀI VIẾT CẦN SỬA:
${content}`;

  const maxTokens = writerMaxTokens(length);
  const aiStart = Date.now();

  const rawContent = await aiComplete(prompt, {
    maxTokens,
    systemPrompt: WRITER_SYSTEM_PROMPT,
    temperature: 0.2,
  });

  const aiMs = Date.now() - aiStart;

  // Extract title từ H1
  let title = "";
  const h1Match = rawContent.match(/<h1[^>]*>(.*?)<\/h1>/i);
  if (h1Match) {
    title = h1Match[1].replace(/<[^>]+>/g, "").trim();
  }

  onChunk?.(`[Fix] Hoàn tất — ${rawContent.length} ký tự.\n`);
  logger.debug("targeted fix completed", {
    durationMs: aiMs,
    failures: failures.length,
    contentLength: rawContent.length,
  });

  return { content: rawContent, title };
}
