const path = require('path');
const crypto = require('crypto');

module.exports = {
  PORT: process.env.PORT || 3000,
  NODE_ENV: process.env.NODE_ENV || 'production',
  JWT_SECRET: process.env.JWT_SECRET || 'construction_site_mgmt_super_secure_key_2026_!@#$',
  JWT_EXPIRES_IN: '7d',
  COOKIE_NAME: 'csm_auth_token',
  SESSION_TIMEOUT_HOURS: 24 * 7, // 7 days multi-device session
  DATA_DIR: path.join(__dirname, '../../data'),
  UPLOAD_DIR: path.join(__dirname, '../../public/uploads'),
  LOG_DIR: path.join(__dirname, '../../logs'),
  ADMIN_DEFAULT_USER: {
    username: process.env.ADMIN_USER || 'admin',
    password: process.env.ADMIN_PASSWORD || 'AdminPassword@2026',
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
