import app, { createApp } from "./app.ts";
import { config } from "./config/env.ts";
import { startLogCapture } from "./shared/logs/logStore.ts";

if (import.meta.main) {
  console.log(`[server] ContentAI API :${config.port}`);
  console.log(`[server] Model: ${config.openrouterModel}`);

  startLogCapture();
  Deno.serve({ port: config.port }, app.fetch);
}

export { createApp };
export default app;
