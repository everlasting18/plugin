import { Hono } from "hono";
import { parseRewriteRequest } from "./input.ts";
import { expectRecord, parseJsonBody } from "../../utils/http.ts";
import { rewritePrompt } from "./prompt.ts";
import { REWRITE_SYSTEM_PROMPT } from "../../shared/prompts/system.ts";
import { aiComplete } from "../../shared/ai/openrouter.ts";

const app = new Hono();

app.post("/", async (c) => {
  const body = expectRecord(await parseJsonBody(c));
  const input = parseRewriteRequest(body);
  const content = await aiComplete(rewritePrompt(input), {
    maxTokens: 800,
    systemPrompt: REWRITE_SYSTEM_PROMPT,
    temperature: 0.45,
  });
  return c.json({ success: true, content, original: input.text });
});

export default app;
