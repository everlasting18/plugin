import { Hono } from "hono";
import { parseMetaRequest } from "./input.ts";
import { expectRecord, parseJsonBody } from "../../utils/http.ts";
import { generateMeta } from "./service.ts";

const app = new Hono();

app.post("/", async (c) => {
  const body = expectRecord(await parseJsonBody(c));
  const input = parseMetaRequest(body);
  const result = await generateMeta(input);
  return c.json({ success: true, ...result });
});

export default app;
