const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const db = require('./db');
const realtime = require('./services/realtime');
const catalog = require('./services/catalog');
const { PRESETS } = require('./services/presets');
const questions = require('./services/questions');

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '2mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'tiny' : 'dev'));

app.get('/api/health', (_req, res) => res.json({ ok: true, name: 'tiloo-api', time: new Date() }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));
app.use('/api/admin/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }));

// Contenus publics de l'équipe Tiloo (vidéos éducatives, musiques).
app.use('/static/tiloo', express.static(path.join(config.uploadsDir, 'tiloo'), { maxAge: '7d' }));
app.use('/static/music', express.static(path.join(config.uploadsDir, 'music'), { maxAge: '7d' }));

app.get('/api/catalog', (_req, res) =>
  res.json({
    themes: catalog.THEMES, passions: catalog.PASSIONS, grades: catalog.GRADES, missionTemplates: catalog.MISSION_TEMPLATES,
    challengeTypes: catalog.CHALLENGE_TYPES, stickers: catalog.STICKERS, reactions: catalog.REACTIONS, createIdeas: catalog.CREATE_IDEAS,
    music: catalog.MUSIC.map((m) => ({ ...m, url: `/static/music/${m.key}.m4a` })), refusalNotes: catalog.REFUSAL_NOTES, presets: PRESETS, games: catalog.GAMES,
    subjects: questions.SUBJECTS, schoolGrades: questions.GRADES,
  })
);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/family', require('./routes/family'));
app.use('/api/children', require('./routes/children'));
app.use('/api/child', require('./routes/child').router);
app.use('/api/notes', require('./routes/child').notesAdult);
app.use('/api/videos', require('./routes/videos'));
app.use('/api/missions', require('./routes/missions'));
app.use('/api/friends', require('./routes/friends'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/parent', require('./routes/parent'));
app.use('/api/play', require('./routes/play'));
app.use('/api/shop', require('./routes/shop'));
app.use('/api/community', require('./routes/community'));
app.use('/api/advice', require('./routes/advice'));
app.use('/api/media', require('./routes/media'));
app.use('/api/location', require('./routes/location'));
app.use('/api/reels', require('./routes/reels'));
app.use('/api/subscription', require('./routes/subscription'));
app.use('/api/admin', require('./routes/admin'));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Route introuvable' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || (err.name === 'CastError' ? 404 : err.name === 'ValidationError' ? 400 : err.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
  if (status >= 500) console.error(err);
  const message = status === 500 ? 'Une erreur est survenue, réessayez' : err.code === 'LIMIT_FILE_SIZE' ? 'Fichier trop lourd' : err.name === 'CastError' ? 'Introuvable' : err.message;
  res.status(status).json({ error: message, ...(err.extra || {}) });
});

async function start() {
  await db.connect();
  if (config.seedOnStart) {
    try {
      await require('./seed/seed').seed({ onlyIfEmpty: true });
      await require('./seed/migrate').migrate();
    } catch (e) {
      console.error('[seed] échec', e);
    }
  }
  await require('./seed/plans').ensurePlans().catch((e) => console.error('[formules] échec', e));
  await require('./seed/admin').ensureAdmin().catch((e) => console.error('[admin] échec', e.message));
  require('./services/cleanup').start();
  const server = http.createServer(app);
  realtime.init(server);
  server.listen(config.port, () => console.log(`[api] Tiloo écoute sur :${config.port}`));
}

if (require.main === module) start();
module.exports = app;
