const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const config = require('../config');
const { authenticate } = require('../middleware/auth');
const { Mission } = require('../models');
const { HttpError, wrap } = require('../utils');

// Médias privés : jeton obligatoire (en-tête ou ?token=). Jamais de lien public.
router.get(
  '/:folder/:file',
  authenticate,
  wrap(async (req, res) => {
    const { folder, file } = req.params;
    if (!/^[\w-]+\.[\w]+$/.test(file)) throw new HttpError(400, 'Fichier invalide');
    const full = path.join(config.uploadsDir, folder, file);
    if (!full.startsWith(config.uploadsDir) || !fs.existsSync(full)) throw new HttpError(404, 'Fichier introuvable');
    if (folder === 'missions') {
      // Photo de mission : visible du seul parent.
      if (!req.user) throw new HttpError(403, 'Photo visible du seul parent');
      const m = await Mission.findOne({ photoUrl: `/api/media/missions/${file}` });
      if (!m || String(m.family) !== String(req.familyId)) throw new HttpError(403, 'Accès refusé');
    }
    if (folder === 'lessons') {
      // Leçon d'une mission (photos du cahier, PDF, photo d'exemple) : visible de la famille.
      const url = `/api/media/lessons/${file}`;
      const m = await Mission.findOne({ $or: [{ 'lesson.photos': url }, { 'lesson.pdfUrl': url }, { examplePhotoUrl: url }] });
      if (!m || String(m.family) !== String(req.familyId)) throw new HttpError(403, 'Accès refusé');
    }
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('Content-Disposition', 'inline');
    res.sendFile(full);
  })
);

module.exports = router;
