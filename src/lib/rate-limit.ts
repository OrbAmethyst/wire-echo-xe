/* Best-effort, per-instance rate limiting for the public demo endpoints.
   Serverless instances are reused but not shared, so this is a cheap speed
   bump against casual abuse — not a replacement for a platform WAF rule. */

type Bucket = { count: number; resetAt: number };

const globalState = globalThis as typeof globalThis & {
  __echoRateBuckets?: Map<string, Bucket>;
};
const buckets = globalState.__echoRateBuckets ?? new Map<string, Bucket>();
globalState.__echoRateBuckets = buckets;

function clientIp(req: Request): string {
  const header = req.headers.get("x-vercel-forwarded-for")
    ?? req.headers.get("x-forwarded-for")
    ?? "unknown";
  return header.split(",")[0]?.trim() || "unknown";
}

/** Returns true when the request is allowed, false when the window is spent. */
export function rateLimit(
  req: Request,
  scope: string,
  limit: number,
  windowMs = 60_000
): boolean {
  const now = Date.now();
  const key = `${scope}:${clientIp(req)}`;
  const current = buckets.get(key);

  if (buckets.size > 2000) {
    buckets.forEach((v, k) => { if (v.resetAt <= now) buckets.delete(k); });
  }

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}
