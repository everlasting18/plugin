import { readOptionalTrimmedString, readString } from "../../utils/http.ts";

export type LicenseResponse = {
  valid: boolean;
  tier: "free" | "pro";
  expires: number | null;
  message: string;
};

export function parseLicenseVerifyRequest(body: Record<string, unknown>): {
  key?: string;
  siteUrl?: string;
} {
  return {
    key: readOptionalTrimmedString(body.key),
    siteUrl: readOptionalTrimmedString(body.site_url),
  };
}

export function parseLicenseUsageRequest(body: Record<string, unknown>): string {
  return readString(body.domain).trim();
}

export function parseLicenseStatusRequest(body: Record<string, unknown>): {
  domain: string;
  key?: string;
} {
  return {
    domain: readString(body.domain).trim(),
    key: readOptionalTrimmedString(body.key),
  };
}

export function buildMissingLicenseKeyResponse(): LicenseResponse {
  return {
    valid: false,
    tier: "free",
    expires: null,
    message: "License key is required.",
  };
}

export function buildMissingSiteUrlResponse(): LicenseResponse {
  return {
    valid: false,
    tier: "free",
    expires: null,
    message: "Site URL is required.",
  };
}
