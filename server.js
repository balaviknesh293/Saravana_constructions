const express = require('express');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const config = require('./src/config/config');
const logger = require('./src/utils/logger');
const db = require('./src/db/excelDb');
const { sanitizeMiddleware } = require('./src/middleware/sanitize');
const { apiLimiter } = require('./src/middleware/rateLimiter');
const { errorHandler, notFoundHandler } = require('./src/middleware/errorHandler');

const authRoutes = require('./src/routes/authRoutes');
const overviewRoutes = require('./src/routes/overviewRoutes');
const purchaseRoutes = require('./src/routes/purchaseRoutes');
const categoryRoutes = require('./src/routes/categoryRoutes');
const exportRoutes = require('./src/routes/exportRoutes');
const maintenanceRoutes = require('./src/routes/maintenanceRoutes');
const logRoutes = require('./src/routes/logRoutes');
const siteRoutes = require('./src/routes/siteRoutes');

const app = express();

// Security & Core Middleware
app.use(helmet({
  contentSecurityPolicy: false
}));
app.use(cors({
  origin: true,
  credentials: true
}));
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(sanitizeMiddleware);

// Ensure Excel database is loaded before handling requests
app.use(async (req, res, next) => {
  try {
    await db.ready();
    next();
  } catch (err) {
    next(err);
  }
});

// Rate Limiting for API
app.use('/api', apiLimiter);

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'HEALTHY',
    storage: 'excel',
    databaseFile: 'data/database.xlsx',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/overview', overviewRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/logs', logRoutes);
app.use('/api/sites', siteRoutes);

// 404 for unknown API endpoints
app.use('/api', notFoundHandler);

// Static Uploads & Frontend Assets
app.use('/uploads', express.static(config.UPLOAD_DIR));
app.use(express.static(path.join(__dirname, 'public')));

// SPA Fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Global Error Handler
app.use(errorHandler);

if (require.main === module) {
  const server = app.listen(config.PORT, () => {
    logger.info(`Construction Site Management Server running on port ${config.PORT} (Excel storage: ${db.excelPath})`);
  });

  const shutdown = async () => {
    logger.info('Shutting down gracefully, flushing Excel database...');
    await db.flush();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = app;
