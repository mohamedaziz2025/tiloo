require('dotenv').config({ quiet: true });
const path = require('path');

module.exports = {
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/tiloo',
  jwtSecret: process.env.JWT_SECRET || 'tiloo-dev-secret-change-me',
  uploadsDir: process.env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads'),
  publicUrl: process.env.PUBLIC_URL || '',
  seedOnStart: process.env.SEED_ON_START !== '0',
  timezone: process.env.TZ || 'Europe/Paris',
  // Premier compte du dashboard admin (créé au démarrage s'il n'existe pas).
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
};
