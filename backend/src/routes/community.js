const router = require('express').Router();
const { Circle, Post, Child, User } = require('../models');
const { authenticate, requireAdult } = require('../middleware/auth');
const { requireFeature } = require('../services/access');
const { HttpError, wrap } = require('../utils');
const { analyzeText } = require('../services/moderation');

router.use(authenticate, requireAdult, requireFeature('community'));

const authorName = (u, pseudonym) => pseudonym || u?.pseudonym || (u?.name ? `${u.name.split(' ')[0]}` : 'Parent');

router.get(
  '/circles',
  wrap(async (req, res) => {
    const circles = await Circle.find().sort({ kind: 1, name: 1 });
    const kids = await Child.find({ family: req.familyId }).select('birthYear');
    const ages = kids.map((k) => new Date().getFullYear() - (k.birthYear || 2018));
    const out = [];
    for (const c of circles) {
      const posts = await Post.countDocuments({ circle: c._id, hidden: false });
      out.push({
        id: c._id, key: c.key, name: c.name, kind: c.kind, description: c.description, icon: c.icon, color: c.color,
        members: c.members.length, posts, joined: c.members.map(String).includes(String(req.user._id)),
        suggested: c.kind === 'age' ? ages.some((a) => a >= c.ageMin && a <= c.ageMax) : ['ecrans', 'devoirs', 'sommeil'].includes(c.key),
        nextExpertSession: c.nextExpertSession,
      });
    }
    res.json({ circles: out, charterAccepted: !!req.user.communityCharterAt });
  })
);

router.post(
  '/charter',
  wrap(async (req, res) => {
    req.user.communityCharterAt = new Date();
    if (req.body.pseudonym !== undefined) req.user.pseudonym = req.body.pseudonym;
    await req.user.save();
    res.json({ ok: true });
  })
);

router.post(
  '/circles/:id/join',
  wrap(async (req, res) => {
    const c = await Circle.findById(req.params.id);
    if (!c) throw new HttpError(404, 'Cercle introuvable');
    const joined = c.members.map(String).includes(String(req.user._id));
    c.members = joined ? c.members.filter((m) => String(m) !== String(req.user._id)) : [...c.members, req.user._id];
    await c.save();
    res.json({ joined: !joined });
  })
);

router.get(
  '/circles/:id/posts',
  wrap(async (req, res) => {
    const c = await Circle.findById(req.params.id);
    if (!c) throw new HttpError(404, 'Cercle introuvable');
    const posts = await Post.find({ circle: c._id, hidden: false }).sort({ createdAt: -1 }).limit(50).populate('author', 'name pseudonym');
    res.json({
      circle: { id: c._id, name: c.name, description: c.description, icon: c.icon, color: c.color, joined: c.members.map(String).includes(String(req.user._id)), nextExpertSession: c.nextExpertSession },
      posts: posts.map((p) => ({
        id: p._id, kind: p.kind, title: p.title, text: p.text, author: authorName(p.author, p.pseudonym), createdAt: p.createdAt,
        answers: p.answers.length, expertAnswer: p.answers.some((a) => a.expert?.name),
        poll: p.poll.map((o) => ({ id: o._id, label: o.label, votes: o.votes.length, mine: o.votes.map(String).includes(String(req.user._id)) })),
      })),
    });
  })
);

// Rappel : pas de photo ni de nom d'enfant. Les coordonnées sont refusées.
function checkPostText(text) {
  const a = analyzeText(text);
  const bad = a.blocked.filter((b) => ['phone', 'email', 'address', 'link'].includes(b.type));
  if (bad.length) throw new HttpError(400, `Pour protéger tout le monde, pas de ${bad[0].label} dans les cercles.`);
}

router.post(
  '/circles/:id/posts',
  wrap(async (req, res) => {
    const c = await Circle.findById(req.params.id);
    if (!c) throw new HttpError(404, 'Cercle introuvable');
    if (!req.user.communityCharterAt) throw new HttpError(403, 'Acceptez la charte des cercles pour publier');
    const { kind = 'question', title, text, poll = [], pseudonym } = req.body || {};
    if (!title) throw new HttpError(400, 'Écrivez votre question');
    checkPostText(`${title} ${text || ''} ${poll.join(' ')}`);
    const p = await Post.create({
      circle: c._id, author: req.user._id, pseudonym: pseudonym || req.user.pseudonym, kind, title, text,
      poll: kind === 'poll' ? poll.filter(Boolean).slice(0, 5).map((label) => ({ label, votes: [] })) : [],
    });
    if (!c.members.map(String).includes(String(req.user._id))) {
      c.members.push(req.user._id);
      await c.save();
    }
    res.status(201).json({ id: p._id });
  })
);

router.get(
  '/posts/:id',
  wrap(async (req, res) => {
    const p = await Post.findById(req.params.id).populate('author', 'name pseudonym').populate('answers.author', 'name pseudonym').populate('circle', 'name color icon');
    if (!p || p.hidden) throw new HttpError(404, 'Publication introuvable');
    const answers = [...p.answers].sort((a, b) => Number(!!b.expert?.name) - Number(!!a.expert?.name) || a.createdAt - b.createdAt);
    res.json({
      id: p._id, kind: p.kind, title: p.title, text: p.text, author: authorName(p.author, p.pseudonym), createdAt: p.createdAt, circle: p.circle,
      poll: p.poll.map((o) => ({ id: o._id, label: o.label, votes: o.votes.length, mine: o.votes.map(String).includes(String(req.user._id)) })),
      answers: answers.map((a) => ({ id: a._id, text: a.text, author: a.expert?.name || authorName(a.author, a.pseudonym), expert: a.expert?.name ? a.expert : null, createdAt: a.createdAt })),
    });
  })
);

router.post(
  '/posts/:id/answers',
  wrap(async (req, res) => {
    const p = await Post.findById(req.params.id);
    if (!p) throw new HttpError(404, 'Publication introuvable');
    if (!req.body.text) throw new HttpError(400, 'Écrivez votre réponse');
    checkPostText(req.body.text);
    p.answers.push({ author: req.user._id, pseudonym: req.body.pseudonym || req.user.pseudonym, text: req.body.text, expert: req.user.expert?.name ? req.user.expert : undefined });
    await p.save();
    res.status(201).json({ ok: true });
  })
);

router.post(
  '/posts/:id/vote',
  wrap(async (req, res) => {
    const p = await Post.findById(req.params.id);
    if (!p || p.kind !== 'poll') throw new HttpError(404, 'Sondage introuvable');
    for (const o of p.poll) o.votes = o.votes.filter((v) => String(v) !== String(req.user._id));
    const opt = p.poll.id(req.body.option);
    if (opt) opt.votes.push(req.user._id);
    await p.save();
    res.json({ ok: true });
  })
);

router.post(
  '/posts/:id/report',
  wrap(async (req, res) => {
    const p = await Post.findById(req.params.id);
    if (!p) throw new HttpError(404, 'Publication introuvable');
    p.reports.push({ by: req.user._id, reason: req.body.reason, at: new Date() });
    if (p.reports.length >= 3) p.hidden = true;
    await p.save();
    res.json({ ok: true, message: 'Merci. L’équipe de modération va regarder.' });
  })
);

module.exports = router;
