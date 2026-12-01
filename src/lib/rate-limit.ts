// Rate limiting backed by Upstash Redis (works on serverless / edge runtimes).
//
// Activates only when both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
// are set. Otherwise calls return { success: true } so local dev and unconfigured
// environments behave normally. The Upstash packages are loaded dynamically so
// they don't have to be installed for the app to build.
//
// Install before enabling:
//   npm i @upstash/ratelimit @upstash/redis

import type { NextRequest } from "next/server";

type Bucket = "publicForm" | "auth" | "apiWrite";

interface LimiterLike {
  limit: (key: string) => Promise<{ success: boolean; reset: number; remaining: number }>;
}

const cache = new Map<Bucket, LimiterLike | null>();
let initialized = false;

async function getLimiter(bucket: Bucket): Promise<LimiterLike | null> {
  if (cache.has(bucket)) return cache.get(bucket) ?? null;

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    cache.set(bucket, null);
    return null;
  }

  try {
    // Dynamic import so the dependency is optional; suppress type resolution
    // because @upstash/* are only installed when rate limiting is enabled.
    // @ts-expect-error - optional peer dependency, may not be installed
    const ratelimitMod = await import("@upstash/ratelimit");
    // @ts-expect-error - optional peer dependency, may not be installed
    const redisMod = await import("@upstash/redis");
    const { Ratelimit } = ratelimitMod as { Ratelimit: new (opts: unknown) => LimiterLike & { slidingWindow?: unknown } };
    const { Redis } = redisMod as { Redis: new (opts: { url: string; token: string }) => unknown };
    const RatelimitCtor = Ratelimit as unknown as {
      new (opts: unknown): LimiterLike;
      slidingWindow: (tokens: number, window: string) => unknown;
    };
    const redis = new Redis({ url, token });
    const config: Record<Bucket, { tokens: number; window: `${number} ${"s" | "m" | "h"}` }> = {
      publicForm: { tokens: 5, window: "1 m" },
      auth: { tokens: 10, window: "1 m" },
      apiWrite: { tokens: 30, window: "1 m" },
    };
    const limiter = new RatelimitCtor({
      redis,
      limiter: RatelimitCtor.slidingWindow(config[bucket].tokens, config[bucket].window),
      prefix: `rl:${bucket}`,
      analytics: false,
    });
    cache.set(bucket, limiter);
    return limiter;
  } catch (err) {
    if (!initialized) {
      console.warn("[rate-limit] Upstash packages not installed; limits disabled.", err);
      initialized = true;
    }
    cache.set(bucket, null);
    return null;
  }
}

export function clientIp(req: NextRequest): string {
  // Vercel sets x-real-ip and overwrites x-forwarded-for with the client's
  // address; the first is read first so a header a client sends cannot pick its own bucket.
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

export interface RateLimitResult {
  ok: boolean;
  retryAfterSeconds?: number;
}

/**
 * The same buckets as fixed windows in the database (migration 0022's
 * hit_request_count), used when Upstash is not set up, which is the case in
 * production today. Before the security pass of 1 December 2026 every
 * checkRateLimit call was a no-op without Upstash, so the public forms that
 * send an email (the address check, partner applications, inquiries) had no
 * limit at all (S1).
 */
export const DB_WINDOWS: Record<Bucket, { windowSeconds: number; limit: number }> = {
  publicForm: { windowSeconds: 60, limit: 5 },
  auth: { windowSeconds: 60, limit: 10 },
  apiWrite: { windowSeconds: 60, limit: 30 },
};

type Counter = (bucket: string, keyHash: string, windowSeconds: number, limit: number) => Promise<boolean | null>;

async function supabaseCounter(): Promise<Counter | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const { createSupabaseAdminClient } = await import("@/lib/supabase/server");
  const admin = createSupabaseAdminClient();
  return async (bucket, keyHash, windowSeconds, limit) => {
    const { data, error } = await admin.rpc("hit_request_count", { p_bucket: bucket, p_key_hash: keyHash, p_window_seconds: windowSeconds, p_limit: limit });
    return error ? null : data !== false;
  };
}

/** The database floor: false means over the limit. Fails open (null counter, error, no secret). */
export async function checkDbLimit(
  bucket: Bucket,
  key: string,
  counter: Counter | null,
  env: Record<string, string | undefined> = process.env,
): Promise<RateLimitResult> {
  if (!counter) return { ok: true };
  const secret = env.RATE_LIMIT_SECRET || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !key || key.endsWith(":unknown")) return { ok: true };
  const { createHmac } = await import("node:crypto");
  const keyHash = createHmac("sha256", secret).update(`rl:${bucket}:${key}`).digest("hex").slice(0, 40);
  const { windowSeconds, limit } = DB_WINDOWS[bucket];
  try {
    const within = await counter(`rl:${bucket}`, keyHash, windowSeconds, limit);
    return within === false ? { ok: false, retryAfterSeconds: windowSeconds } : { ok: true };
  } catch {
    return { ok: true };
  }
}

/**
 * Check a rate-limit bucket: Upstash when it is set up, otherwise the
 * database counter. Always resolves; on misconfiguration or transport
 * error it returns { ok: true } (fail-open) to avoid hard outages.
 */
export async function checkRateLimit(bucket: Bucket, key: string): Promise<RateLimitResult> {
  const limiter = await getLimiter(bucket);
  if (!limiter) return checkDbLimit(bucket, key, await supabaseCounter().catch(() => null));
  try {
    const r = await limiter.limit(key);
    if (r.success) return { ok: true };
    const retry = Math.max(1, Math.ceil((r.reset - Date.now()) / 1000));
    return { ok: false, retryAfterSeconds: retry };
  } catch (err) {
    console.warn("[rate-limit] check failed; failing open:", err);
    return { ok: true };
  }
}
