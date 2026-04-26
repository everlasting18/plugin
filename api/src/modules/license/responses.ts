import { activateLicense, checkUsage, verifyLicense } from "./service.ts";
import { findActiveLicenseByDomain } from "./storage.ts";

export function activateAndVerifyLicense(key: string, siteUrl: string) {
  return activateLicense(key, siteUrl);
}

export function validateLicense(key: string, siteUrl?: string) {
  return verifyLicense(key, siteUrl);
}

export async function getUsageSummary(domain: string): Promise<{
  domain: string;
  count: number;
  limit: number;
  remaining: number;
  allowed: boolean;
}> {
  const usage = await checkUsage(domain);
  return {
    domain,
    count: usage.count,
    limit: usage.limit,
    remaining: usage.remaining,
    allowed: usage.allowed,
  };
}

export async function getLicenseStatus(domain: string, key?: string): Promise<{
  domain: string;
  tier: "free" | "pro";
  isPro: boolean;
  licenseValid: boolean;
  expires: number | null;
  message: string;
  usage: {
    count: number;
    limit: number;
    remaining: number;
    allowed: boolean;
  } | null;
}> {
  if (!key) {
    // Lookup active license by domain (e.g. activated via WordPress plugin)
    const domainLicense = await findActiveLicenseByDomain(domain);
    if (domainLicense && domainLicense.tier === "pro") {
      return {
        domain,
        tier: "pro",
        isPro: true,
        licenseValid: true,
        expires: domainLicense.expires,
        message: "Pro active",
        usage: null,
      };
    }

    const usage = await checkUsage(domain);
    return {
      domain,
      tier: "free",
      isPro: false,
      licenseValid: false,
      expires: null,
      message: "Free tier",
      usage: {
        count: usage.count,
        limit: usage.limit,
        remaining: usage.remaining,
        allowed: usage.allowed,
      },
    };
  }

  const license = await verifyLicense(key, domain);
  const isPro = license.valid && license.tier === "pro";

  if (isPro) {
    return {
      domain,
      tier: "pro",
      isPro: true,
      licenseValid: true,
      expires: license.expires,
      message: "Pro active",
      usage: null,
    };
  }

  const usage = await checkUsage(domain);
  return {
    domain,
    tier: "free",
    isPro: false,
    licenseValid: license.valid,
    expires: license.expires,
    message: license.valid ? "Free tier" : license.message,
    usage: {
      count: usage.count,
      limit: usage.limit,
      remaining: usage.remaining,
      allowed: usage.allowed,
    },
  };
}
