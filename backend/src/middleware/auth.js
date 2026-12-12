const jwt = require('jsonwebtoken');
const config = require('../config');
const { HttpError } = require('../utils');
const { User, Child, Family } = require('../models');

function sign(payload, expiresIn = '90d') {
  return jwt.sign(payload, config.jwtSecret, { expiresIn });
}

function readToken(req) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7);
  if (req.query && req.query.token) return String(req.query.token);
  return null;
}

// Authentifie un adulte (parent ou proche) ou un enfant selon le jeton.
async function authenticate(req, _res, next) {
  try {
    const token = readToken(req);
    if (!token) throw new HttpError(401, 'Connexion requise');
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      throw new HttpError(401, 'Session expirée, reconnectez-vous');
    }
    if (payload.kind === 'child') {
      const child = await Child.findById(payload.sub);
      if (!child) throw new HttpError(401, 'Profil introuvable');
      req.child = child;
      req.familyId = String(child.family);
    } else {
      const user = await User.findById(payload.sub);
      if (!user) throw new HttpError(401, 'Compte introuvable');
      if (user.disabledAt) throw new HttpError(401, 'Ce compte est suspendu. Écrivez à aide@tiloo.app');
      req.user = user;
      req.familyId = user.family ? String(user.family) : null;
    }
    // Famille suspendue par l'équipe Tiloo : plus aucun accès, enfants compris.
    if (req.familyId && (await Family.exists({ _id: req.familyId, suspendedAt: { $ne: null } }))) {
      throw new HttpError(401, 'Cette famille est suspendue. Écrivez à aide@tiloo.app');
    }
    req.auth = payload;
    next();
  } catch (e) {
    next(e);
  }
}

const requireAdult = (req, _res, next) => (req.user ? next() : next(new HttpError(403, 'Espace réservé aux adultes')));
const requireParent = (req, _res, next) =>
  req.user && req.user.role === 'parent' ? next() : next(new HttpError(403, 'Réservé aux parents'));
const requireAdmin = (req, _res, next) => (req.user && req.user.role === 'admin' ? next() : next(new HttpError(403, 'Réservé à l’équipe Tiloo')));
const requireChild = (req, _res, next) => (req.child ? next() : next(new HttpError(403, 'Réservé à l’espace enfant')));

// Vérifie qu'un enfant appartient bien à la famille de l'adulte connecté.
async function loadOwnChild(req, id) {
  const child = await Child.findById(id);
  if (!child || String(child.family) !== String(req.familyId)) throw new HttpError(404, 'Enfant introuvable');
  return child;
}

module.exports = { sign, authenticate, requireAdult, requireParent, requireAdmin, requireChild, loadOwnChild, readToken };
