const mongoose = require('mongoose');
const config = require('./config');

mongoose.set('strictQuery', true);

async function connect() {
  for (let attempt = 1; ; attempt++) {
    try {
      await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
      console.log('[db] connecté à MongoDB');
      return;
    } catch (err) {
      console.error(`[db] tentative ${attempt} échouée : ${err.message}`);
      if (attempt >= 30) throw err;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

module.exports = { connect };
