// Génère avec ffmpeg les vidéos éducatives de démonstration, les vidéos d'enfants
// d'exemple et les musiques de la bibliothèque Tiloo.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const config = require('../config');

const fontDir = path.dirname(require.resolve('@expo-google-fonts/baloo-2/package.json'));
const FONT_BOLD = path.join(fontDir, '800ExtraBold', 'Baloo2_800ExtraBold.ttf');
const FONT_TEXT = path.join(fontDir, '600SemiBold', 'Baloo2_600SemiBold.ttf');

const hasFfmpeg = () => {
  try {
    return spawnSync('ffmpeg', ['-version']).status === 0;
  } catch {
    return false;
  }
};

const hex = (c) => `0x${String(c).replace('#', '')}`;

function wrap(text, max) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max) {
      if (cur) lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

function run(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args]);
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(err.slice(-800)))));
  });
}

let tmpCounter = 0;
function textFile(dir, text) {
  const f = path.join(dir, `t${tmpCounter++}.txt`);
  fs.writeFileSync(f, text);
  return f;
}

// Ligne centrée horizontalement, affichée entre deux instants.
function line(dir, text, { y, size, color, font = FONT_BOLD, from, to }) {
  const enable = from !== undefined ? `:enable='between(t,${from},${to})'` : '';
  const alpha = from !== undefined ? `:alpha='min(1,(t-${from})*3)'` : '';
  return `drawtext=fontfile=${font}:textfile=${textFile(dir, text)}:fontsize=${size}:fontcolor=${hex(color)}:x=(w-text_w)/2:y=${y}${enable}${alpha}`;
}

const melody = (base, speed, wave = 'sin') =>
  `aevalsrc=exprs='0.07*${wave}(2*PI*t*${base}*pow(2,(floor(mod(t*${speed},4))*${speed > 2 ? 3 : 4})/12))*(0.7+0.3*sin(2*PI*t*0.5))+0.03*sin(2*PI*t*${base / 2})':s=44100`;

async function tilooVideo(v, out) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiloo-'));
  const D = 13;
  const filters = [
    `drawbox=x=0:y=0:w=iw:h=170:color=black@0.15:t=fill`,
    `drawtext=fontfile=${FONT_BOLD}:textfile=${textFile(dir, 'tiloo')}:fontsize=64:fontcolor=${hex(v.accent)}:x=44:y=58`,
    `drawtext=fontfile=${FONT_TEXT}:textfile=${textFile(dir, v.theme.toUpperCase())}:fontsize=34:fontcolor=${hex(v.accent)}:x=w-text_w-44:y=78`,
  ];
  const titleLines = wrap(v.title, 16);
  titleLines.forEach((l, i) => filters.push(line(dir, l, { y: 300 + i * 92, size: 84, color: v.accent })));
  filters.push(`drawbox=x=50:y=860:w=620:h=260:color=white@0.92:t=fill:enable='gte(t,1.5)'`);
  const seg = (D - 1.5) / v.captions.length;
  v.captions.forEach((c, i) => {
    const from = (1.5 + i * seg).toFixed(2);
    const to = (1.5 + (i + 1) * seg).toFixed(2);
    wrap(c, 24).forEach((l, j) => filters.push(line(dir, l, { y: 905 + j * 62, size: 50, color: '#1E2240', font: FONT_TEXT, from, to })));
  });
  await run([
    '-f', 'lavfi', '-i', `color=c=${hex(v.color)}:s=720x1280:d=${D}:r=24`,
    '-f', 'lavfi', '-i', `${melody(v.color.length * 30 + 220, 2)}:d=${D}`,
    '-vf', filters.join(','),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '64k', '-shortest', '-movflags', '+faststart', out,
  ]);
  fs.rmSync(dir, { recursive: true, force: true });
}

async function childVideo({ title, author, color, duration = 12 }, out) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiloo-'));
  const filters = [];
  wrap(title, 15).forEach((l, i) => filters.push(line(dir, l, { y: 420 + i * 96, size: 88, color: '#1E2240' })));
  filters.push(line(dir, `Une vidéo de ${author}`, { y: 820, size: 46, color: '#1E2240', font: FONT_TEXT }));
  filters.push(`drawbox=x=(iw-300)/2:y=980+40*sin(t*3):w=300:h=300:color=white@0.5:t=fill`);
  await run([
    '-f', 'lavfi', '-i', `color=c=${hex(color)}:s=720x1280:d=${duration}:r=24`,
    '-f', 'lavfi', '-i', `${melody(330, 4)}:d=${duration}`,
    '-vf', filters.join(','),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '64k', '-shortest', '-movflags', '+faststart', out,
  ]);
  fs.rmSync(dir, { recursive: true, force: true });
}

// Devinettes sonores de Tiloo : chant de baleine, hululement, hurlement.
const RIDDLE_SOUNDS = {
  baleine: "0.55*sin(2*PI*(140*t-23.87*cos(0.8*PI*t)))*(0.55+0.45*sin(2*PI*0.4*t))*min(1,t*2)*min(1,(6-t)*2)",
  hibou: "0.5*sin(2*PI*(400*t-1.6*cos(12*PI*t)))*(between(mod(t,1.8),0.05,0.4)+between(mod(t,1.8),0.55,1.15))",
  loup: "0.5*sin(2*PI*(350*t-(1000/PI)*cos(PI*t/4)))*min(1,t*3)*min(1,(4.5-t)*2)",
};
async function riddleSound(key, out) {
  const d = key === 'loup' ? 4.5 : key === 'hibou' ? 5.4 : 6;
  await run(['-f', 'lavfi', '-i', `aevalsrc=exprs='${RIDDLE_SOUNDS[key]}':s=44100:d=${d}`, '-c:a', 'aac', '-b:a', '96k', out]);
}

const MUSIC = { joyeux: [392, 4], calme: [262, 1], aventure: [196, 2], drole: [523, 6] };

// Photo de démonstration d'une preuve de défi : une tour de briques colorées.
async function legoPhoto(out) {
  const colors = ['FF7A45', '2FCB8B', '1FB5C9', 'FFC933', '8C7BF7', 'FF7A45', '2FCB8B'];
  const boxes = colors.map((c, i) => {
    const w = 260 - i * 22;
    const y = 600 - (i + 1) * 62;
    return `drawbox=x=(iw-${w})/2:y=${y}:w=${w}:h=56:color=0x${c}:t=fill,drawbox=x=(iw-${w})/2+14:y=${y - 10}:w=22:h=12:color=0x${c}:t=fill,drawbox=x=(iw+${w})/2-36:y=${y - 10}:w=22:h=12:color=0x${c}:t=fill`;
  });
  await run(['-f', 'lavfi', '-i', 'color=c=0xF2E6D8:s=720x720', '-frames:v', '1', '-vf', [`drawbox=x=0:y=600:w=iw:h=120:color=0xDCC3A1:t=fill`, ...boxes].join(','), out]);
}

// Sonnerie « Faire sonner l'appareil ».
async function ringTone(out) {
  await run(['-f', 'lavfi', '-i', "aevalsrc=exprs='0.8*sin(2*PI*880*t)*lt(mod(t,0.5),0.25)+0.4*sin(2*PI*1320*t)*lt(mod(t,0.5),0.25)':s=44100:d=6", '-c:a', 'aac', '-b:a', '96k', out]);
}

async function music(key, out) {
  const [base, speed] = MUSIC[key];
  await run(['-f', 'lavfi', '-i', `${melody(base, speed)}:d=12`, '-c:a', 'aac', '-b:a', '96k', out]);
}

async function generateAll(videos, childVideos = []) {
  if (!hasFfmpeg()) {
    console.warn('[media] ffmpeg absent : médias de démonstration non générés');
    return false;
  }
  const t0 = Date.now();
  for (const v of videos) {
    const out = path.join(config.uploadsDir, 'tiloo', `${v.slug}.mp4`);
    if (!fs.existsSync(out)) await tilooVideo(v, out).catch((e) => console.error('[media]', v.slug, e.message));
  }
  for (const c of childVideos) {
    const out = path.join(config.uploadsDir, 'videos', c.file);
    if (!fs.existsSync(out)) await childVideo(c, out).catch((e) => console.error('[media]', c.file, e.message));
  }
  fs.mkdirSync(path.join(config.uploadsDir, 'challenges'), { recursive: true });
  const lego = path.join(config.uploadsDir, 'challenges', 'demo-lego.jpg');
  if (!fs.existsSync(lego)) await legoPhoto(lego).catch((e) => console.error('[media] lego', e.message));
  const ring = path.join(config.uploadsDir, 'music', 'ring.m4a');
  if (!fs.existsSync(ring)) await ringTone(ring).catch((e) => console.error('[media] ring', e.message));
  for (const key of Object.keys(RIDDLE_SOUNDS)) {
    const out = path.join(config.uploadsDir, 'music', `riddle-${key}.m4a`);
    if (!fs.existsSync(out)) await riddleSound(key, out).catch((e) => console.error('[media] riddle', key, e.message));
  }
  for (const key of Object.keys(MUSIC)) {
    const out = path.join(config.uploadsDir, 'music', `${key}.m4a`);
    if (!fs.existsSync(out)) await music(key, out).catch((e) => console.error('[media]', key, e.message));
  }
  console.log(`[media] médias prêts en ${Math.round((Date.now() - t0) / 1000)} s`);
  return true;
}

module.exports = { generateAll, hasFfmpeg };

if (require.main === module) {
  const { VIDEOS } = require('./content');
  generateAll(VIDEOS).then(() => process.exit(0));
}
