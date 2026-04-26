import type { MetaRequest } from "../../types/content.ts";
import { ApiError, readString } from "../../utils/http.ts";

export function parseMetaRequest(body: Record<string, unknown>): MetaRequest {
  const title = readString(body.title);
  const content = readString(body.content);

  if (!title.trim()) {
    throw new ApiError(400, "missing_title", "Cần có tiêu đề bài viết.");
  }

  return { title, content };
}
