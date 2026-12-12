const router = require('express').Router();
const { Alert, Child, Message, Video, Mission, Friendship, RewardRequest, User, Conversation, Challenge, Reel, StarTx, Usage } = require('../models');
const { authenticate, requireAdult } = require('../middleware/auth');
const { HttpError, wrap, dayKey } = require('../utils');
const { dashboard } = require('./children');

router.use(authenticate, requireAdult);

const LEVEL_ORDER = { urgent: 0, watch: 1, info: 2 };

// Fiche « Comment en parler à mon enfant », jointe aux alertes sensibles.
const TALK_GUIDES = {
  address_request: {
    title: 'Parler des informations personnelles',
    tips: [
      'Commencez par féliciter votre enfant : il n’a rien fait de mal.',
      'Expliquez simplement : « Notre adresse, c’est un secret de famille, comme un code. »',
      'Demandez-lui ce qu’il ressentirait si quelqu’un insistait, et quoi faire : venir vous voir.',
      'Rappelez le bouton « Quelque chose me gêne » : Tiloo est là pour ça.',
    ],
  },
  meeting: {
    title: 'Quand quelqu’un propose de se voir',
    tips: [
      'Restez calme : votre enfant doit sentir qu’il peut tout vous dire.',
      'Posez des questions ouvertes : « Comment tu connais Noah ? Vous vous voyez à l’école ? »',
      'Règle simple : on ne retrouve jamais quelqu’un sans qu’un parent soit d’accord.',
      'Si le contact insiste, contactez son parent depuis l’alerte.',
    ],
  },
  insult: {
    title: 'Parler des moqueries',
    tips: [
      'Demandez comment il ou elle s’est senti·e en lisant le message.',
      'Rappelez que ce n’est jamais de sa faute.',
      'Cherchez ensemble une réponse calme, ou décidez de ne pas répondre.',
      'Si cela se répète, contactez l’autre parent ou l’école.',
    ],
  },
  distress: {
    title: 'Quand votre enfant semble triste',
    tips: [
      'Trouvez un moment calme, sans écran, pour en parler.',
      'Écoutez sans minimiser : « Je comprends que ce soit dur. »',
      'Demandez s’il y a quelque chose ou quelqu’un qui l’inquiète.',
      'En cas de doute, parlez-en à votre médecin ou appelez le 119 (Allô Enfance en Danger).',
    ],
  },
  child_report: {
    title: 'Votre enfant a signalé quelque chose',
    tips: [
      'Bravo à lui ou à elle : signaler, c’est courageux.',
      'Regardez le message ensemble si votre enfant le souhaite.',
      'Demandez ce qui l’a gêné et ce qui l’aiderait.',
      'Décidez ensemble : on bloque, on en parle à l’autre parent, ou c’est réglé.',
    ],
  },
};
TALK_GUIDES.personal_info = TALK_GUIDES.address_request;
TALK_GUIDES.photo_request = TALK_GUIDES.address_request;
TALK_GUIDES.mockery = TALK_GUIDES.insult;
TALK_GUIDES.shocking = TALK_GUIDES.child_report;
TALK_GUIDES.blocked_message = TALK_GUIDES.address_request;

router.get(
  '/alerts',
  wrap(async (req, res) => {
    const q = { family: req.familyId };
    if (req.query.level) q.level = req.query.level;
    if (req.query.child) q.child = req.query.child;
    if (req.query.status) q.status = req.query.status;
    const list = await Alert.find(q).sort({ createdAt: -1 }).limit(100).populate('child', 'firstName color').populate('otherChild', 'firstName');
    list.sort((a, b) => (a.status === b.status ? LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || b.createdAt - a.createdAt : a.status === 'open' ? -1 : 1));
    res.json(list);
  })
);

router.get(
  '/alerts/:id',
  wrap(async (req, res) => {
    const a = await Alert.findOne({ _id: req.params.id, family: req.familyId }).populate('child', 'firstName color avatar').populate('otherChild', 'firstName avatar color family').populate('video');
    if (!a) throw new HttpError(404, 'Alerte introuvable');
    if (!a.readAt) {
      a.readAt = new Date();
      await a.save();
    }
    let excerpt = [];
    if (a.message) {
      const target = await Message.findById(a.message);
      if (target) {
        const before = await Message.find({ conversation: target.conversation, createdAt: { $lte: target.createdAt } }).sort({ createdAt: -1 }).limit(4).populate('senderChild', 'firstName color');
        const after = await Message.find({ conversation: target.conversation, createdAt: { $gt: target.createdAt } }).sort({ createdAt: 1 }).limit(2).populate('senderChild', 'firstName color');
        excerpt = [...before.reverse(), ...after].map((m) => ({
          id: m._id, text: m.text, kind: m.kind, sticker: m.sticker, sender: m.senderChild?.firstName || 'Famille', color: m.senderChild?.color,
          mine: String(m.senderChild?._id) === String(a.child._id), highlighted: String(m._id) === String(a.message), createdAt: m.createdAt,
        }));
      }
    } else if (a.conversation) {
      const msgs = await Message.find({ conversation: a.conversation }).sort({ createdAt: -1 }).limit(5).populate('senderChild', 'firstName color');
      excerpt = msgs.reverse().map((m) => ({ id: m._id, text: m.status === 'blocked' ? `🚫 ${m.text}` : m.text, kind: m.kind, sticker: m.sticker, sender: m.senderChild?.firstName || 'Famille', color: m.senderChild?.color, mine: String(m.senderChild?._id) === String(a.child._id), highlighted: m.status === 'blocked' }));
    }
    let friendSince = null;
    let otherParent = null;
    if (a.otherChild) {
      const f = await Friendship.findOne({ $or: [{ a: a.child._id, b: a.otherChild._id }, { a: a.otherChild._id, b: a.child._id }] });
      friendSince = f?.acceptedAt || f?.createdAt;
      otherParent = (await User.findOne({ family: a.otherChild.family, role: 'parent' }).select('name'))?.name;
    }
    const answered = a.message ? await Message.exists({ conversation: (await Message.findById(a.message))?.conversation, senderChild: a.child._id, createdAt: { $gt: a.createdAt } }) : null;
    res.json({ alert: a, excerpt, friendSince, otherParent, childAnswered: !!answered, guide: TALK_GUIDES[a.type] || null });
  })
);

// C'est réglé, bloquer, contacter l'autre parent, signaler à Tiloo.
router.post(
  '/alerts/:id/action',
  wrap(async (req, res) => {
    const a = await Alert.findOne({ _id: req.params.id, family: req.familyId });
    if (!a) throw new HttpError(404, 'Alerte introuvable');
    const type = req.body.type;
    const result = { ok: true };
    if (type === 'block' && a.otherChild) {
      await Friendship.updateMany({ $or: [{ a: a.child, b: a.otherChild }, { a: a.otherChild, b: a.child }] }, { $set: { status: 'blocked', blockedBy: req.familyId } });
      result.message = 'Contact bloqué. Votre enfant ne pourra plus lui écrire.';
    } else if (type === 'contact_parent' && a.otherChild) {
      const other = await Child.findById(a.otherChild);
      const otherParent = await User.findOne({ family: other.family, role: 'parent' });
      if (otherParent) {
        let conv = await Conversation.findOne({ kind: 'direct', children: { $size: 0 }, users: { $all: [req.user._id, otherParent._id], $size: 2 } });
        if (!conv) conv = await Conversation.create({ kind: 'direct', children: [], users: [req.user._id, otherParent._id], title: `${otherParent.name} · parent de ${other.firstName}` });
        result.conversation = conv._id;
      }
    } else if (type === 'report') {
      result.message = 'Signalé à l’équipe Tiloo. Vérification sous 24 h.';
    }
    if (type === 'resolved' || type === 'block') a.status = 'resolved';
    a.actions.push({ type, by: req.user._id, at: new Date(), note: req.body.note });
    await a.save();
    res.json(result);
  })
);

/* ---------------- Boîte « À traiter » ---------------- */

async function inbox(familyId) {
  const children = await Child.find({ family: familyId }).select('firstName color avatar settings');
  const ids = children.map((c) => c._id);
  const byId = Object.fromEntries(children.map((c) => [String(c._id), c]));
  const items = [];

  const videos = await Video.find({ family: familyId, status: { $in: ['pending', 'blocked'] } }).sort({ createdAt: 1 });
  for (const v of videos) {
    items.push({ type: 'video', id: v._id, child: byId[String(v.child)], title: `Vidéo de ${byId[String(v.child)]?.firstName}`, subtitle: `« ${v.title} » · ${Math.round(v.duration || 0)} s`, blocked: v.status === 'blocked', analysis: v.analysis?.summary, createdAt: v.createdAt });
  }
  const friendships = await Friendship.find({ status: 'pending', $or: [{ aFamily: familyId, aApproval: 'pending' }, { bFamily: familyId, bApproval: 'pending' }] }).populate('a', 'firstName avatar color family').populate('b', 'firstName avatar color family');
  for (const f of friendships) {
    const mineIsA = String(f.aFamily) === String(familyId);
    const mine = mineIsA ? f.a : f.b;
    const other = mineIsA ? f.b : f.a;
    const parent = await User.findOne({ family: other.family, role: 'parent' }).select('name');
    items.push({ type: 'friend', id: f._id, child: byId[String(mine._id)], other: { firstName: other.firstName, avatar: other.avatar, color: other.color }, title: `${other.firstName} veut ajouter ${mine.firstName} en ami`, subtitle: `Parent : ${parent?.name || '—'}`, createdAt: f.createdAt });
  }
  const missions = await Mission.find({ family: familyId, status: 'submitted' }).sort({ submittedAt: 1 });
  for (const m of missions) {
    const name = byId[String(m.child)]?.firstName;
    const what = { photo: `Photo envoyée par ${name}`, audio: `Audio envoyé par ${name}`, video: `Vidéo envoyée par ${name}`, quiz: `Quiz de Tiloo réussi : ${m.quizScore}/${m.quizTotal}` }[m.proof] || `${name} dit « C’est fait »`;
    items.push({ type: 'mission', id: m._id, child: byId[String(m.child)], title: m.title, subtitle: what, proof: m.proof, photoUrl: m.proof === 'photo' ? m.photoUrl : undefined, stars: m.stars, template: m.template, createdAt: m.submittedAt });
  }
  const photos = await Message.find({ status: 'pending', senderChild: { $in: ids } }).sort({ createdAt: 1 });
  for (const p of photos) {
    items.push({ type: 'photo', id: p._id, child: byId[String(p.senderChild)], title: `Photo de ${byId[String(p.senderChild)]?.firstName}`, subtitle: 'À envoyer dans une conversation', photoUrl: p.mediaUrl, createdAt: p.createdAt });
  }
  // Vidéos d'amis : arrivent dans la file avant que l'enfant les voie (sauf validation automatique).
  const watching = children.filter((c) => c.settings?.friendVideos !== false).map((c) => c._id);
  const friendVideos = await Video.find({ source: 'child', status: 'published', viewers: { $elemMatch: { child: { $in: watching }, status: 'pending' } } }).populate('child', 'firstName');
  for (const v of friendVideos) {
    for (const viewer of v.viewers.filter((x) => x.status === 'pending' && watching.map(String).includes(String(x.child)))) {
      const kid = byId[String(viewer.child)];
      items.push({ type: 'friendVideo', id: v._id, childId: viewer.child, child: kid, title: `Vidéo de ${v.child?.firstName}`, subtitle: `Pour ${kid?.firstName} · ${Math.round(v.duration || 0)} s`, createdAt: v.publishedAt || v.createdAt });
    }
  }
  // Preuves de défi à valider.
  const proofs = await Challenge.find({ participants: { $elemMatch: { child: { $in: ids }, status: 'submitted' } } });
  for (const ch of proofs) {
    for (const p of ch.participants.filter((x) => x.status === 'submitted' && ids.map(String).includes(String(x.child)))) {
      const kid = byId[String(p.child)];
      const what = { photo: 'une photo', audio: 'un audio', video: 'une vidéo' }[p.proofKind || ch.proof] || 'sa preuve';
      const surprise = ch.surprise || (ch.reward?.kind === 'real' ? ch.reward.label : null);
      items.push({ type: 'proof', id: ch._id, childId: p.child, child: kid, title: 'Preuve de défi', subtitle: `${ch.title} · ${what.replace(/^une? /, '')}${surprise ? ` · ${surprise}` : ''}`, photoUrl: p.proofKind === 'photo' || ch.proof === 'photo' ? p.proofUrl : undefined, createdAt: p.submittedAt });
    }
  }
  // Récompenses réelles à remettre (boutique de Tiloo ou défi réussi).
  const rewards = await RewardRequest.find({ family: familyId, status: 'pending' });
  for (const r of rewards) {
    const name = byId[String(r.child)]?.firstName;
    const at = new Intl.DateTimeFormat('fr-FR', { timeZone: process.env.TZ || 'Europe/Paris', hour: 'numeric', minute: '2-digit' }).format(r.createdAt).replace(':', ' h ');
    items.push({
      type: 'reward', id: r._id, child: byId[String(r.child)],
      title: r.source === 'challenge' ? `Surprise à remettre à ${name} : ${r.title.charAt(0).toLowerCase()}${r.title.slice(1)}` : `${name} a acheté : ${r.title.charAt(0).toLowerCase()}${r.title.slice(1)}`,
      subtitle: r.source === 'challenge' ? 'Défi réussi' : `À lui remettre · acheté à ${at}`,
      createdAt: r.createdAt,
    });
  }
  const alerts = await Alert.find({ family: familyId, status: 'open', level: { $in: ['urgent', 'watch'] } }).sort({ createdAt: -1 }).populate('otherChild', 'firstName');
  for (const a of alerts) {
    items.push({ type: 'alert', id: a._id, level: a.level, child: byId[String(a.child)], title: a.title, subtitle: a.reason, createdAt: a.createdAt });
  }
  items.sort((x, y) => (x.type === 'alert' && x.level === 'urgent' ? -1 : y.type === 'alert' && y.level === 'urgent' ? 1 : new Date(y.createdAt) - new Date(x.createdAt)));
  return items;
}

router.get(
  '/inbox',
  wrap(async (req, res) => {
    let items = await inbox(req.familyId);
    if (req.query.type) items = items.filter((i) => i.type === req.query.type);
    if (req.query.child) items = items.filter((i) => String(i.child?._id) === String(req.query.child));
    res.json(items);
  })
);

router.get(
  '/home',
  wrap(async (req, res) => {
    const children = await Child.find({ family: req.familyId }).sort({ createdAt: 1 });
    const items = await inbox(req.familyId);
    const urgent = items.filter((i) => i.type === 'alert' && i.level === 'urgent');
    const todo = items.filter((i) => !(i.type === 'alert' && i.level === 'urgent'));
    const cards = [];
    const selection = [];
    const since = new Date(`${dayKey()}T00:00:00`);
    const { seenRecently } = require('./reels');
    for (const c of children) {
      const d = await dashboard(c);
      const usage = await Usage.findOne({ child: c._id, date: dayKey() });
      const earned = await StarTx.aggregate([{ $match: { child: c._id, amount: { $gt: 0 }, createdAt: { $gte: since } } }, { $group: { _id: null, sum: { $sum: '$amount' } } }]);
      cards.push({
        child: c, today: d.today, state: d.state, streak: c.streak, stars: c.stars, pause: c.pause,
        starsToday: earned[0]?.sum || 0, goodRate: usage?.answers ? Math.round((usage.correct / usage.answers) * 100) : null,
      });
      // Sélection de Tiloo : reels à trier et stock restant dans le fil.
      const toSort = await Reel.countDocuments({ child: c._id, status: 'pending' });
      const seen = await seenRecently(c._id);
      const kept = await Reel.find({ child: c._id, status: 'kept' }).select('_id');
      selection.push({ child: { _id: c._id, firstName: c.firstName, color: c.color }, toSort, inFeed: kept.filter((r) => !seen.has(String(r._id))).length });
    }
    const unreadAlerts = await Alert.countDocuments({ family: req.familyId, readAt: null });
    res.json({ user: { name: req.user.name, role: req.user.role }, children, urgent, todo, todoCount: todo.length, cards, unreadAlerts, selection });
  })
);

module.exports = router;
