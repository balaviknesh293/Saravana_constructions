const jwt = require('jsonwebtoken');
const config = require('../config/config');
const db = require('../db/jsonDb');
const logger = require('../utils/logger');

/**
 * Parse client device name from user agent string
 */
function parseDeviceName(userAgent = '') {
  const ua = userAgent.toLowerCase();
  let os = 'Unknown OS';
  if (ua.includes('windows')) os = 'Windows PC';
  else if (ua.includes('android')) os = 'Android Phone/Tablet';
  else if (ua.includes('iphone') || ua.includes('ipad')) os = 'Apple iOS Device';
  else if (ua.includes('macintosh') || ua.includes('mac os')) os = 'macOS Mac';
  else if (ua.includes('linux')) os = 'Linux System';

  let browser = 'Browser';
  if (ua.includes('edg/')) browser = 'Edge';
  else if (ua.includes('chrome/')) browser = 'Chrome';
  else if (ua.includes('firefox/')) browser = 'Firefox';
  else if (ua.includes('safari/')) browser = 'Safari';

  return `${os} (${browser})`;
}

/**
 * Authentication Middleware: Protects API routes & verifies multi-device session
 */
function requireAdmin(req, res, next) {
  let token = null;

  // 1. Check HttpOnly cookie
  if (req.cookies && req.cookies[config.COOKIE_NAME]) {
    token = req.cookies[config.COOKIE_NAME];
  }
  // 2. Check Authorization Bearer header
  else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.substring(7).trim();
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      errorCode: 'AUTH_REQUIRED',
      message: 'Authentication required. Please log in as Admin.'
    });
  }

  try {
    const decoded = jwt.verify(token, config.JWT_SECRET);
    const sessionId = decoded.sessionId;

    // Validate active session against database
    const sessions = db.getAll('sessions');
    let session = sessions.find(s => s.id === sessionId);

    // On Vercel serverless, /tmp is not shared across instances; trust verified JWT if session isn't in local /tmp
    if (!session && config.IS_VERCEL && decoded.userId) {
      session = {
        id: sessionId,
        userId: decoded.userId,
        username: decoded.username,
        role: decoded.role,
        expiresAt: decoded.exp ? new Date(decoded.exp * 1000).toISOString() : new Date(Date.now() + 86400000).toISOString(),
        lastActiveAt: new Date().toISOString()
      };
    }

    if (!session) {
      return res.status(401).json({
        success: false,
        errorCode: 'SESSION_REVOKED',
        message: 'Your session has been terminated or logged out from another device.'
      });
    }

    // Check expiration
    if (new Date(session.expiresAt) < new Date()) {
      db.remove('sessions', sessionId);
      return res.status(401).json({
        success: false,
        errorCode: 'SESSION_EXPIRED',
        message: 'Your session has expired. Please log in again.'
      });
    }

    // Verify user exists and is Admin
    const user = db.getById('users', session.userId);
    if (!user || user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        errorCode: 'ACCESS_DENIED',
        message: 'Access restricted to Administrator role only.'
      });
    }

    // Update lastActiveAt periodically (throttle to at most once per 60 seconds)
    const now = Date.now();
    const lastActiveTime = new Date(session.lastActiveAt).getTime();
    if (now - lastActiveTime > 60 * 1000) {
      db.update('sessions', sessionId, {
        lastActiveAt: new Date().toISOString(),
        lastIp: req.ip || req.connection.remoteAddress
      });
    }

    req.user = {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role
    };
    req.sessionId = sessionId;
    req.session = session;

    next();
  } catch (err) {
    logger.warn(`Auth failed: ${err.message}`, { ip: req.ip });
    return res.status(401).json({
      success: false,
      errorCode: 'INVALID_TOKEN',
      message: 'Session token is invalid or corrupted. Please log in again.'
    });
  }
}

module.exports = {
  requireAdmin,
  parseDeviceName
};
