import { config } from "../../config/env.ts";
import { logger } from "../../shared/logs/logger.ts";

const FROM = config.resendFrom || "ContentAI <license@ai.fitchy.shop>";

export async function sendLicenseEmail(
  to: string,
  key: string,
  expiresAt: Date,
): Promise<void> {
  const expiresText = expiresAt.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  const html = `
<div style="font-family:sans-serif;max-width:560px;margin:0 auto">
  <h2 style="color:#1a1a1a">ContentAI Pro — License Key của bạn 🎉</h2>
  <p>Cảm ơn bạn đã đăng ký ContentAI Pro!</p>
  <p>License key của bạn:</p>
  <div style="background:#f4f4f5;border-radius:8px;padding:16px;text-align:center;margin:16px 0">
    <code style="font-size:20px;letter-spacing:3px;color:#111">${key}</code>
  </div>
  <p style="color:#666;font-size:14px">Hiệu lực đến: <strong>${expiresText}</strong></p>
  <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
  <p><strong>Cách kích hoạt:</strong></p>
  <ol>
    <li>Vào <strong>WordPress Admin → ContentAI → Settings</strong></li>
    <li>Nhập license key vào ô "License Key"</li>
    <li>Nhấn <strong>Kích hoạt</strong></li>
  </ol>
  <p style="color:#888;font-size:12px">
    License sẽ tự gia hạn hàng tháng. Nếu cần hỗ trợ, liên hệ support@contentai.vn
  </p>
</div>`;

  if (!config.resendApiKey) {
    logger.info("email skipped (no RESEND_API_KEY)", { to, key });
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM,
      to,
      subject: "ContentAI Pro — License Key của bạn",
      html,
    }),
  });

  if (!res.ok) {
    logger.error("failed to send license email", { to, status: res.status });
  } else {
    logger.info("license email sent", { to });
  }
}
