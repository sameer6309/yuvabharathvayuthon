import { RateLimitError } from "./errors";

interface RateBucket {
  count: number;
  resetAt: number;
}

declare global {
  var __yuvaRateLimits: Map<string, RateBucket> | undefined;
}

function getBuckets(): Map<string, RateBucket> {
  if (!globalThis.__yuvaRateLimits) {
    globalThis.__yuvaRateLimits = new Map<string, RateBucket>();
  }
  return globalThis.__yuvaRateLimits;
}

export function enforceRateLimit(
  key: string,
  maxRequests = 20,
  windowMs = 60_000
): void {
  if (process.env.YUVA_DISABLE_RATE_LIMIT === "true") return;
  const buckets = getBuckets();
  const now = Date.now();
  const entry = buckets.get(key);

  if (!entry || now > entry.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  if (entry.count >= maxRequests) {
    throw new RateLimitError("Too many authentication attempts. Please try again shortly.");
  }

  entry.count += 1;
}
