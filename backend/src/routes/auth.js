const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { User, Family, Child, Mission, Video, Message, Conversation, Alert, Note, Usage, StarTx, GameResult, RewardRequest, Friendship } = require('../models');
const { authenticate, requireAdult, sign } = require('../middleware/auth');
const { HttpError, wrap } = require('../utils');
const { removeMedia } = require('../services/upload');

const tokenFor = (user) => sign({ sub: String(user._id), kind: 'adult', role: user.role, family: String(user.family || '') });

async function profile(user) {
  const family = user.family ? await Family.findById(user.family) : null;
  const children = user.family ? await Child.find({ family: user.family }).sort({ createdAt: 1 }) : [];
  const members = user.family ? await User.find({ family: user.family }).select('name role relation color avatar') : [];
  return { user: user.toPublic(), family, children, members };
}

router.post(
  '/register',
  wrap(async (req, res) => {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) throw new HttpError(400, 'Prénom, e-mail et mot de passe sont requis');
    if (String(password).length < 6) throw new HttpError(400, 'Le mot de passe doit faire au moins 6 caractères');
    if (await User.findOne({ email: String(email).toLowerCase() })) throw new HttpError(409, 'Un compte existe déjà avec cet e-mail');
    const family = await Family.create({ name: `Famille de ${name}` });
    const user = await User.create({
      name, email, passwordHash: await bcrypt.hash(password, 10), role: 'parent', relation: 'Parent', family: family._id,
    });
    res.status(201).json({ token: tokenFor(user), ...(await profile(user)) });
  })
);

router.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = req.body || {};
    const user = await User.findOne({ email: String(email || '').toLowerCase() });
    if (!user || !user.passwordHash || !(await bcrypt.compare(String(password || ''), user.passwordHash))) {
      throw new HttpError(401, 'E-mail ou mot de passe incorrect');
    }
    res.json({ token: tokenFor(user), ...(await profile(user)) });
  })
);

// Rejoindre une famille via un lien d'invitation (autre parent ou proche).
router.get(
  '/invite/:code',
  wrap(async (req, res) => {
    const family = await Family.findOne({ 'invites.code': req.params.code.toUpperCase() });
    const inv = family?.invites.find((i) => i.code === req.params.code.toUpperCase());
    if (!inv || inv.usedAt) throw new HttpError(404, 'Invitation introuvable ou déjà utilisée');
    const children = await Child.find({ family: family._id }).select('firstName');
    res.json({ role: inv.role, relation: inv.relation, family: family.name, children: children.map((c) => c.firstName) });
  })
);

router.post(
  '/join',
  wrap(async (req, res) => {
    const { code, name, email, password } = req.body || {};
    const family = await Family.findOne({ 'invites.code': String(code || '').toUpperCase() });
    const inv = family?.invites.find((i) => i.code === String(code).toUpperCase());
    if (!inv || inv.usedAt) throw new HttpError(404, 'Invitation introuvable ou déjà utilisée');
    if (!name || !email || !password) throw new HttpError(400, 'Prénom, e-mail et mot de passe sont requis');
    if (await User.findOne({ email: String(email).toLowerCase() })) throw new HttpError(409, 'Un compte existe déjà avec cet e-mail');
    const user = await User.create({
      name, email, passwordHash: await bcrypt.hash(password, 10), role: inv.role, relation: inv.relation || (inv.role === 'parent' ? 'Parent' : 'Proche'), family: family._id,
      adultVerifiedAt: new Date(), charterAcceptedAt: new Date(),
    });
    inv.usedAt = new Date();
    await family.save();
    res.status(201).json({ token: tokenFor(user), ...(await profile(user)) });
  })
);

router.use(authenticate, requireAdult);

router.get('/me', wrap(async (req, res) => res.json(await profile(req.user))));

router.patch(
  '/me',
  wrap(async (req, res) => {
    const allowed = ['name', 'pseudonym', 'darkMode', 'notifications', 'biometrics', 'color', 'relation'];
    for (const k of allowed) if (req.body[k] !== undefined) req.user[k] = req.body[k];
    await req.user.save();
    res.json(await profile(req.user));
  })
);

// Vérification adulte + consentement parental (RGPD : moins de 15 ans).
router.post(
  '/verify',
  wrap(async (req, res) => {
    const { birthYear, consent } = req.body || {};
    const age = new Date().getFullYear() - Number(birthYear);
    if (!birthYear || age < 18) throw new HttpError(400, 'Le compte parent doit être créé par un adulte');
    if (!consent) throw new HttpError(400, 'Votre consentement est nécessaire pour créer le profil de votre enfant');
    req.user.adultVerifiedAt = new Date();
    req.user.consentAt = new Date();
    await req.user.save();
    res.json(await profile(req.user));
  })
);

router.post(
  '/charter',
  wrap(async (req, res) => {
    req.user.charterAcceptedAt = new Date();
    await req.user.save();
    res.json(await profile(req.user));
  })
);

router.post(
  '/pin',
  wrap(async (req, res) => {
    const pin = String(req.body?.pin || '');
    if (!/^\d{4}$/.test(pin)) throw new HttpError(400, 'Le code doit faire 4 chiffres');
    req.user.pinHash = await bcrypt.hash(pin, 10);
    if (req.body.biometrics !== undefined) req.user.biometrics = !!req.body.biometrics;
    await req.user.save();
    res.json(await profile(req.user));
  })
);

router.post(
  '/pin/verify',
  wrap(async (req, res) => {
    if (!req.user.pinHash) return res.json({ ok: true });
    const ok = await bcrypt.compare(String(req.body?.pin || ''), req.user.pinHash);
    if (!ok) throw new HttpError(401, 'Code incorrect');
    res.json({ ok: true });
  })
);

// Export des données de la famille (RGPD).
router.get(
  '/export',
  wrap(async (req, res) => {
    const f = req.user.family;
    const children = await Child.find({ family: f });
    const ids = children.map((c) => c._id);
    const data = {
      exportedAt: new Date(),
      family: await Family.findById(f),
      members: (await User.find({ family: f })).map((u) => u.toPublic()),
      children,
      missions: await Mission.find({ family: f }),
      videos: await Video.find({ child: { $in: ids } }),
      friendships: await Friendship.find({ $or: [{ a: { $in: ids } }, { b: { $in: ids } }] }),
      alerts: await Alert.find({ family: f }),
      usage: await Usage.find({ child: { $in: ids } }),
      games: await GameResult.find({ child: { $in: ids } }),
    };
    res.setHeader('Content-Disposition', 'attachment; filename="tiloo-export.json"');
    res.json(data);
  })
);

// Suppression complète du compte et des données (2e étape : confirmation écrite).
router.delete(
  '/me',
  wrap(async (req, res) => {
    if (req.body?.confirm !== 'SUPPRIMER') throw new HttpError(400, 'Écrivez SUPPRIMER pour confirmer');
    const f = req.user.family;
    const otherParents = await User.countDocuments({ family: f, role: 'parent', _id: { $ne: req.user._id } });
    if (otherParents === 0 && f) {
      const children = await Child.find({ family: f });
      const ids = children.map((c) => c._id);
      const videos = await Video.find({ child: { $in: ids } });
      videos.forEach((v) => removeMedia(v.url));
      const missions = await Mission.find({ family: f });
      missions.forEach((m) => removeMedia(m.photoUrl));
      const convs = await Conversation.find({ children: { $in: ids } });
      await Promise.all([
        Video.deleteMany({ child: { $in: ids } }),
        Mission.deleteMany({ family: f }),
        Note.deleteMany({ family: f }),
        Alert.deleteMany({ family: f }),
        Usage.deleteMany({ child: { $in: ids } }),
        StarTx.deleteMany({ family: f }),
        GameResult.deleteMany({ child: { $in: ids } }),
        RewardRequest.deleteMany({ family: f }),
        Friendship.deleteMany({ $or: [{ a: { $in: ids } }, { b: { $in: ids } }] }),
        Message.deleteMany({ conversation: { $in: convs.map((c) => c._id) } }),
        Conversation.deleteMany({ _id: { $in: convs.map((c) => c._id) } }),
        Child.deleteMany({ family: f }),
        User.deleteMany({ family: f }),
        Family.deleteOne({ _id: f }),
      ]);
    } else {
      await User.deleteOne({ _id: req.user._id });
    }
    res.json({ ok: true });
  })
);

module.exports = router;
