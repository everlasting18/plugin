import type { RewriteRequest } from "../../types/content.ts";
import { ApiError, readString } from "../../utils/http.ts";

const VALID_INSTRUCTIONS = new Set(["improve", "shorter", "longer", "simpler", "rewrite"]);

export function parseRewriteRequest(body: Record<string, unknown>): RewriteRequest {
  const text = readString(body.text);
  const instruction = readString(body.instruction, "improve");

  if (!text.trim()) {
    throw new ApiError(400, "missing_text", "Vui lòng cung cấp đoạn văn muốn rewrite.");
  }

  if (text.length > 5000) {
    throw new ApiError(400, "text_too_long", "Đoạn văn quá dài. Tối đa 5.000 ký tự.");
  }

  if (!VALID_INSTRUCTIONS.has(instruction)) {
    throw new ApiError(400, "invalid_instruction", "Lệnh không hợp lệ.");
  }

  return { text, instruction };
}
