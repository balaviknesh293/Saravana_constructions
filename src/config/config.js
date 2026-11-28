const path = require('path');
const crypto = require('crypto');

const isVercel = Boolean(process.env.VERCEL);
const bundledDataDir = path.join(__dirname, '../../data');

module.exports = {
  PORT: process.env.PORT || 3000,
  NODE_ENV: process.env.NODE_ENV || 'production',
  IS_VERCEL: isVercel,
  JWT_SECRET: process.env.JWT_SECRET || 'construction_site_mgmt_super_secure_key_2026_!@#$',
  JWT_EXPIRES_IN: '7d',
  COOKIE_NAME: 'csm_auth_token',
  SESSION_TIMEOUT_HOURS: 24 * 7, // 7 days multi-device session
  BUNDLED_DATA_DIR: bundledDataDir,
  DATA_DIR: isVercel ? '/tmp/csm-data' : bundledDataDir,
  UPLOAD_DIR: isVercel ? '/tmp/csm-uploads' : path.join(__dirname, '../../public/uploads'),
  LOG_DIR: isVercel ? '/tmp/csm-logs' : path.join(__dirname, '../../logs'),
  ADMIN_DEFAULT_USER: {
    username: process.env.ADMIN_USER || 'admin',
    password: process.env.ADMIN_PASSWORD || 'ratty@610',
    fullName: 'Chief Site Administrator',
    email: 'admin@constructionsite.local',
    role: 'ADMIN'
  },
  PROJECT_INFO: {
    name: 'Saravana Constructions - Site Tower B',
    code: 'SRV-TWR-B-2026',
    location: 'Plot 42, Metro Expressway Junction, Phase 2',
    currency: '₹',
    manager: 'Er. Rajesh Varma'
  }
};
