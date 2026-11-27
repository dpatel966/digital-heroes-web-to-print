import rateLimit from 'express-rate-limit';

/**
 * In-memory rate limiter (express-rate-limit default MemoryStore).
 *
 * ⚠️  Serverless note: each Vercel function invocation is stateless.
 * The MemoryStore counter resets on every cold start, so rate-limiting
 * is best-effort in serverless deployments and will not persist across
 * invocations. For strict rate-limiting in production, replace MemoryStore
 * with a Redis-backed store (e.g. rate-limit-redis + Upstash Redis).
 *
 * For local development this provides perfectly fine protection.
 */
export function createRateLimiter() {
  return rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests, please try again shortly.',
        },
      });
    },
  });
}
