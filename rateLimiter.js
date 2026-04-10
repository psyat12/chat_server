/**
 * middleware/rateLimiter.js
 *
 * Configures express-rate-limit instances for different API surfaces.
 *
 * - apiLimiter     : General API endpoints (60 req / min by default)
 * - authLimiter    : Auth endpoints – stricter (10 req / 15 min) to slow
 *                    brute-force attempts
 */

const rateLimit = require('express-rate-limit');

// ── General API limiter ──────────────────────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 60_000, // 1 min
  max: parseInt(process.env.RATE_LIMIT_MAX, 10) || 60,
  standardHeaders: true,  // Return rate-limit info in RateLimit-* headers
  legacyHeaders: false,
  message: {
    error: 'Too many requests, please slow down.',
  },
});

// ── Auth-specific limiter (stricter) ─────────────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many login attempts, please try again in 15 minutes.',
  },
});

module.exports = { apiLimiter, authLimiter };
