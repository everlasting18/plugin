import { Hono } from "hono";
import { ApiError, parseJsonBody, expectRecord, readString } from "../../utils/http.ts";
import { handleStripeWebhook, startCheckout } from "./service.ts";

// Simple in-memory rate limiter: max 5 requests per IP per 2 minutes
const checkoutRateLimit = new Map<string, { count: number; reset: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const window = 2 * 60 * 1000; // 2 minutes
  const max = 5;

  const entry = checkoutRateLimit.get(ip);
  if (!entry || now > entry.reset) {
    checkoutRateLimit.set(ip, { count: 1, reset: now + window });
    return false;
  }
  if (entry.count >= max) return true;
  entry.count++;
  return false;
}

const billing = new Hono();

/**
 * POST /api/billing/checkout
 * Body: { email?: string }
 * Returns: { url: string } — Stripe Checkout URL
 */
billing.post("/checkout", async (c) => {
  const ip = c.req.header("x-forwarded-for")?.split(",")[0].trim()
    || c.req.header("x-real-ip")
    || "unknown";

  if (isRateLimited(ip)) {
    throw new ApiError(429, "rate_limited", "Quá nhiều yêu cầu. Vui lòng thử lại sau.");
  }

  const body = expectRecord(await parseJsonBody(c));
  const email = readString(body.email) || undefined;

  const { url } = await startCheckout(email);
  return c.json({ url });
});

/**
 * POST /api/billing/webhook
 * Stripe gọi endpoint này sau mỗi sự kiện thanh toán.
 * Raw body bắt buộc để verify signature.
 */
billing.post("/webhook", async (c) => {
  const payload = await c.req.text();
  const sig = c.req.header("stripe-signature") || "";

  if (!sig) {
    throw new ApiError(400, "webhook_missing_sig", "Missing Stripe-Signature header");
  }

  try {
    await handleStripeWebhook(payload, sig);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Webhook error";
    if (msg.includes("Invalid webhook") || msg.includes("signature")) {
      throw new ApiError(400, "webhook_invalid", msg);
    }
    throw err;
  }

  return c.json({ received: true });
});

export default billing;
