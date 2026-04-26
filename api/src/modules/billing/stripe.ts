const STRIPE_API = "https://api.stripe.com/v1";

function stripeHeaders(secretKey: string): HeadersInit {
  return {
    Authorization: `Bearer ${secretKey}`,
    "Content-Type": "application/x-www-form-urlencoded",
  };
}

export async function createCheckoutSession(params: {
  secretKey: string;
  priceId: string;
  email?: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ url: string; id: string }> {
  const body = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": params.priceId,
    "line_items[0][quantity]": "1",
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    "payment_method_collection": "always",
  });

  if (params.email) body.set("customer_email", params.email);

  const res = await fetch(`${STRIPE_API}/checkout/sessions`, {
    method: "POST",
    headers: stripeHeaders(params.secretKey),
    body,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || "Stripe checkout session failed");
  }

  return { url: data.url, id: data.id };
}

export async function verifyWebhookSignature(
  payload: string,
  sigHeader: string,
  secret: string,
): Promise<boolean> {
  const parts: Record<string, string> = {};
  for (const part of sigHeader.split(",")) {
    const eq = part.indexOf("=");
    if (eq > 0) parts[part.slice(0, eq)] = part.slice(eq + 1);
  }

  const timestamp = parts["t"];
  const signature = parts["v1"];
  if (!timestamp || !signature) return false;

  // Reject stale events (> 5 min)
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const raw = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${payload}`),
  );

  const computed = Array.from(new Uint8Array(raw))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return computed === signature;
}

export interface StripeSession {
  customer?: string;
  subscription?: string;
  payment_status?: string;
  customer_details?: { email?: string };
  customer_email?: string;
}

export interface StripeInvoice {
  subscription?: string;
  lines?: { data?: Array<{ period?: { end?: number } }> };
}

export interface StripeSubscription {
  id?: string;
}

export interface StripeEvent {
  type: string;
  data: { object: Record<string, unknown> };
}

export function parseStripeEvent(body: string): StripeEvent {
  return JSON.parse(body);
}
