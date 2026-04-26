import { Hono, type Env } from "hono";
import { ApiError } from "../src/utils/http.ts";

export function createTestApp<T extends Env = Env>() {
  const app = new Hono<T>();

  app.onError((error, c) => {
    if (error instanceof ApiError) {
      const apiError = error as ApiError;
      return c.json(
        {
          success: false,
          code: apiError.code,
          message: apiError.message,
        },
        { status: apiError.status as 400 | 401 | 403 | 404 | 429 | 500 | 503 },
      );
    }

    return c.json(
      {
        success: false,
        code: "internal_error",
        message: "Internal Server Error",
      },
      500,
    );
  });

  return app;
}
