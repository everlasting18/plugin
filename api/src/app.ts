import { Hono } from "hono";
import { cors } from "hono/cors";
import router from "./router.ts";
import { config } from "./config/env.ts";
import { ApiError } from "./utils/http.ts";

type AppVars = { reqId: string };

export function createApp() {
  const app = new Hono<{ Variables: AppVars }>();

  app.use("/*", async (c, next) => {
    const reqId = c.req.header("x-request-id") || crypto.randomUUID();
    c.set("reqId", reqId);
    c.res.headers.set("x-request-id", reqId);
    await next();
  });

  app.use("/*", cors({
    origin: (origin) => {
      if (config.corsOrigins.length === 0) return origin;
      return config.corsOrigins.includes(origin) ? origin : "";
    },
  }));

  app.get("/health", (c) => c.json({ ok: true, ts: Date.now() }));
  app.route("/api", router);

  app.onError((err, c) => {
    const reqId = c.get("reqId") || "unknown";
    console.error(JSON.stringify({
      ts: new Date().toISOString(),
      level: "ERROR",
      msg: err.message,
      reqId,
      path: c.req.path,
      method: c.req.method,
    }));

    const status = (err as unknown as { status?: number }).status;
    if (err instanceof ApiError) {
      return c.json(
        { success: false, code: err.code, message: err.message },
        err.status as 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500 | 503,
      );
    }
    if (status === 429) {
      return c.json({ success: false, code: "ai_rate_limit", message: "AI đang quá tải. Vui lòng thử lại sau." }, 429);
    }
    if (status === 503 || status === 529) {
      return c.json({ success: false, code: "ai_unavailable", message: "Dịch vụ AI tạm thời không khả dụng." }, 503);
    }

    return c.json(
      { success: false, code: "internal_error", message: "Có lỗi xảy ra. Vui lòng thử lại." },
      500,
    );
  });

  app.notFound((c) => c.json({ success: false, code: "not_found", message: "Route không tồn tại." }, 404));

  return app;
}

export default createApp();
