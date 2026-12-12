const { Usage } = require('../models');
const { dayKey, localParts, minutesOfDay } = require('../utils');

async function today(childId) {
  return Usage.findOneAndUpdate(
    { child: childId, date: dayKey() },
    { $setOnInsert: { child: childId, date: dayKey() } },
    { upsert: true, returnDocument: 'after' }
  );
}

// État du temps d'écran : le soleil qui descend côté enfant, la fin en douceur.
function timeState(child, usage, now = new Date()) {
  const s = child.settings || {};
  const { weekday, hour, minute } = localParts(now);
  const weekend = weekday === 0 || weekday === 6;
  const limit = weekend ? s.dailyMinutes?.weekend ?? 60 : s.dailyMinutes?.week ?? 45;
  const used = Math.floor((usage?.seconds || 0) / 60);
  const nowMin = hour * 60 + minute;
  const start = minutesOfDay(s.schedule?.start || '08:00');
  const end = minutesOfDay(s.schedule?.end || '19:00');
  const untilEnd = end - nowMin;
  const remaining = Math.max(0, Math.min(limit - used, untilEnd));

  let phase = 'normal';
  let closed = null;
  if (!(s.allowedDays || [0, 1, 2, 3, 4, 5, 6]).includes(weekday)) closed = 'day';
  else if (nowMin < start) closed = 'early';
  else if (nowMin >= end) closed = 'night';
  if (usage?.endedAt) closed = 'ended';

  const pauseActive = child.pause?.active && (!child.pause.until || new Date(child.pause.until) > now);
  if (pauseActive) phase = 'paused';
  else if (closed) phase = 'closed';
  else if (remaining <= 0) phase = 'timeup';
  else if (remaining <= 2) phase = 'two';
  else if (remaining <= 5) phase = 'five';
  else if (remaining <= 10) phase = 'ten';

  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const ratio = limit > 0 ? Math.min(1, remaining / limit) : 0;
  const evening = nowMin >= 19 * 60;
  // Filtre anti-lumière bleue : couche chaude à 8 % le soir (dès 19 h), 14 % la nuit (21 h – 7 h).
  const night = nowMin >= 21 * 60 || nowMin < 7 * 60;
  const mode = s.blueLight || 'evening';
  const warm = mode === 'never' ? 0 : night ? 0.14 : evening || mode === 'always' ? 0.08 : 0;
  return {
    warm,
    limit,
    used,
    remaining,
    ratio,
    phase,
    closed,
    weekend,
    evening,
    pause: pauseActive ? { reason: child.pause.reason || 'meal', until: child.pause.until } : null,
    opensAt: s.schedule?.start || '08:00',
    closesAt: s.schedule?.end || '19:00',
    now: hhmm(nowMin),
  };
}

function messagingOpen(child, now = new Date()) {
  const m = child.settings?.messaging || {};
  if (m.enabled === false) return { open: false, reason: 'off' };
  const { hour, minute } = localParts(now);
  const nowMin = hour * 60 + minute;
  if (nowMin < minutesOfDay(m.start || '09:00') || nowMin >= minutesOfDay(m.end || '19:00')) {
    return { open: false, reason: 'hours', start: m.start, end: m.end };
  }
  return { open: true, start: m.start, end: m.end };
}

module.exports = { today, timeState, messagingOpen };
