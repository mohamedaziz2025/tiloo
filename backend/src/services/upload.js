const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config');

const dirs = ['videos', 'photos', 'voice', 'tiloo', 'music', 'notes', 'missions', 'challenges', 'lessons'];
for (const d of dirs) fs.mkdirSync(path.join(config.uploadsDir, d), { recursive: true });

const ext = (file) => {
  const fromName = path.extname(file.originalname || '').toLowerCase();
  if (fromName) return fromName;
  if (file.mimetype?.includes('video')) return '.mp4';
  if (file.mimetype?.includes('webm')) return '.webm';
  if (file.mimetype?.includes('ogg')) return '.ogg';
  if (file.mimetype?.includes('audio')) return '.m4a';
  if (file.mimetype?.includes('pdf')) return '.pdf';
  return '.jpg';
};

function uploader(folder, maxMb = 80) {
  return multer({
    storage: multer.diskStorage({
      destination: path.join(config.uploadsDir, folder),
      filename: (_req, file, cb) => cb(null, crypto.randomUUID() + ext(file)),
    }),
    limits: { fileSize: maxMb * 1024 * 1024 },
  });
}

// Les médias privés (photos de missions, messages) passent par /api/media avec jeton.
const mediaUrl = (folder, filename) => `/api/media/${folder}/${filename}`;

function removeMedia(url) {
  if (!url || !url.startsWith('/api/media/')) return;
  const rel = url.replace('/api/media/', '');
  const full = path.join(config.uploadsDir, rel);
  if (full.startsWith(config.uploadsDir)) fs.promises.unlink(full).catch(() => {});
}

module.exports = { uploader, mediaUrl, removeMedia };
