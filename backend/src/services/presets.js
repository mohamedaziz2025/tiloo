// Réglages recommandés par âge (écran « Réglages conseillés »), pour les 8-14 ans.
const PRESETS = {
  '8-10': {
    preset: '8-10',
    dailyMinutes: { week: 60, weekend: 75 },
    schedule: { start: '07:00', end: '20:00' },
    allowedDays: [0, 1, 2, 3, 4, 5, 6],
    videoQuota: 15,
    blockedThemes: [],
    creation: { enabled: true, maxDuration: 30, postsPerDay: 2 },
    messaging: { enabled: true, start: '09:00', end: '20:00', keyboard: true, voice: true, photos: true, drawings: true },
    friendVideos: true,
    blueLight: 'evening',
    blockScreenshots: true,
    games: { starsPerAnswer: 3, dailyCap: 60 },
  },
  '11-14': {
    preset: '11-14',
    dailyMinutes: { week: 75, weekend: 105 },
    schedule: { start: '07:00', end: '21:00' },
    allowedDays: [0, 1, 2, 3, 4, 5, 6],
    videoQuota: 20,
    blockedThemes: [],
    creation: { enabled: true, maxDuration: 60, postsPerDay: 3 },
    messaging: { enabled: true, start: '08:00', end: '21:00', keyboard: true, voice: true, photos: true, drawings: true },
    friendVideos: true,
    blueLight: 'evening',
    blockScreenshots: true,
    games: { starsPerAnswer: 3, dailyCap: 60 },
  },
};
// Anciens modèles (6-9 et 9-12) conservés pour les profils déjà créés.
PRESETS['6-9'] = PRESETS['8-10'];
PRESETS['9-12'] = PRESETS['11-14'];

const presetForAge = (age) => (age >= 11 ? '11-14' : '8-10');

const hours = (hhmm) => String(hhmm).replace(/^0/, '').replace(':00', ' h');
const BLUE = { never: 'Jamais', evening: 'Le soir', always: 'Toujours' };

// Résumé affiché sur la carte « Réglages conseillés pour 10 ans ».
function summary(p) {
  const min = p.dailyMinutes.week;
  return [
    { icon: 'clock', label: 'Temps par jour', value: min % 60 ? `${Math.floor(min / 60)} h ${min % 60}` : `${min / 60} h` },
    { icon: 'bell', label: 'Horaires', value: `${hours(p.schedule.start)} – ${hours(p.schedule.end)}` },
    { icon: 'playCircle', label: 'Reels par jour', value: String(p.videoQuota) },
    { icon: 'moon', label: 'Filtre lumière bleue', value: BLUE[p.blueLight] },
    { icon: 'eyeOff', label: 'Captures d’écran', value: p.blockScreenshots ? 'Bloquées' : 'Autorisées' },
    { icon: 'users', label: 'Vidéos des amis', value: p.friendVideos ? 'Avec validation' : 'Masquées' },
  ];
}

module.exports = { PRESETS, presetForAge, summary };
