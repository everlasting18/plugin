// Load .env file for local development
// @ts-ignore: dotenv works at runtime
await import("dotenv/load.ts").catch(() => {});

export const config = {
  port: parseInt(Deno.env.get("PORT") || "3000", 10),
  openrouterKey: Deno.env.get("OPENROUTER_API_KEY") || "",
  openrouterBase: Deno.env.get("OPENROUTER_BASE_URL") || "https://openrouter.ai/api/v1",
  openrouterModel: Deno.env.get("OPENROUTER_MODEL") || "openai/gpt-4o-mini",
  openrouterFallback: Deno.env.get("OPENROUTER_MODEL_FALLBACK") || "openai/gpt-4o",
  tavilyKey: Deno.env.get("TAVILY_API_KEY") || "",
  // PocketBase
  pbUrl: Deno.env.get("PB_URL") || "",
  pbAdminToken: Deno.env.get("PB_ADMIN_TOKEN") || "",
  pbUser: Deno.env.get("PB_USER") || Deno.env.get("PB_EMAIL") || "",
  pbPass: Deno.env.get("PB_PASS") || Deno.env.get("PB_PASSWORD") || "",
  // Stripe
  stripeSecretKey: Deno.env.get("STRIPE_SECRET_KEY") || "",
  stripeWebhookSecret: Deno.env.get("STRIPE_WEBHOOK_SECRET") || "",
  stripePriceId: Deno.env.get("STRIPE_PRICE_ID") || "",
  // Email (Resend)
  resendApiKey: Deno.env.get("RESEND_API_KEY") || "",
  resendFrom: Deno.env.get("RESEND_FROM") || "",
  // App
  appUrl: Deno.env.get("APP_URL") || "https://contentai.vn",
  corsOrigins: (Deno.env.get("CORS_ORIGINS") || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
} as const;

export function isAiConfigured(): boolean {
  return config.openrouterKey.trim().length > 0;
}
