const fs = require('fs');
const path = require('path');
const config = require('../config/config');

const LOG_DIR = config.LOG_DIR;
try {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
} catch (err) {
  console.error('Could not create log directory:', err.message);
}

const ERROR_LOG = path.join(LOG_DIR, 'error.log');
const COMBINED_LOG = path.join(LOG_DIR, 'combined.log');

function writeLog(filePath, level, message, meta = {}) {
  const timestamp = new Date().toISOString();
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  const logLine = `[${timestamp}] [${level.toUpperCase()}] ${message}${metaStr}\n`;
  
  // Console output
  if (level === 'error') {
    console.error(logLine.trim());
  } else if (level === 'warn') {
    console.warn(logLine.trim());
  } else {
    console.log(logLine.trim());
  }

  try {
    fs.appendFileSync(filePath, logLine);
  } catch (err) {
    console.error('Failed to write log to file:', err.message);
  }
}

const logger = {
  info: (msg, meta) => {
    writeLog(COMBINED_LOG, 'info', msg, meta);
  },
  warn: (msg, meta) => {
    writeLog(COMBINED_LOG, 'warn', msg, meta);
  },
  error: (msg, meta) => {
    writeLog(COMBINED_LOG, 'error', msg, meta);
    writeLog(ERROR_LOG, 'error', msg, meta);
  },
  security: (msg, meta) => {
    writeLog(COMBINED_LOG, 'security', msg, meta);
  }
};

module.exports = logger;
