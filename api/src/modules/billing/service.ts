import { config } from "../../config/env.ts";
import { logger } from "../../shared/logs/logger.ts";
import {
  createStripeLicense,
  hasLicenseForSubscription,
  renewLicenseBySubscription,
  revokeLicenseBySubscription,
} from "../license/storage.ts";
import { sendLicenseEmail } from "./email.ts";
import { generateLicenseKey } from "./keys.ts";
import {
  createCheckoutSession,
  parseStripeEvent,
  type StripeInvoice,
  type StripeSession,
  type StripeSubscription,
  verifyWebhookSignature,
} from "./stripe.ts";

export async function startCheckout(email?: string): Promise<{ url: string }> {
  if (!config.stripeSecretKey || !config.stripePriceId) {
    throw new Error("Stripe chưa được cấu hình.");
  }

  const { url } = await createCheckoutSession({
    secretKey: config.stripeSecretKey,
    priceId: config.stripePriceId,
    email,
    successUrl: `${config.appUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${config.appUrl}/checkout/cancel`,
  });

  return { url };
}

export async function handleStripeWebhook(
  payload: string,
  sigHeader: string,
): Promise<void> {
  if (!config.stripeWebhookSecret) {
    throw new Error("Stripe webhook secret chưa được cấu hình.");
  }

  const valid = await verifyWebhookSignature(payload, sigHeader, config.stripeWebhookSecret);
  if (!valid) throw new Error("Invalid webhook signature");

  const event = parseStripeEvent(payload);
  logger.info("stripe webhook received", { type: event.type });

  const obj = event.data.object;

  // ── Thanh toán lần đầu (mua mới) ─────────────────────────────────────────
  if (event.type === "checkout.session.completed") {
    const session = obj as StripeSession;
    const customerId = session.customer || "";
    const subscriptionId = session.subscription || "";
    const email = session.customer_details?.email || session.customer_email || "";

    // #5: Chỉ xử lý khi payment đã confirmed
    if (session.payment_status !== "paid") {
      logger.info("checkout.session.completed skipped — payment not confirmed", {
        subscriptionId,
        payment_status: session.payment_status,
      });
      return;
    }

    if (!subscriptionId) {
      logger.error("checkout.session.completed missing subscription", { customerId });
      return;
    }

    // Idempotency: Stripe có thể retry webhook — bỏ qua nếu đã tạo license
    const alreadyExists = await hasLicenseForSubscription(subscriptionId);
    if (alreadyExists) {
      logger.info("checkout.session.completed skipped — license already exists", { subscriptionId });
      return;
    }

    const expires = Date.now() + 31 * 24 * 60 * 60 * 1000;
    const key = generateLicenseKey();

    await createStripeLicense(key, "pro", expires, customerId, subscriptionId);
    logger.info("stripe license created", { key, customerId, subscriptionId });

    if (email) {
      await sendLicenseEmail(email, key, new Date(expires));
    }
  }

  // ── Gia hạn hàng tháng ────────────────────────────────────────────────────
  if (event.type === "invoice.payment_succeeded") {
    const invoice = obj as StripeInvoice;
    const subscriptionId = invoice.subscription || "";
    const periodEnd = invoice.lines?.data?.[0]?.period?.end;

    if (!subscriptionId || !periodEnd) return;

    await renewLicenseBySubscription(subscriptionId, periodEnd * 1000);
    logger.info("stripe license renewed", { subscriptionId });
  }

  // #7: Thanh toán gia hạn thất bại — Stripe sẽ tự retry, chỉ log cảnh báo
  // Revocation thực sự xảy ra ở customer.subscription.deleted bên dưới
  if (event.type === "invoice.payment_failed") {
    const invoice = obj as StripeInvoice;
    const subscriptionId = invoice.subscription || "";
    logger.info("invoice.payment_failed — stripe will retry", { subscriptionId });
  }

  // ── Hủy subscription (sau khi retry thất bại hoặc user tự hủy) ───────────
  if (event.type === "customer.subscription.deleted") {
    const subscription = obj as StripeSubscription;
    const subscriptionId = subscription.id || "";

    if (!subscriptionId) return;

    await revokeLicenseBySubscription(subscriptionId);
    logger.info("stripe license revoked", { subscriptionId });
  }
}
