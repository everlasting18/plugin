import type { LicenseTier, UsageSummary } from "../../types/license.ts";
import { config } from "../../config/env.ts";
import {
  createStripePocketBaseLicense,
  getActiveLicenseByDomain,
  getLicenseBySubscriptionId,
  getPocketBaseLicense,
  getPocketBaseUsage,
  hasPocketBaseUserDomainBinding,
  savePocketBaseLicense,
  updatePocketBaseLicenseFields,
  upsertPocketBaseUsage,
} from "../../pocketbase/license.ts";

export const FREE_LIMIT = parseInt(Deno.env.get("FREE_LIMIT") || "5", 10);
export const USE_PB = !!config.pbUrl && !!(config.pbAdminToken || (config.pbUser && config.pbPass));

const LICENSE_DB_PATH = new URL("../../data/licenses.json", import.meta.url).pathname;
const USAGE_DB_PATH = new URL("../../data/usage.json", import.meta.url).pathname;

interface JsonLicense {
  key: string;
  tier: LicenseTier;
  expires: number | null;
  status?: "active" | "revoked" | "expired";
  activated_at?: number;
  activated?: number;
  siteUrl?: string;
  site_url?: string;
  site_urls?: string[];
}

interface JsonUsage {
  domain_id: string;
  month: string;
  count: number;
  updatedAt: number;
}

export interface StoredLicenseRecord {
  tier: LicenseTier;
  expires: number | null;
  status?: string;
  siteUrl?: string;
  siteUrls: string[];
}

export function normalizeSiteUrl(siteUrl: string): string {
  const raw = siteUrl.trim();
  if (!raw) return "";

  try {
    const parsed = new URL(raw);
    const pathname = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.protocol.toLowerCase()}//${parsed.host.toLowerCase()}${pathname}`;
  } catch {
    return raw.replace(/\/+$/, "").toLowerCase();
  }
}

export function urlToDomainId(url: string): string {
  let host: string;
  try {
    host = new URL(normalizeSiteUrl(url)).hostname.toLowerCase();
  } catch {
    host = normalizeSiteUrl(url).replace(/[^a-z0-9.]/g, "");
  }

  const clean = host.replace(/[^a-z0-9]/g, "").slice(0, 13);
  let checksum = 0;
  for (let i = 0; i < host.length; i++) checksum = (checksum * 31 + host.charCodeAt(i)) >>> 0;
  return clean + (checksum % 100).toString().padStart(2, "0");
}

export function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}_${String(now.getMonth() + 1).padStart(2, "0")}`;
}

async function readLicenses(): Promise<Record<string, JsonLicense>> {
  try {
    const raw = await Deno.readTextFile(LICENSE_DB_PATH);
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function writeLicenses(data: Record<string, JsonLicense>): Promise<void> {
  await Deno.writeTextFile(LICENSE_DB_PATH, JSON.stringify(data, null, 2));
}

async function readUsage(): Promise<JsonUsage[]> {
  try {
    const raw = await Deno.readTextFile(USAGE_DB_PATH);
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function writeUsage(records: JsonUsage[]): Promise<void> {
  await Deno.writeTextFile(USAGE_DB_PATH, JSON.stringify(records, null, 2));
}

function getJsonBoundSites(record: JsonLicense): string[] {
  const candidates = [
    ...(Array.isArray(record.site_urls) ? record.site_urls : []),
    record.siteUrl,
    record.site_url,
  ];

  return Array.from(
    new Set(
      candidates
        .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
        .map(normalizeSiteUrl),
    ),
  );
}

function bindJsonLicenseToSite(record: JsonLicense, siteUrl: string): JsonLicense {
  const normalizedSite = normalizeSiteUrl(siteUrl);
  const boundSites = getJsonBoundSites(record);
  if (!boundSites.includes(normalizedSite)) {
    boundSites.push(normalizedSite);
  }

  return {
    ...record,
    siteUrl: boundSites[0],
    site_urls: boundSites,
  };
}

export async function findStoredLicense(key: string): Promise<StoredLicenseRecord | null> {
  const normalizedKey = key.trim().toUpperCase();

  if (USE_PB) {
    const record = await getPocketBaseLicense(normalizedKey);
    if (!record) return null;
    const siteUrl = record.site_url ? normalizeSiteUrl(record.site_url) : undefined;
    const expires = record.expires ? new Date(record.expires).getTime() : null;
    return {
      tier: record.tier,
      expires,
      status: record.status,
      siteUrl,
      siteUrls: siteUrl ? [siteUrl] : [],
    };
  }

  const licenses = await readLicenses();
  const record = licenses[normalizedKey];
  if (!record) return null;
  return {
    tier: record.tier,
    expires: record.expires,
    status: record.status,
    siteUrl: record.siteUrl ? normalizeSiteUrl(record.siteUrl) : undefined,
    siteUrls: getJsonBoundSites(record),
  };
}

export async function hasLicenseSiteBinding(siteUrl: string, key: string): Promise<boolean> {
  if (!USE_PB) {
    const record = await findStoredLicense(key);
    if (!record) return false;
    return record.siteUrls.includes(normalizeSiteUrl(siteUrl));
  }

  return await hasPocketBaseUserDomainBinding(normalizeSiteUrl(siteUrl), key);
}

export async function saveActivatedLicense(
  key: string,
  tier: LicenseTier,
  expires: number | null,
  siteUrl: string,
): Promise<void> {
  const normalizedKey = key.trim().toUpperCase();
  const normalizedSite = normalizeSiteUrl(siteUrl);

  if (USE_PB) {
    await savePocketBaseLicense(normalizedKey, tier, expires, normalizedSite);
    return;
  }

  const licenses = await readLicenses();
  const current = licenses[normalizedKey];
  const baseRecord: JsonLicense = current ?? {
    key: normalizedKey,
    tier,
    expires,
    status: "active",
    activated_at: Date.now(),
  };

  licenses[normalizedKey] = bindJsonLicenseToSite(
    {
      ...baseRecord,
      key: normalizedKey,
      tier,
      expires,
      status: "active",
      activated_at: Date.now(),
    },
    normalizedSite,
  );
  await writeLicenses(licenses);
}

export async function readUsageSummary(siteUrl: string): Promise<UsageSummary> {
  const normalizedSite = normalizeSiteUrl(siteUrl);
  const domainId = urlToDomainId(normalizedSite);
  const month = getCurrentMonth();

  if (USE_PB) {
    const usage = await getPocketBaseUsage(domainId, month);
    const current = usage?.count ?? 0;
    return {
      allowed: current < FREE_LIMIT,
      count: current,
      limit: FREE_LIMIT,
      remaining: Math.max(0, FREE_LIMIT - current),
    };
  }

  const records = await readUsage();
  const current = records.find((record) => record.domain_id === domainId && record.month === month)?.count ?? 0;
  return {
    allowed: current < FREE_LIMIT,
    count: current,
    limit: FREE_LIMIT,
    remaining: Math.max(0, FREE_LIMIT - current),
  };
}

export async function findActiveLicenseByDomain(siteUrl: string): Promise<StoredLicenseRecord | null> {
  const normalizedSite = normalizeSiteUrl(siteUrl);
  if (!USE_PB) {
    // JSON fallback: scan all licenses
    const licenses = await readLicenses();
    for (const record of Object.values(licenses)) {
      const boundSites = getJsonBoundSites(record);
      if (
        record.status === "active" &&
        boundSites.includes(normalizedSite) &&
        (!record.expires || record.expires > Date.now())
      ) {
        return {
          tier: record.tier,
          expires: record.expires,
          status: record.status,
          siteUrl: record.siteUrl,
          siteUrls: boundSites,
        };
      }
    }
    return null;
  }

  const record = await getActiveLicenseByDomain(normalizedSite);
  if (!record) return null;
  const expires = record.expires ? new Date(record.expires).getTime() : null;
  if (expires && Date.now() > expires) return null;
  return {
    tier: record.tier,
    expires,
    status: record.status,
    siteUrl: record.site_url ? normalizeSiteUrl(record.site_url) : undefined,
    siteUrls: record.site_url ? [normalizeSiteUrl(record.site_url)] : [],
  };
}

export async function hasLicenseForSubscription(subscriptionId: string): Promise<boolean> {
  if (!USE_PB) return false;
  const record = await getLicenseBySubscriptionId(subscriptionId);
  return record !== null;
}

export async function createStripeLicense(
  key: string,
  tier: LicenseTier,
  expires: number,
  stripeCustomerId: string,
  stripeSubscriptionId: string,
): Promise<void> {
  if (USE_PB) {
    await createStripePocketBaseLicense(
      key,
      tier,
      new Date(expires).toISOString(),
      stripeCustomerId,
      stripeSubscriptionId,
    );
    return;
  }

  // JSON fallback: store without stripe fields
  const licenses = await readLicenses();
  licenses[key.toUpperCase()] = {
    key: key.toUpperCase(),
    tier,
    expires,
    status: "active",
    activated_at: Date.now(),
  };
  await writeLicenses(licenses);
}

export async function renewLicenseBySubscription(
  subscriptionId: string,
  newExpires: number,
): Promise<void> {
  if (!USE_PB) return;
  const record = await getLicenseBySubscriptionId(subscriptionId);
  if (!record) return;
  await updatePocketBaseLicenseFields(record.id, {
    expires: new Date(newExpires).toISOString(),
    status: "active",
  });
}

export async function revokeLicenseBySubscription(subscriptionId: string): Promise<void> {
  if (!USE_PB) return;
  const record = await getLicenseBySubscriptionId(subscriptionId);
  if (!record) return;
  await updatePocketBaseLicenseFields(record.id, { status: "revoked" });
}

export async function increaseUsage(siteUrl: string, amount = 1): Promise<void> {
  if (amount <= 0) return;

  const normalizedSite = normalizeSiteUrl(siteUrl);
  const domainId = urlToDomainId(normalizedSite);
  const month = getCurrentMonth();

  if (USE_PB) {
    await upsertPocketBaseUsage(domainId, month, amount);
    return;
  }

  const records = await readUsage();
  const idx = records.findIndex((record) => record.domain_id === domainId && record.month === month);
  if (idx >= 0) {
    records[idx].count += amount;
    records[idx].updatedAt = Date.now();
  } else {
    records.push({ domain_id: domainId, month, count: amount, updatedAt: Date.now() });
  }
  await writeUsage(records);
}
