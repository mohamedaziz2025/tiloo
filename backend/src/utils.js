const crypto = require('crypto');
const config = require('./config');

// Erreur HTTP avec message lisible côté app.
class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function randomCode(len = 6) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

// Dates « locales » (Europe/Paris) au format YYYY-MM-DD.
function dayKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

function localParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: config.timezone, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { weekday: days[get('weekday')], hour: Number(get('hour')) % 24, minute: Number(get('minute')) };
}

function minutesOfDay(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return h * 60 + (m || 0);
}

// Lundi 00:00 (heure locale approximée) de la semaine courante.
function weekStart(date = new Date()) {
  const { weekday } = localParts(date);
  const diff = (weekday + 6) % 7;
  const d = new Date(date.getTime() - diff * 86400000);
  return new Date(`${dayKey(d)}T00:00:00`);
}

function ageOf(birthYear) {
  return new Date().getFullYear() - Number(birthYear || new Date().getFullYear());
}

// Générateur pseudo-aléatoire reproductible (duels : mêmes questions pour les deux joueurs).
function seededRandom(seed) {
  let s = typeof seed === 'number' ? seed : [...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}

module.exports = { HttpError, wrap, randomCode, dayKey, localParts, minutesOfDay, weekStart, ageOf, seededRandom, pick };
