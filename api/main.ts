import app from "./src/app.ts";
import { createApp } from "./src/app.ts";
import { config } from "./src/config/env.ts";
import { startLogCapture } from "./src/shared/logs/logStore.ts";

if (import.meta.main) {
  console.log(`[server] ContentAI API :${config.port}`);
  console.log(`[server] Model: ${config.openrouterModel}`);

  startLogCapture();
  Deno.serve({ port: config.port }, app.fetch);
}

export { createApp };
export default app;
