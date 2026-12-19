export const UNAVAILABLE_APPLICATION_LINK_MESSAGE =
  "Official application link is currently unavailable";

export type ApplicationUrlValidationResult =
  | { valid: true; url: string }
  | { valid: false; reason: "missing" | "invalid_protocol" | "invalid_format" | "placeholder_host" };

const PLACEHOLDER_HOSTNAMES = new Set([
  "example.com",
  "www.example.com",
  "example.org",
  "www.example.org",
  "example.net",
  "www.example.net",
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
]);

/**
 * Validates an official opportunity application URL before redirecting.
 * Only permits well-formed absolute http:// or https:// URLs pointing to real hosts.
 */
export function validateOfficialApplicationUrl(
  rawUrl: string | null | undefined
): ApplicationUrlValidationResult {
  if (typeof rawUrl !== "string") {
    return { valid: false, reason: "missing" };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: "missing" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: "invalid_format" };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { valid: false, reason: "invalid_protocol" };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || !hostname.includes(".")) {
    return { valid: false, reason: "invalid_format" };
  }

  if (
    PLACEHOLDER_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".example") ||
    hostname.endsWith(".example.com") ||
    hostname.endsWith(".example.org") ||
    hostname.endsWith(".invalid") ||
    hostname.endsWith(".localhost")
  ) {
    return { valid: false, reason: "placeholder_host" };
  }

  return { valid: true, url: parsed.toString() };
}

/**
 * Returns the validated official URL string, or null if missing/invalid.
 */
export function getValidOfficialApplicationUrl(
  rawUrl: string | null | undefined
): string | null {
  const result = validateOfficialApplicationUrl(rawUrl);
  return result.valid ? result.url : null;
}
