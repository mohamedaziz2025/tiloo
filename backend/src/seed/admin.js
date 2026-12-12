// Compte administrateur du dashboard web : créé depuis ADMIN_EMAIL / ADMIN_PASSWORD,
// ou en ligne de commande : node src/seed/admin.js <email> <mot de passe> [nom]
const bcrypt = require('bcryptjs');
const config = require('../config');
const { User } = require('../models');

async function upsertAdmin(email, password, name = 'Équipe Tiloo', { reset = false } = {}) {
  const mail = String(email).toLowerCase().trim();
  const existing = await User.findOne({ email: mail });
  if (existing && existing.role !== 'admin') throw new Error(`${mail} est déjà un compte ${existing.role}`);
  if (existing && !reset) return existing;
  const passwordHash = await bcrypt.hash(String(password), 10);
  if (existing) {
    existing.passwordHash = passwordHash;
    existing.disabledAt = undefined;
    await existing.save();
    console.log(`[admin] mot de passe de ${mail} mis à jour`);
    return existing;
  }
  const u = await User.create({ email: mail, name, passwordHash, role: 'admin', relation: 'Équipe Tiloo' });
  console.log(`[admin] compte ${mail} créé`);
  return u;
}

async function ensureAdmin() {
  if (!config.adminEmail || !config.adminPassword) {
    if (!(await User.exists({ role: 'admin' }))) console.warn('[admin] aucun administrateur : définissez ADMIN_EMAIL et ADMIN_PASSWORD');
    return null;
  }
  return upsertAdmin(config.adminEmail, config.adminPassword);
}

if (require.main === module) {
  const [email, password, name] = process.argv.slice(2);
  if (!email || !password || password.length < 10) {
    console.error('Usage : node src/seed/admin.js <email> <mot de passe (10 caractères min.)> [nom]');
    process.exit(1);
  }
  require('../db').connect()
    .then(() => upsertAdmin(email, password, name, { reset: true }))
    .then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
}

module.exports = { ensureAdmin, upsertAdmin };
