const validator = require('validator');

// Dangerous patterns for XSS and Injection
const XSS_PATTERNS = [
  /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
  /javascript\s*:/gi,
  /on\w+\s*=/gi,
  /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
  /<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi,
  /<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi,
  /data:text\/html/gi
];

const SQLI_PATTERNS = [
  /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|ALTER|CREATE|EXEC)\b.*\b(FROM|INTO|TABLE|DATABASE|WHERE)\b)/i,
  /('|")\s*(OR|AND)\s*('|"|1=1|true)/i,
  /--\s*$/m,
  /\/\*.*\*\//m
];

/**
 * Clean a single string from XSS and injection payloads
 */
function sanitizeString(value) {
  if (typeof value !== 'string') return value;

  let cleaned = value.trim();

  // Strip obvious script/iframe tags
  for (const pattern of XSS_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }

  // Strip null bytes and non-printable control characters (except newline, tab)
  cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  return cleaned;
}

/**
 * Deep sanitize an object or array recursively
 */
function sanitizeDeep(data) {
  if (data === null || data === undefined) return data;

  if (Array.isArray(data)) {
    return data.map(item => sanitizeDeep(item));
  }

  if (typeof data === 'object') {
    const sanitizedObj = {};
    for (const [key, val] of Object.entries(data)) {
      // Prevent prototype pollution
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      // Prevent NoSQL operators like $gt, $ne
      if (key.startsWith('$')) {
        continue;
      }
      sanitizedObj[key] = sanitizeDeep(val);
    }
    return sanitizedObj;
  }

  if (typeof data === 'string') {
    return sanitizeString(data);
  }

  return data;
}

/**
 * Express middleware for global request sanitization
 */
function sanitizeMiddleware(req, res, next) {
  if (req.body) {
    req.body = sanitizeDeep(req.body);
  }
  if (req.query) {
    req.query = sanitizeDeep(req.query);
  }
  if (req.params) {
    req.params = sanitizeDeep(req.params);
  }
  next();
}

/**
 * Input validation helpers for specific field types
 */
const validators = {
  isSafeText: (str, maxLen = 500) => {
    if (typeof str !== 'string') return false;
    if (str.length > maxLen) return false;
    for (const p of SQLI_PATTERNS) {
      if (p.test(str)) return false;
    }
    return true;
  },

  isPositiveNumber: (val) => {
    const num = Number(val);
    return !isNaN(num) && num > 0 && isFinite(num);
  },

  isSafeDate: (val) => {
    if (!val) return false;
    const d = new Date(val);
    return !isNaN(d.getTime());
  },

  isSafePaymentMethod: (val) => {
    return val === 'GPay' || val === 'Cash';
  }
};

module.exports = {
  sanitizeMiddleware,
  sanitizeString,
  sanitizeDeep,
  validators
};
