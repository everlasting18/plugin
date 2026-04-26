export const locales = ["vi", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "vi";

function isExternalPath(path: string): boolean {
  return /^(https?:)?\/\//.test(path) || path.startsWith("mailto:") || path.startsWith("tel:");
}

export function isLocale(value: string | undefined | null): value is Locale {
  return value === "vi" || value === "en";
}

export function normalizeLocale(value: string | undefined | null): Locale {
  return isLocale(value) ? value : defaultLocale;
}

export function detectLocaleFromPathname(pathname: string): Locale {
  const [, firstSegment] = pathname.split("/");
  return normalizeLocale(firstSegment);
}

export function stripLocaleFromPathname(pathname: string): string {
  const segments = pathname.split("/");
  const maybeLocale = segments[1];

  if (!isLocale(maybeLocale)) {
    return pathname || "/";
  }

  const nextPath = `/${segments.slice(2).join("/")}`;
  return nextPath === "/" ? "/" : nextPath.replace(/\/{2,}/g, "/");
}

export function localizePath(locale: Locale, path: string): string {
  if (!path || path === "#") return path || "/";
  if (isExternalPath(path) || path.startsWith("#")) return path;

  const [pathWithQuery, hash = ""] = path.split("#");
  const [pathname, query = ""] = pathWithQuery.split("?");
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const basePath = stripLocaleFromPathname(normalizedPath);
  const localizedPath = locale === defaultLocale
    ? basePath
    : basePath === "/"
      ? `/${locale}/`
      : `/${locale}${basePath}`;

  const querySuffix = query ? `?${query}` : "";
  const hashSuffix = hash ? `#${hash}` : "";
  return `${localizedPath}${querySuffix}${hashSuffix}`;
}

export function switchLocalePath(pathname: string, locale: Locale): string {
  return localizePath(locale, stripLocaleFromPathname(pathname));
}

export function getAlternateLocale(locale: Locale): Locale {
  return locale === "vi" ? "en" : "vi";
}
