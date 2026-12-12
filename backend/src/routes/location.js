const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const config = require('../config');
const { Child, Location } = require('../models');
const { authenticate, requireAdult, requireChild, loadOwnChild } = require('../middleware/auth');
const { HttpError, wrap } = require('../utils');
const alerts = require('../services/alerts');
const realtime = require('../services/realtime');
const { requireFeature, accessOf } = require('../services/access');

// Localisation : activée uniquement par le parent, visible des seuls parents du compte, historique effacé après 24 h.

const distance = (a, b) => {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

const tracking = (c) => !!(c.settings?.location?.enabled && c.settings?.location?.ownDevice);

/* ---------------- Tuiles de carte (OpenStreetMap, via le serveur) ---------------- */
const tilesDir = path.join(config.uploadsDir, 'tiles');
fs.mkdirSync(tilesDir, { recursive: true });
router.get(
  '/tiles/:z/:x/:y.png',
  authenticate,
  wrap(async (req, res) => {
    const z = Number(req.params.z);
    const x = Number(req.params.x);
    const y = Number(req.params.y);
    if (![z, x, y].every(Number.isInteger) || z < 3 || z > 18) throw new HttpError(400, 'Tuile invalide');
    const file = path.join(tilesDir, `${z}_${x}_${y}.png`);
    if (!fs.existsSync(file)) {
      const r = await fetch(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`, { headers: { 'User-Agent': 'TilooApp/1.0 (aide@tiloo.app)' } });
      if (!r.ok) throw new HttpError(502, 'Carte indisponible');
      fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    }
    res.setHeader('Cache-Control', 'private, max-age=604800');
    res.sendFile(file);
  })
);

/* ---------------- Côté enfant (invisible dans l'interface) ---------------- */
router.post(
  '/report',
  authenticate,
  requireChild,
  wrap(async (req, res) => {
    const c = req.child;
    if (!tracking(c) || !(await accessOf(c.family)).features.location) return res.json({ ok: false });
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new HttpError(400, 'Position invalide');
    await Location.create({ child: c._id, lat, lng, accuracy: Number(req.body.accuracy) || null });
    // Zones : notification à l'arrivée et au départ.
    const inside = (c.zones || [])
      .map((z) => ({ z, d: distance({ lat, lng }, z) }))
      .filter((x) => x.d <= (x.z.radius || 150))
      .sort((a, b) => a.d - b.d)[0]?.z;
    const now = inside?.name || null;
    if ((c.currentZone || null) !== now) {
      const prev = (c.zones || []).find((z) => z.name === c.currentZone);
      if (prev?.alerts) await alerts.raise({ child: c, level: 'info', type: 'zone', title: `Départ de ${c.firstName} : ${prev.name}`, reason: `Départ de la zone « ${prev.name} »` });
      if (inside?.alerts) await alerts.raise({ child: c, level: 'info', type: 'zone', title: `Arrivée de ${c.firstName} : ${inside.name}`, reason: `Arrivée dans la zone « ${inside.name} »` });
      c.currentZone = now;
      await c.save();
      realtime.toFamily(c.family, 'location', { child: c._id, firstName: c.firstName, zone: now, left: c.zones.find((z) => z.name === (prev?.name))?.name || null });
    }
    res.json({ ok: true });
  })
);

/* ---------------- Côté parent ---------------- */
router.get(
  '/:childId',
  authenticate,
  requireAdult,
  requireFeature('location'),
  wrap(async (req, res) => {
    if (req.user.role !== 'parent') throw new HttpError(403, 'Réservé aux parents');
    const c = await loadOwnChild(req, req.params.childId);
    const history = await Location.find({ child: c._id }).sort({ at: -1 }).limit(60);
    res.json({
      enabled: !!c.settings?.location?.enabled,
      ownDevice: !!c.settings?.location?.ownDevice,
      last: history[0] || null,
      history: history.map((h) => ({ lat: h.lat, lng: h.lng, at: h.at })),
      zones: c.zones,
      currentZone: c.currentZone || null,
    });
  })
);

router.put(
  '/:childId',
  authenticate,
  requireAdult,
  requireFeature('location'),
  wrap(async (req, res) => {
    if (req.user.role !== 'parent') throw new HttpError(403, 'Réservé aux parents');
    const c = await loadOwnChild(req, req.params.childId);
    c.settings.location = { enabled: !!req.body.enabled, ownDevice: !!req.body.ownDevice };
    c.markModified('settings');
    if (!req.body.enabled) {
      await Location.deleteMany({ child: c._id });
      c.currentZone = undefined;
    }
    await c.save();
    realtime.toChild(c._id, 'settings', {});
    res.json(c.settings.location);
  })
);

router.post(
  '/:childId/zones',
  authenticate,
  requireAdult,
  requireFeature('location'),
  wrap(async (req, res) => {
    const c = await loadOwnChild(req, req.params.childId);
    const { name, icon, lat, lng, radius } = req.body || {};
    if (!name || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) throw new HttpError(400, 'Nom et position requis');
    c.zones.push({ name: String(name).slice(0, 30), icon: icon || 'home', lat: Number(lat), lng: Number(lng), radius: Math.min(1000, Math.max(50, Number(radius) || 150)), alerts: true });
    await c.save();
    res.status(201).json(c.zones);
  })
);

router.patch(
  '/:childId/zones/:zoneId',
  authenticate,
  requireAdult,
  requireFeature('location'),
  wrap(async (req, res) => {
    const c = await loadOwnChild(req, req.params.childId);
    const z = c.zones.id(req.params.zoneId);
    if (!z) throw new HttpError(404, 'Zone introuvable');
    for (const k of ['name', 'alerts', 'radius']) if (req.body[k] !== undefined) z[k] = req.body[k];
    await c.save();
    res.json(c.zones);
  })
);

router.delete(
  '/:childId/zones/:zoneId',
  authenticate,
  requireAdult,
  requireFeature('location'),
  wrap(async (req, res) => {
    const c = await loadOwnChild(req, req.params.childId);
    c.zones = c.zones.filter((z) => String(z._id) !== req.params.zoneId);
    await c.save();
    res.json(c.zones);
  })
);

// « Faire sonner l'appareil ».
router.post(
  '/:childId/ring',
  authenticate,
  requireAdult,
  requireFeature('location'),
  wrap(async (req, res) => {
    const c = await loadOwnChild(req, req.params.childId);
    realtime.toChild(c._id, 'ring', { at: Date.now() });
    res.json({ ok: true });
  })
);

module.exports = router;
