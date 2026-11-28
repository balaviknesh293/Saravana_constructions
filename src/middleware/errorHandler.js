const logger = require('../utils/logger');
const db = require('../db/jsonDb');

function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || (res.statusCode !== 200 ? res.statusCode : 500);
  const errorCode = err.code || 'INTERNAL_SERVER_ERROR';

  logger.error(`API Error [${req.method} ${req.originalUrl}]: ${err.message}`, {
    stack: err.stack,
    ip: req.ip,
    user: req.user ? req.user.username : 'anonymous'
  });

  // Record in audit log
  db.logEvent('SYSTEM_ERROR', 'ERROR', `${req.method} ${req.originalUrl}: ${err.message}`, {
    statusCode,
    errorCode,
    path: req.originalUrl,
    ip: req.ip
  });

  res.status(statusCode).json({
    success: false,
    errorCode,
    message: err.isOperational ? err.message : (process.env.NODE_ENV === 'development' ? err.message : 'An internal processing error occurred.'),
    timestamp: new Date().toISOString()
  });
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    errorCode: 'NOT_FOUND',
    message: `Resource not found: ${req.method} ${req.originalUrl}`
  });
}

module.exports = {
  errorHandler,
  notFoundHandler
};
