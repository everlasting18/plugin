import {
  DEFAULT_CONTENT_AUDIENCE,
  DEFAULT_CONTENT_FRAMEWORK,
  DEFAULT_CONTENT_LANGUAGE,
  DEFAULT_CONTENT_LENGTH,
  DEFAULT_CONTENT_TONE,
  DEFAULT_WEB_SEARCH,
} from "../../config/content.ts";
import type { OrchestratorInput } from "../../types/content.ts";
import { readBoolean, readNumber, readOptionalTrimmedString, readString } from "../../utils/http.ts";

export function parseGenerateInput(body: Record<string, unknown>): OrchestratorInput {
  const keyword = readString(body.keyword);
  const tone = readString(body.tone, DEFAULT_CONTENT_TONE);
  const audience = readString(body.audience, DEFAULT_CONTENT_AUDIENCE);
  const language = readString(body.language, DEFAULT_CONTENT_LANGUAGE);
  const framework = readString(body.framework, DEFAULT_CONTENT_FRAMEWORK);
  const niche = readOptionalTrimmedString(body.niche);
  const length = readString(body.length, DEFAULT_CONTENT_LENGTH);
  const webSearch = readBoolean(body.webSearch, DEFAULT_WEB_SEARCH);
  const count = Math.min(Math.max(readNumber(body.count, 1), 1), 3);

  return {
    keyword,
    tone,
    count,
    audience,
    language,
    framework,
    niche,
    length,
    webSearch,
  };
}
