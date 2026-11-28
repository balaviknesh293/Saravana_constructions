const rateLimit = require('express-rate-limit');

// Strict brute force limiter for Admin login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 attempts per IP per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    errorCode: 'TOO_MANY_ATTEMPTS',
    message: 'Too many login attempts detected from this IP. Please wait 15 minutes before trying again.'
  }
});

// General API rate limiter to protect from DoS / abusive traffic
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 300, // 300 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    errorCode: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests. Please slow down.'
  }
});

module.exports = {
  loginLimiter,
  apiLimiter
};
