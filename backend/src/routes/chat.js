const router = require('express').Router();
const { Conversation, Message, Child, User, Friendship, Alert, Challenge } = require('../models');
const { authenticate, requireChild, requireAdult, loadOwnChild } = require('../middleware/auth');
const { HttpError, wrap } = require('../utils');
const { analyzeText, isNight } = require('../services/moderation');
const usageSvc = require('../services/usage');
const alerts = require('../services/alerts');
const realtime = require('../services/realtime');
const { uploader, mediaUrl } = require('../services/upload');
const { friendIds } = require('./videos');
const tiloo = require('../services/tiloo');

const { assertFeature } = require('../services/access');

router.use(authenticate);

const childMini = (c) => c && { id: c._id, firstName: c.firstName, avatar: c.avatar, color: c.color, kind: 'child' };
const userMini = (u) => u && { id: u._id, name: u.relation && !['Parent', 'Proche'].includes(u.relation) ? u.relation : u.name, color: u.color, kind: 'adult', role: u.role };

async function ensureChildConversations(child) {
  await tiloo.dailyRiddle(child);
  let fam = await Conversation.findOne({ kind: 'family', children: child._id });
  const familyUsers = (await User.find({ family: child.family }).select('_id')).map((u) => u._id);
  if (!fam) fam = await Conversation.create({ kind: 'family', title: 'Ma famille', children: [child._id], users: familyUsers });
  else if (familyUsers.length !== fam.users.length) {
    fam.users = familyUsers;
    await fam.save();
  }
  const friends = await friendIds(child._id);
  for (const f of friends) {
    const exists = await Conversation.exists({ kind: 'direct', children: { $all: [child._id, f], $size: 2 } });
    if (!exists) await Conversation.create({ kind: 'direct', children: [child._id, f] });
  }
  return friends.map(String);
}

async function canAccess(req, conv, write = false) {
  if (req.child) return conv.children.map(String).includes(String(req.child._id));
  const isMember = conv.users.map(String).includes(String(req.user._id));
  if (isMember) return true;
  if (write) return false;
  // Lecture par le parent : toutes les conversations de ses enfants.
  if (req.user.role !== 'parent') return false;
  return Child.exists({ _id: { $in: conv.children }, family: req.familyId });
}

async function present(conv, viewer) {
  const children = await Child.find({ _id: { $in: conv.children } }).select('firstName avatar color family');
  const users = await User.find({ _id: { $in: conv.users } }).select('name relation color role family');
  const others = children.filter((c) => String(c._id) !== String(viewer));
  let title = conv.title;
  if (conv.kind === 'direct') title = others.map((c) => c.firstName).join(', ') || users.filter((u) => String(u._id) !== String(viewer)).map((u) => u.name).join(', ');
  if (conv.kind === 'family') title = conv.title || 'Ma famille';
  if (conv.kind === 'tiloo') title = 'Tiloo';
  const seen = conv.readBy.find((r) => String(r.who) === String(viewer))?.at || new Date(0);
  const unread = await Message.countDocuments({ conversation: conv._id, createdAt: { $gt: seen }, senderChild: { $ne: viewer }, senderUser: { $ne: viewer }, status: 'sent' });
  return {
    id: conv._id,
    kind: conv.kind,
    title,
    groupType: conv.groupType,
    icon: conv.icon,
    color: conv.color,
    children: children.map(childMini),
    users: users.map(userMini),
    lastPreview: conv.lastPreview,
    lastMessageAt: conv.lastMessageAt,
    unread,
  };
}

function presentMessage(m, viewer) {
  const mine = String(m.senderChild?._id || m.senderChild || m.senderUser?._id || m.senderUser) === String(viewer);
  return {
    id: m._id,
    kind: m.kind,
    text: m.status === 'blocked' && !mine ? undefined : m.text,
    sticker: m.sticker,
    mediaUrl: m.status === 'pending' && !mine ? undefined : m.mediaUrl,
    duration: m.duration,
    drawing: m.drawing,
    ref: m.ref,
    status: m.status,
    mine,
    sender: m.fromTiloo ? { kind: 'tiloo', name: 'Tiloo' } : m.senderChild?.firstName ? childMini(m.senderChild) : userMini(m.senderUser),
    fromTiloo: m.fromTiloo || undefined,
    createdAt: m.createdAt,
  };
}

/* ---------------- Liste des conversations ---------------- */

router.get(
  '/conversations',
  wrap(async (req, res) => {
    if (req.child) {
      const friends = await ensureChildConversations(req.child);
      const convs = await Conversation.find({ children: req.child._id }).sort({ lastMessageAt: -1 });
      const visible = convs.filter((c) => c.kind !== 'direct' || c.children.every((id) => String(id) === String(req.child._id) || friends.includes(String(id))));
      const out = await Promise.all(visible.map((c) => present(c, req.child._id)));
      // Tiloo épinglé en haut, puis la famille, puis les autres par dernier message.
      const rank = (c) => (c.kind === 'tiloo' ? 0 : c.kind === 'family' ? 1 : 2);
      out.sort((a, b) => rank(a) - rank(b) || new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0));
      return res.json({ conversations: out, messaging: usageSvc.messagingOpen(req.child) });
    }
    const convs = await Conversation.find({ users: req.user._id }).sort({ lastMessageAt: -1 });
    res.json({ conversations: await Promise.all(convs.map((c) => present(c, req.user._id))) });
  })
);

// Contacts déjà validés, pour composer un groupe (Famille ou Amis).
router.get(
  '/contacts',
  requireChild,
  wrap(async (req, res) => {
    const friends = await Child.find({ _id: { $in: await friendIds(req.child._id) } }).select('firstName avatar color');
    const siblings = await Child.find({ family: req.child.family, _id: { $ne: req.child._id } }).select('firstName avatar color');
    const adults = await User.find({ family: req.child.family }).select('name relation color role');
    res.json({ friends: friends.map(childMini), family: [...adults.map(userMini), ...siblings.map(childMini)] });
  })
);

// Nouveau groupe : Famille ou Amis, nom, icône, membres parmi les contacts déjà validés.
router.post(
  '/groups',
  requireChild,
  wrap(async (req, res) => {
    const groupType = req.body.groupType === 'famille' ? 'famille' : 'amis';
    if (groupType === 'amis') await assertFeature(req, 'friendGroups');
    const friends = (await friendIds(req.child._id)).map(String);
    const siblings = (await Child.find({ family: req.child.family, _id: { $ne: req.child._id } }).select('_id')).map((k) => String(k._id));
    const adults = (await User.find({ family: req.child.family }).select('_id')).map((u) => String(u._id));
    const kids = (req.body.children || req.body.friends || []).map(String).filter((id) => friends.includes(id) || siblings.includes(id));
    const users = groupType === 'famille' ? (req.body.users || []).map(String).filter((id) => adults.includes(id)) : [];
    if (kids.length + users.length < 1) throw new HttpError(400, 'Choisis au moins un membre');
    const title = String(req.body.title || '').trim().slice(0, 40) || (groupType === 'famille' ? 'Ma famille' : 'Mon groupe');
    const a = analyzeText(title);
    if (a.blocked.length) throw new HttpError(400, 'Choisis un autre nom de groupe');
    const conv = await Conversation.create({
      kind: 'group', groupType, title, icon: req.body.icon || (groupType === 'famille' ? 'heart' : 'users'), color: req.body.color,
      children: [req.child._id, ...kids], users, createdBy: req.child._id,
    });
    await Message.create({ conversation: conv._id, kind: 'text', text: `${req.child.firstName} a créé le groupe « ${title} ».`, fromTiloo: true });
    conv.lastMessageAt = new Date();
    conv.lastPreview = 'Nouveau groupe';
    await conv.save();
    for (const k of conv.children) realtime.toChild(k, 'message', { conversation: conv._id });
    res.status(201).json(await present(conv, req.child._id));
  })
);

/* ---------------- Messages ---------------- */

router.get(
  '/conversations/:id/messages',
  wrap(async (req, res) => {
    const conv = await Conversation.findById(req.params.id);
    if (!conv || !(await canAccess(req, conv))) throw new HttpError(404, 'Conversation introuvable');
    const viewer = req.child?._id || req.user._id;
    const q = { conversation: conv._id };
    if (req.query.before) q.createdAt = { $lt: new Date(req.query.before) };
    let msgs = await Message.find(q).sort({ createdAt: -1 }).limit(60).populate('senderChild', 'firstName avatar color').populate('senderUser', 'name relation color role');
    msgs = msgs.reverse();
    const isReader = req.user && !conv.users.map(String).includes(String(req.user._id));
    if (req.child) msgs = msgs.filter((m) => !(m.status === 'blocked' && String(m.senderChild?._id) !== String(req.child._id)) && !(m.status === 'refused' && String(m.senderChild?._id) !== String(req.child._id)));
    const r = conv.readBy.find((x) => String(x.who) === String(viewer));
    if (!isReader) {
      if (r) r.at = new Date();
      else conv.readBy.push({ who: viewer, at: new Date() });
      await conv.save();
    }
    // Cartes des défis lancés dans la conversation : trophées, score, joueurs.
    const refs = msgs.filter((m) => m.kind === 'challenge' && m.ref).map((m) => m.ref);
    const challenges = refs.length ? await Challenge.find({ _id: { $in: refs } }) : [];
    const { participantsInfo } = require('./play');
    const cards = {};
    for (const ch of challenges) {
      const info = await participantsInfo(ch, req.child ? req.child._id : null);
      const me = ch.participants.find((p) => (req.child ? String(p.child) === String(req.child._id) : false));
      cards[String(ch._id)] = { ...info, me: me ? { status: me.status, score: me.score, total: me.total, note: me.note } : null, mine: req.child ? String(ch.from?.child) === String(req.child._id) : String(ch.from?.user) === String(req.user?._id) };
    }
    res.json({
      conversation: await present(conv, viewer),
      readOnly: !!isReader,
      challenges: cards,
      messages: msgs.map((m) => ({ ...presentMessage(m, viewer), ...(req.user ? { flags: m.flags, reported: m.reported?.at ? m.reported : undefined, rawText: m.text } : {}) })),
      messaging: req.child ? (['family', 'tiloo'].includes(conv.kind) ? { open: true } : usageSvc.messagingOpen(req.child)) : { open: true },
    });
  })
);

async function raiseForRecipients(conv, sender, msg, flag) {
  const recipients = await Child.find({ _id: { $in: conv.children, $ne: sender._id } });
  for (const r of recipients) {
    await alerts.raise({
      child: r, level: flag.level, type: flag.type, title: flag.title,
      reason: `${flag.reason} (message de ${sender.firstName})`, conversation: conv._id, message: msg._id, otherChild: sender._id,
    });
  }
}

router.post(
  '/conversations/:id/messages',
  uploader('photos', 40).single('file'),
  wrap(async (req, res) => {
    const conv = await Conversation.findById(req.params.id);
    if (!conv || !(await canAccess(req, conv, true))) throw new HttpError(404, 'Conversation introuvable');
    const body = typeof req.body.meta === 'string' ? JSON.parse(req.body.meta) : req.body;
    const kind = body.kind || (req.file ? 'photo' : 'text');
    const msg = new Message({ conversation: conv._id, kind, text: body.text, sticker: body.sticker, drawing: body.drawing, duration: body.duration, ref: body.ref });
    if (req.file) msg.mediaUrl = mediaUrl('photos', req.file.filename);
    let tiloo = null;

    if (req.child) {
      const c = req.child;
      msg.senderChild = c._id;
      const s = c.settings?.messaging || {};
      if (!['family', 'tiloo'].includes(conv.kind)) {
        const open = usageSvc.messagingOpen(c);
        if (!open.open) throw new HttpError(403, open.reason === 'off' ? 'La messagerie fait une pause.' : `Tiloo dort. La messagerie rouvre à ${String(open.start).replace(':00', ' h')}.`);
      }
      if (kind === 'text' && !s.keyboard) throw new HttpError(403, 'Utilise les stickers, le micro ou le dessin !');
      if (kind === 'voice' && s.voice === false) throw new HttpError(403, 'Les messages vocaux ne sont pas ouverts.');
      if (kind === 'photo' && s.photos === false) throw new HttpError(403, 'Les photos ne sont pas ouvertes.');
      if (kind === 'drawing' && s.drawings === false) throw new HttpError(403, 'Les dessins ne sont pas ouverts.');

      if (msg.text) {
        const a = analyzeText(msg.text);
        msg.flags = a.flags.map((f) => ({ type: f.type, level: f.level, match: f.match }));
        if (a.blocked.length) {
          msg.status = 'blocked';
          msg.flags.push(...a.blocked.map((b) => ({ type: b.type, level: 'block', match: b.match })));
          tiloo = `Oups ! Tiloo garde ce message : on ne partage pas de ${a.blocked[0].label}.`;
          if (a.blocked.some((b) => b.type === 'shocking')) {
            tiloo = 'Tiloo garde ce message, il n’est pas gentil pour Tiloo.';
          }
          await alerts.raise({
            child: c, level: a.blocked.some((b) => b.type === 'shocking') ? 'urgent' : 'watch', type: 'blocked_message',
            title: a.blocked.some((b) => b.type === 'shocking') ? 'Contenu choquant bloqué' : 'Information personnelle bloquée',
            reason: `${c.firstName} a essayé d’envoyer : ${a.blocked.map((b) => b.label).join(', ')}. Le message n’est pas parti.`,
            conversation: conv._id,
          });
        }
      }
      // Photos envoyées en message : mêmes règles que les vidéos publiées (validation du parent).
      // Dans la conversation avec la famille, la photo part tout de suite (les parents la voient de toute façon).
      if (kind === 'photo' && msg.status !== 'blocked' && !['family', 'tiloo'].includes(conv.kind)) {
        msg.status = 'pending';
        tiloo = 'Tiloo emmène ta photo, elle arrive bientôt !';
      }
    } else {
      msg.senderUser = req.user._id;
    }

    await msg.save();

    if (req.child && msg.status !== 'blocked') {
      const c = req.child;
      for (const f of msg.flags || []) {
        if (f.type === 'distress') {
          await alerts.raise({ child: c, level: 'urgent', type: 'distress', title: 'Signes de détresse', reason: `${c.firstName} a écrit un message qui laisse penser qu’il ou elle ne va pas bien.`, conversation: conv._id, message: msg._id });
        } else {
          const rule = { address_request: 'Demande d’adresse', personal_info: 'Demande d’informations personnelles', photo_request: 'Demande de photo', meeting: 'Proposition de rencontre', insult: 'Insulte' }[f.type];
          const reason = {
            address_request: 'Un contact a demandé où habite votre enfant',
            personal_info: 'Un contact a demandé une information personnelle',
            photo_request: 'Un contact a demandé une photo de votre enfant',
            meeting: 'Un contact propose de se voir en dehors de Tiloo',
            insult: 'Un message contient une insulte',
          }[f.type];
          if (rule) await raiseForRecipients(conv, c, msg, { level: f.level, type: f.type, title: rule, reason });
        }
      }
      // Moqueries répétées : 3 messages insultants du même enfant en 7 jours.
      if (msg.flags.some((f) => f.type === 'insult')) {
        const since = new Date(Date.now() - 7 * 86400000);
        const n = await Message.countDocuments({ conversation: conv._id, senderChild: c._id, 'flags.type': 'insult', createdAt: { $gte: since } });
        if (n === 3) await raiseForRecipients(conv, c, msg, { level: 'watch', type: 'mockery', title: 'Moqueries répétées', reason: 'Plusieurs messages moqueurs du même contact cette semaine' });
      }
      // Échange inhabituel la nuit.
      if (conv.kind !== 'family' && isNight()) {
        const recent = await Alert.exists({ conversation: conv._id, type: 'night', createdAt: { $gte: new Date(Date.now() - 8 * 3600000) } });
        if (!recent) {
          const kids = await Child.find({ _id: { $in: conv.children } });
          for (const k of kids) await alerts.raise({ child: k, level: 'watch', type: 'night', title: 'Échange inhabituel la nuit', reason: 'Des messages ont été échangés pendant la nuit.', conversation: conv._id });
        }
      }
      const usage = await usageSvc.today(c._id);
      usage.messages += 1;
      await usage.save();
    }

    if (req.child && conv.kind === 'tiloo' && msg.status === 'sent' && ['text', 'emoji', 'sticker'].includes(kind)) {
      setTimeout(() => tiloo.reply(req.child, conv, msg.text || '').catch(() => {}), 900);
    }

    if (msg.status === 'sent') {
      const preview = { text: msg.text, sticker: '🙂 Sticker', voice: '🎤 Message vocal', drawing: '🎨 Dessin', photo: '📷 Photo', emoji: msg.text, video: '🎬 Vidéo', challenge: '🏆 Défi' }[kind];
      conv.lastMessageAt = new Date();
      conv.lastPreview = (preview || '').slice(0, 80);
      await conv.save();
    }
    await msg.populate('senderChild', 'firstName avatar color');
    await msg.populate('senderUser', 'name relation color role');
    const viewer = req.child?._id || req.user._id;
    if (msg.status === 'sent') {
      for (const ch of conv.children) realtime.toChild(ch, 'message', { conversation: conv._id });
      for (const u of conv.users) realtime.toUser(u, 'message', { conversation: conv._id });
    }
    if (msg.status === 'pending') realtime.toFamily(req.familyId, 'inbox', { reason: 'photo' });
    res.status(201).json({ message: presentMessage(msg, viewer), tiloo });
  })
);

// Message vocal (fichier audio enregistré sur l'appareil).
router.post(
  '/conversations/:id/voice',
  uploader('voice', 10).single('file'),
  wrap(async (req, res) => {
    const conv = await Conversation.findById(req.params.id);
    if (!conv || !(await canAccess(req, conv, true))) throw new HttpError(404, 'Conversation introuvable');
    if (req.child && req.child.settings?.messaging?.voice === false) throw new HttpError(403, 'Les messages vocaux ne sont pas ouverts.');
    if (req.child && conv.kind !== 'family' && !usageSvc.messagingOpen(req.child).open) throw new HttpError(403, 'Tiloo dort. La messagerie rouvre demain.');
    if (!req.file) throw new HttpError(400, 'Message vocal manquant');
    const msg = await Message.create({
      conversation: conv._id, kind: 'voice', mediaUrl: mediaUrl('voice', req.file.filename), duration: Number(req.body.duration || 0),
      senderChild: req.child?._id, senderUser: req.user?._id,
    });
    conv.lastMessageAt = new Date();
    conv.lastPreview = '🎤 Message vocal';
    await conv.save();
    await msg.populate('senderChild', 'firstName avatar color');
    await msg.populate('senderUser', 'name relation color role');
    for (const ch of conv.children) realtime.toChild(ch, 'message', { conversation: conv._id });
    for (const u of conv.users) realtime.toUser(u, 'message', { conversation: conv._id });
    res.status(201).json({ message: presentMessage(msg, req.child?._id || req.user._id) });
  })
);

// « Quelque chose me gêne » : Tiloo répond, le parent est alerté tout de suite.
router.post(
  '/messages/:id/report',
  requireChild,
  wrap(async (req, res) => {
    const msg = await Message.findById(req.params.id).populate('senderChild', 'firstName');
    if (!msg) throw new HttpError(404, 'Message introuvable');
    const conv = await Conversation.findById(msg.conversation);
    if (!conv || !conv.children.map(String).includes(String(req.child._id))) throw new HttpError(404, 'Message introuvable');
    const reason = { mean: 'méchant', weird: 'bizarre', sad: 'triste' }[req.body.reason] || 'gênant';
    msg.reported = { by: req.child._id, reason: req.body.reason, at: new Date() };
    await msg.save();
    await alerts.raise({
      child: req.child, level: 'urgent', type: 'child_report', title: `${req.child.firstName} a signalé un message`,
      reason: `Votre enfant a trouvé ce message ${reason}${msg.senderChild ? ` (envoyé par ${msg.senderChild.firstName})` : ''}.`,
      conversation: conv._id, message: msg._id, otherChild: msg.senderChild?._id,
    });
    res.json({ ok: true, tiloo: 'Merci de m’avoir dit. Je m’en occupe.' });
  })
);

/* ---------------- Côté parent : lecture, recherche, photos ---------------- */

router.get(
  '/children/:childId',
  requireAdult,
  wrap(async (req, res) => {
    const child = await loadOwnChild(req, req.params.childId);
    await ensureChildConversations(child);
    let convs = await Conversation.find({ children: child._id }).sort({ lastMessageAt: -1 });
    if (req.query.contact) convs = convs.filter((c) => c.children.map(String).includes(String(req.query.contact)));
    const out = [];
    for (const c of convs) {
      const p = await present(c, child._id);
      p.flagged = await Message.countDocuments({ conversation: c._id, $or: [{ 'flags.0': { $exists: true } }, { 'reported.at': { $exists: true } }] });
      p.total = await Message.countDocuments({ conversation: c._id });
      out.push(p);
    }
    out.sort((a, b) => b.flagged - a.flagged);
    let results = [];
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const msgs = await Message.find({ conversation: { $in: convs.map((c) => c._id) }, text: rx }).sort({ createdAt: -1 }).limit(30).populate('senderChild', 'firstName avatar color').populate('senderUser', 'name relation color role');
      results = msgs.map((m) => ({ ...presentMessage(m, child._id), conversation: m.conversation, flags: m.flags }));
    }
    res.json({ conversations: out, results });
  })
);

router.post(
  '/messages/:id/photo',
  requireAdult,
  wrap(async (req, res) => {
    const msg = await Message.findById(req.params.id);
    if (!msg || msg.status !== 'pending') throw new HttpError(404, 'Photo introuvable');
    const sender = await Child.findById(msg.senderChild);
    if (!sender || String(sender.family) !== String(req.familyId)) throw new HttpError(403, 'Accès refusé');
    msg.status = req.body.accept ? 'sent' : 'refused';
    await msg.save();
    const conv = await Conversation.findById(msg.conversation);
    if (msg.status === 'sent') {
      conv.lastMessageAt = new Date();
      conv.lastPreview = '📷 Photo';
      await conv.save();
      for (const ch of conv.children) realtime.toChild(ch, 'message', { conversation: conv._id });
    }
    realtime.toFamily(req.familyId, 'inbox', { reason: 'photo' });
    res.json({ ok: true, status: msg.status });
  })
);

// Bloquer un contact depuis une conversation.
router.post(
  '/conversations/:id/block',
  requireAdult,
  wrap(async (req, res) => {
    const conv = await Conversation.findById(req.params.id);
    if (!conv) throw new HttpError(404, 'Conversation introuvable');
    const kids = await Child.find({ _id: { $in: conv.children } });
    const mine = kids.find((k) => String(k.family) === String(req.familyId));
    const other = kids.find((k) => String(k.family) !== String(req.familyId));
    if (!mine || !other) throw new HttpError(400, 'Rien à bloquer ici');
    await Friendship.updateMany({ $or: [{ a: mine._id, b: other._id }, { a: other._id, b: mine._id }] }, { $set: { status: 'blocked', blockedBy: req.familyId } });
    res.json({ ok: true, blocked: other.firstName });
  })
);

// Contacter l'autre parent : conversation privée entre adultes.
router.post(
  '/parents',
  requireAdult,
  wrap(async (req, res) => {
    const other = await Child.findById(req.body.otherChild);
    if (!other) throw new HttpError(404, 'Enfant introuvable');
    const otherParent = await User.findOne({ family: other.family, role: 'parent' });
    if (!otherParent) throw new HttpError(404, 'Parent introuvable');
    let conv = await Conversation.findOne({ kind: 'direct', children: { $size: 0 }, users: { $all: [req.user._id, otherParent._id], $size: 2 } });
    if (!conv) conv = await Conversation.create({ kind: 'direct', children: [], users: [req.user._id, otherParent._id], title: `${otherParent.name} (parent de ${other.firstName})` });
    res.json(await present(conv, req.user._id));
  })
);

module.exports = router;
module.exports.ensureChildConversations = ensureChildConversations;
