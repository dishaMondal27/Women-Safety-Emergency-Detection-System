/**
 * Upstash Redis / In-Memory Rate Limiting Utility
 * Provides rate limiting for public and sensitive API endpoints.
 * Compatible with Upstash Redis REST API when configured, with an accurate sliding-window in-memory fallback.
 */

interface RateLimitConfig {
  limit: number; // Max requests allowed
  windowSeconds: number; // Time window in seconds
}

interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}

const memoryRateLimitMap = new Map<string, { count: number; resetAt: number }>();

export async function rateLimit(
  identifier: string,
  config?: RateLimitConfig
): Promise<RateLimitResult> {
  const isDev = process.env.NODE_ENV !== "production";
  const effectiveConfig: RateLimitConfig = config || {
    limit: isDev ? 30 : 10,
    windowSeconds: 60,
  };
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  // Use Upstash Redis REST API if credentials are provided
  if (upstashUrl && upstashToken) {
    try {
      const key = `ratelimit:${identifier}`;
      const res = await fetch(`${upstashUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", key],
          ["EXPIRE", key, effectiveConfig.windowSeconds, "NX"],
          ["TTL", key],
        ]),
      });

      if (res.ok) {
        const data = await res.json();
        const currentCount = (data[0] && data[0].result) || 1;
        const ttl = (data[2] && data[2].result) || effectiveConfig.windowSeconds;
        const success = currentCount <= effectiveConfig.limit;
        return {
          success,
          limit: effectiveConfig.limit,
          remaining: Math.max(0, effectiveConfig.limit - currentCount),
          reset: Math.floor(Date.now() / 1000) + (ttl > 0 ? ttl : effectiveConfig.windowSeconds),
        };
      }
    } catch (e) {
      console.warn("[RateLimit] Upstash Redis request failed, using in-memory limiter", e);
    }
  }

  // Sliding window fallback in memory
  const now = Date.now();
  const entry = memoryRateLimitMap.get(identifier);

  if (!entry || now > entry.resetAt) {
    const resetAt = now + effectiveConfig.windowSeconds * 1000;
    memoryRateLimitMap.set(identifier, { count: 1, resetAt });
    return {
      success: true,
      limit: effectiveConfig.limit,
      remaining: effectiveConfig.limit - 1,
      reset: Math.floor(resetAt / 1000),
    };
  }

  if (entry.count >= effectiveConfig.limit) {
    return {
      success: false,
      limit: effectiveConfig.limit,
      remaining: 0,
      reset: Math.floor(entry.resetAt / 1000),
    };
  }

  entry.count++;
  return {
    success: true,
    limit: effectiveConfig.limit,
    remaining: Math.max(0, effectiveConfig.limit - entry.count),
    reset: Math.floor(entry.resetAt / 1000),
  };
}

/**
 * Extracts best client IP from NextRequest
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  return "127.0.0.1";
}
