import { Hono } from "hono";
import {
  buildMissingLicenseKeyResponse,
  buildMissingSiteUrlResponse,
  parseLicenseStatusRequest,
  parseLicenseUsageRequest,
  parseLicenseVerifyRequest,
} from "./input.ts";
import { expectRecord, parseJsonBody } from "../../utils/http.ts";
import {
  activateAndVerifyLicense,
  getLicenseStatus,
  getUsageSummary,
  validateLicense,
} from "./responses.ts";

const app = new Hono();

/** POST /api/license/verify — Verify and activate a license key */
app.post("/verify", async (c) => {
  const body = expectRecord(await parseJsonBody(c));
  const { key, siteUrl } = parseLicenseVerifyRequest(body);

  if (!key) return c.json(buildMissingLicenseKeyResponse(), 400);
  if (!siteUrl) return c.json(buildMissingSiteUrlResponse(), 400);

  const result = await activateAndVerifyLicense(key, siteUrl);
  return c.json(result);
});

/** POST /api/license/check — Quick check without activation */
app.post("/check", async (c) => {
  const body = expectRecord(await parseJsonBody(c));
  const { key, siteUrl } = parseLicenseVerifyRequest(body);

  if (!key) return c.json(buildMissingLicenseKeyResponse(), 400);

  const result = await validateLicense(key, siteUrl);
  return c.json(result);
});

/** POST /api/license/usage — Check usage by domain */
app.post("/usage", async (c) => {
  const body = expectRecord(await parseJsonBody(c));
  const domain = parseLicenseUsageRequest(body);

  if (!domain) {
    return c.json({ error: "Domain is required." }, 400);
  }

  return c.json(await getUsageSummary(domain));
});

/** POST /api/license/status — Full license + usage status */
app.post("/status", async (c) => {
  const body = expectRecord(await parseJsonBody(c));
  const { domain, key } = parseLicenseStatusRequest(body);

  if (!domain) {
    return c.json({ error: "Domain is required." }, 400);
  }

  return c.json(await getLicenseStatus(domain, key));
});

export default app;
