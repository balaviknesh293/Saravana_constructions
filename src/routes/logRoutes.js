const express = require('express');
const router = express.Router();
const db = require('../db/jsonDb');
const { requireAdmin } = require('../middleware/auth');
const logger = require('../utils/logger');

// POST /api/logs/ui-error (Receive client-side UI error reports)
router.post('/ui-error', (req, res) => {
  const { message, source, lineno, colno, stack, url, userAgent } = req.body;

  const logEntry = db.logEvent('UI_CLIENT_ERROR', 'ERROR', message || 'Unknown UI Error', {
    source,
    lineno,
    colno,
    stack: stack ? String(stack).substring(0, 1000) : null,
    url,
    ip: req.ip,
    userAgent: (userAgent || req.headers['user-agent'] || '').substring(0, 200)
  });

  logger.error(`UI Error Reported: ${message} at ${source}:${lineno}:${colno}`);

  res.json({
    success: true,
    logId: logEntry.id
  });
});

// GET /api/logs (View system, audit, and error logs)
router.get('/', requireAdmin, (req, res) => {
  const { level, type, limit = 100 } = req.query;
  let logs = db.getAll('auditLogs');

  if (level && level !== 'ALL') {
    logs = logs.filter(l => l.level === level.toUpperCase());
  }

  if (type) {
    logs = logs.filter(l => l.type === type);
  }

  const limitNum = Math.min(500, Math.max(1, parseInt(limit, 10) || 100));
  const paged = logs.slice(0, limitNum);

  const errorCount = logs.filter(l => l.level === 'ERROR').length;
  const warnCount = logs.filter(l => l.level === 'WARN').length;
  const infoCount = logs.filter(l => l.level === 'INFO').length;

  res.json({
    success: true,
    logs: paged,
    totalLogs: logs.length,
    counts: {
      errors: errorCount,
      warnings: warnCount,
      info: infoCount
    }
  });
});

// DELETE /api/logs (Clear error and audit logs)
router.delete('/', requireAdmin, (req, res) => {
  db.write('auditLogs', [
    {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      type: 'LOGS_CLEARED',
      level: 'INFO',
      message: `Logs cleared by Administrator (${req.user.username})`,
      details: { clearedBy: req.user.username, ip: req.ip }
    }
  ]);

  res.json({
    success: true,
    message: 'System logs cleared.'
  });
});

// GET /api/logs/export (Export logs as text for diagnostics)
router.get('/export', requireAdmin, (req, res) => {
  const logs = db.getAll('auditLogs');
  let output = `=======================================================\n`;
  output += `CONSTRUCTION SITE MANAGEMENT - SYSTEM & UI DIAGNOSTIC LOGS\n`;
  output += `Generated: ${new Date().toISOString()} by ${req.user.username}\n`;
  output += `Total Entries: ${logs.length}\n`;
  output += `=======================================================\n\n`;

  logs.forEach(l => {
    output += `[${l.timestamp}] [${l.level}] [${l.type}] ${l.message}\n`;
    if (l.details && Object.keys(l.details).length > 0) {
      output += `  Details: ${JSON.stringify(l.details)}\n`;
    }
    output += `-------------------------------------------------------\n`;
  });

  res.setHeader('Content-Type', 'text/plain');
  res.setHeader('Content-Disposition', 'attachment; filename="system_diagnostic_logs.txt"');
  res.send(output);
});

module.exports = router;
