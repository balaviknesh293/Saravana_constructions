const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const config = require('../config/config');
const db = require('../db/jsonDb');
const { requireAdmin, parseDeviceName } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimiter');
const logger = require('../utils/logger');

// POST /api/auth/login
router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        errorCode: 'MISSING_CREDENTIALS',
        message: 'Username and password are required.'
      });
    }

    const users = db.getAll('users');
    const user = users.find(u => u.username.toLowerCase() === username.trim().toLowerCase());

    if (!user) {
      db.logEvent('AUTH_FAILURE', 'WARN', `Failed login attempt for unknown user: ${username}`, { ip: req.ip });
      return res.status(401).json({
        success: false,
        errorCode: 'INVALID_CREDENTIALS',
        message: 'Invalid administrator credentials.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      db.logEvent('AUTH_FAILURE', 'WARN', `Failed login attempt (wrong password) for user: ${username}`, { ip: req.ip });
      return res.status(401).json({
        success: false,
        errorCode: 'INVALID_CREDENTIALS',
        message: 'Invalid administrator credentials.'
      });
    }

    // Create a new multi-device session
    const sessionId = uuidv4();
    const userAgent = req.headers['user-agent'] || '';
    const deviceName = parseDeviceName(userAgent);
    const clientIp = req.ip || req.connection.remoteAddress || '127.0.0.1';

    const token = jwt.sign(
      {
        sessionId,
        userId: user.id,
        role: user.role
      },
      config.JWT_SECRET,
      { expiresIn: config.JWT_EXPIRES_IN }
    );

    const expiresAt = new Date(Date.now() + config.SESSION_TIMEOUT_HOURS * 3600 * 1000).toISOString();

    const newSession = {
      id: sessionId,
      userId: user.id,
      device: deviceName,
      ip: clientIp,
      userAgent: userAgent.substring(0, 255),
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      expiresAt
    };

    // Save session in DB
    const sessions = db.getAll('sessions');
    // Remove expired sessions
    const now = new Date();
    const activeSessions = sessions.filter(s => new Date(s.expiresAt) > now);
    activeSessions.push(newSession);
    db.write('sessions', activeSessions);

    // Update lastLogin for user
    db.update('users', user.id, { lastLogin: new Date().toISOString() });

    // Set secure HttpOnly cookie
    res.cookie(config.COOKIE_NAME, token, {
      httpOnly: true,
      secure: config.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: config.SESSION_TIMEOUT_HOURS * 3600 * 1000
    });

    db.logEvent('AUTH_LOGIN_SUCCESS', 'INFO', `Admin logged in from ${deviceName} [${clientIp}]`, {
      sessionId,
      device: deviceName
    });

    return res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        role: user.role
      },
      session: {
        id: sessionId,
        device: deviceName,
        createdAt: newSession.createdAt,
        expiresAt
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAdmin, (req, res) => {
  res.json({
    success: true,
    user: req.user,
    session: {
      id: req.sessionId,
      device: req.session.device,
      createdAt: req.session.createdAt,
      lastActiveAt: req.session.lastActiveAt,
      ip: req.session.ip
    },
    project: config.PROJECT_INFO,
    sites: db.getAll('sites') || []
  });
});

// POST /api/auth/logout
router.post('/logout', requireAdmin, (req, res) => {
  const sessionId = req.sessionId;
  db.remove('sessions', sessionId);

  res.clearCookie(config.COOKIE_NAME);

  db.logEvent('AUTH_LOGOUT', 'INFO', `Admin logged out session ${sessionId}`, {
    device: req.session.device
  });

  res.json({
    success: true,
    message: 'Logged out successfully.'
  });
});

// GET /api/auth/sessions (Multi-device session listing)
router.get('/sessions', requireAdmin, (req, res) => {
  const sessions = db.getAll('sessions');
  const now = new Date();
  
  const mapped = sessions
    .filter(s => new Date(s.expiresAt) > now)
    .map(s => ({
      id: s.id,
      device: s.device,
      ip: s.ip,
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt,
      expiresAt: s.expiresAt,
      isCurrent: s.id === req.sessionId
    }))
    .sort((a, b) => new Date(b.lastActiveAt) - new Date(a.lastActiveAt));

  res.json({
    success: true,
    sessions: mapped,
    totalActive: mapped.length
  });
});

// DELETE /api/auth/sessions/:id (Revoke a specific device)
router.delete('/sessions/:id', requireAdmin, (req, res) => {
  const targetId = req.params.id;
  const sessions = db.getAll('sessions');
  const target = sessions.find(s => s.id === targetId);

  if (!target) {
    return res.status(404).json({
      success: false,
      errorCode: 'SESSION_NOT_FOUND',
      message: 'Specified session does not exist or has already expired.'
    });
  }

  db.remove('sessions', targetId);

  db.logEvent('SESSION_REVOKED', 'WARN', `Revoked device session ${targetId} (${target.device})`, {
    targetId,
    device: target.device,
    revokedBySession: req.sessionId
  });

  if (targetId === req.sessionId) {
    res.clearCookie(config.COOKIE_NAME);
  }

  res.json({
    success: true,
    message: `Session for device "${target.device}" successfully revoked.`
  });
});

// POST /api/auth/sessions/revoke-others
router.post('/sessions/revoke-others', requireAdmin, (req, res) => {
  const sessions = db.getAll('sessions');
  const remaining = sessions.filter(s => s.id === req.sessionId);
  const revokedCount = sessions.length - remaining.length;

  db.write('sessions', remaining);

  db.logEvent('SESSIONS_REVOKE_OTHERS', 'WARN', `Revoked ${revokedCount} other device sessions`, {
    currentSessionId: req.sessionId
  });

  res.json({
    success: true,
    revokedCount,
    message: `Successfully disconnected ${revokedCount} other device session(s). Only this device remains active.`
  });
});

// PUT /api/auth/change-password
router.put('/change-password', requireAdmin, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        errorCode: 'MISSING_FIELDS',
        message: 'Current password and new password are required.'
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        errorCode: 'PASSWORD_TOO_SHORT',
        message: 'New password must be at least 8 characters long.'
      });
    }

    const user = db.getById('users', req.user.id);
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        errorCode: 'WRONG_CURRENT_PASSWORD',
        message: 'The current password provided is incorrect.'
      });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    db.update('users', user.id, { passwordHash: newHash });

    db.logEvent('PASSWORD_CHANGED', 'INFO', `Admin password changed successfully.`, {
      userId: user.id
    });

    res.json({
      success: true,
      message: 'Password successfully updated.'
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
