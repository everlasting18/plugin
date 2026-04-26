import { config } from "../config/env.ts";
import type { LicenseTier } from "../types/license.ts";
import {
  createPocketBaseCollectionClient,
  type PocketBaseListResult,
} from "./client.ts";

export interface PBLicenseRecord extends Record<string, unknown> {
  id: string;
  key: string;
  tier: LicenseTier;
  status: string;
  expires: string | null;
  activated_at: string | null;
  site_url?: string;
  stripe_customer_id?: string;
  stripe_subscription_id?: string;
}

export interface PBUsageRecord extends Record<string, unknown> {
  id: string;
  domain_id: string;
  month: string;
  count: number;
}

const pbClient = createPocketBaseCollectionClient({
  url: config.pbUrl,
  token: config.pbAdminToken,
  identity: config.pbUser,
  password: config.pbPass,
});

export async function getPocketBaseLicense(key: string): Promise<PBLicenseRecord | null> {
  const result = await pbClient.getList<PBLicenseRecord>("licenses", {
    filter: `key="${key.toUpperCase()}"`,
    page: 1,
    perPage: 1,
  }) as PocketBaseListResult<PBLicenseRecord>;
  return result.items?.[0] ?? null;
}

export async function savePocketBaseLicense(
  key: string,
  tier: LicenseTier,
  expires: number | null,
  siteUrl?: string,
): Promise<void> {
  const existing = await getPocketBaseLicense(key);

  const activatedAt = new Date().toISOString();
  const expiresAt = expires ? new Date(expires).toISOString() : null;

  if (existing) {
    await pbClient.update("licenses", existing.id, {
      status: "active",
      activated_at: activatedAt,
      ...(expiresAt ? { expires: expiresAt } : {}),
      ...(siteUrl ? { site_url: siteUrl } : {}),
    });
    return;
  }

  await pbClient.create("licenses", {
    key: key.toUpperCase(),
    tier,
    status: "active",
    expires: expiresAt,
    activated_at: activatedAt,
    ...(siteUrl ? { site_url: siteUrl } : {}),
  });
}

export async function getPocketBaseUsage(domainId: string, month: string): Promise<PBUsageRecord | null> {
  const result = await pbClient.getList<PBUsageRecord>("usage", {
    filter: `domain_id="${domainId}" && month="${month}"`,
    page: 1,
    perPage: 1,
  }) as PocketBaseListResult<PBUsageRecord>;
  return result.items?.[0] ?? null;
}

export async function upsertPocketBaseUsage(
  domainId: string,
  month: string,
  amount: number,
): Promise<void> {
  const existing = await getPocketBaseUsage(domainId, month);

  if (existing) {
    await pbClient.update("usage", existing.id, {
      count: existing.count + amount,
    });
    return;
  }

  await pbClient.create("usage", {
    domain_id: domainId,
    month,
    count: amount,
  });
}

export async function createStripePocketBaseLicense(
  key: string,
  tier: LicenseTier,
  expires: string,
  stripeCustomerId: string,
  stripeSubscriptionId: string,
): Promise<void> {
  await pbClient.create("licenses", {
    key: key.toUpperCase(),
    tier,
    status: "active",
    expires,
    activated_at: new Date().toISOString(),
    stripe_customer_id: stripeCustomerId,
    stripe_subscription_id: stripeSubscriptionId,
  });
}

export async function getLicenseBySubscriptionId(
  subscriptionId: string,
): Promise<PBLicenseRecord | null> {
  const result = await pbClient.getList<PBLicenseRecord>("licenses", {
    filter: `stripe_subscription_id="${subscriptionId}"`,
    page: 1,
    perPage: 1,
  }) as PocketBaseListResult<PBLicenseRecord>;
  return result.items?.[0] ?? null;
}

export async function updatePocketBaseLicenseFields(
  id: string,
  fields: Partial<{ expires: string | null; status: string }>,
): Promise<void> {
  await pbClient.update("licenses", id, fields);
}

export async function getActiveLicenseByDomain(
  normalizedSiteUrl: string,
): Promise<PBLicenseRecord | null> {
  try {
    const result = await pbClient.getList<PBLicenseRecord>("licenses", {
      filter: `site_url="${normalizedSiteUrl}" && status="active"`,
      page: 1,
      perPage: 1,
    }) as PocketBaseListResult<PBLicenseRecord>;
    return result.items?.[0] ?? null;
  } catch {
    return null;
  }
}

export async function hasPocketBaseUserDomainBinding(
  normalizedSiteUrl: string,
  key: string,
): Promise<boolean> {
  const normalizedKey = key.trim().toUpperCase();

  try {
    const result = await pbClient.getList<{ id: string }>("user_domains", {
      filter: `domain="${normalizedSiteUrl}" && license_key="${normalizedKey}" && is_active=true`,
      page: 1,
      perPage: 1,
    }) as PocketBaseListResult<{ id: string }>;
    return !!result.items?.[0];
  } catch {
    return false;
  }
}
