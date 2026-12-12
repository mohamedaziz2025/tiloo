const router = require('express').Router();
const { Mission, Child, Usage, Family } = require('../models');
const { authenticate, requireAdult, requireChild, loadOwnChild } = require('../middleware/auth');
const { HttpError, wrap, localParts, dayKey } = require('../utils');
const { MISSION_TEMPLATES } = require('../services/catalog');
const { SUBJECTS, lessonQuiz } = require('../services/questions');
const { uploader, mediaUrl, removeMedia } = require('../services/upload');
const { goalOf, goalPhrase } = require('../services/goal');
const stars = require('../services/stars');
const alerts = require('../services/alerts');
const realtime = require('../services/realtime');
const { assertFeature, assertLimit } = require('../services/access');
const fs = require('fs');

router.use(authenticate);

router.get('/templates', (_req, res) => res.json({ templates: MISSION_TEMPLATES, subjects: SUBJECTS }));

const PROOF_TEXT = { photo: 'une photo', audio: 'un audio', video: 'une vidéo', quiz: 'le quiz de Tiloo', none: '« C’est fait »' };

function dueText(m) {
  if (m.dueText) return m.dueText;
  if (!m.dueAt) return null;
  const d = new Date(m.dueAt);
  const tz = process.env.TZ || 'Europe/Paris';
  const hour = new Intl.DateTimeFormat('fr-FR', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(d).replace(':00', ' h').replace(':', ' h ');
  if (dayKey(d) === dayKey()) return `avant ${hour}`;
  if (dayKey(d) === dayKey(new Date(Date.now() + 86400000))) return `demain, ${hour}`;
  const day = new Intl.DateTimeFormat('fr-FR', { timeZone: tz, weekday: 'long' }).format(d);
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, avant ${hour}`;
}

// Ce que l'enfant entend, de la part de Tiloo (jamais « tes parents »).
function tilooAnnouncement(m) {
  const what = m.title.charAt(0).toLowerCase() + m.title.slice(1);
  const due = dueText(m);
  return `Nouvelle mission : ${what}${due ? `, ${due.toLowerCase()}` : ''}. ${m.stars} étoiles à gagner !`;
}

function childView(m, { full = false } = {}) {
  const o = {
    id: m._id, kind: m.kind, title: m.title, template: m.template, subject: m.subject, stars: m.stars, status: m.status,
    dueAt: m.dueAt, due: dueText(m), proofRequired: m.proofRequired, proofText: PROOF_TEXT[m.proofRequired],
    steps: m.steps.map((s) => s.text), stepsDone: m.stepsDone || [], announcement: tilooAnnouncement(m), announced: !!m.announcedAt,
    encouragement: m.encouragement, confirmedAt: m.confirmedAt, recurrence: m.recurrence,
  };
  if (full) {
    o.lesson = m.lesson;
    o.examplePhotoUrl = m.examplePhotoUrl;
    o.quiz = m.quiz;
    o.quizScore = m.quizScore;
    o.quizTotal = m.quizTotal;
  }
  return o;
}

/* ---------------- Côté enfant : À faire, Tiloo vérifie, Réussies ---------------- */

router.get(
  '/mine',
  requireChild,
  wrap(async (req, res) => {
    const c = req.child;
    const list = await Mission.find({ child: c._id }).sort({ dueAt: 1, createdAt: 1 }).limit(60);
    const goal = await goalOf(c);
    res.json({
      todo: list.filter((m) => m.status === 'todo').map((m) => childView(m)),
      checking: list.filter((m) => m.status === 'submitted').map((m) => childView(m)),
      done: list.filter((m) => m.status === 'done').sort((a, b) => b.confirmedAt - a.confirmedAt).slice(0, 10).map((m) => childView(m)),
      goal,
      stars: c.stars,
    });
  })
);

router.get(
  '/:id/detail',
  requireChild,
  wrap(async (req, res) => {
    const m = await Mission.findOne({ _id: req.params.id, child: req.child._id });
    if (!m) throw new HttpError(404, 'Mission introuvable');
    const goal = await goalOf(req.child);
    const after = goal ? { ...goal, left: Math.max(0, goal.cost - req.child.stars - m.stars) } : null;
    res.json({ ...childView(m, { full: true }), goal, goalAfter: after, goalPhrase: goalPhrase(after) });
  })
);

router.post(
  '/:id/seen',
  requireChild,
  wrap(async (req, res) => {
    await Mission.updateOne({ _id: req.params.id, child: req.child._id }, { $set: { announcedAt: new Date() } });
    res.json({ ok: true });
  })
);

// Cocher une étape (lisible à voix haute côté app).
router.post(
  '/:id/steps',
  requireChild,
  wrap(async (req, res) => {
    const m = await Mission.findOne({ _id: req.params.id, child: req.child._id });
    if (!m) throw new HttpError(404, 'Mission introuvable');
    const i = Number(req.body.index);
    const set = new Set(m.stepsDone || []);
    if (req.body.done === false) set.delete(i);
    else set.add(i);
    m.stepsDone = [...set].filter((x) => x >= 0 && x < m.steps.length).sort();
    await m.save();
    res.json({ stepsDone: m.stepsDone });
  })
);

// Quiz de Tiloo d'une mission leçon : 60 % de bonnes réponses pour l'envoyer à vérifier.
router.post(
  '/:id/quiz',
  requireChild,
  wrap(async (req, res) => {
    const m = await Mission.findOne({ _id: req.params.id, child: req.child._id });
    if (!m || !m.quiz?.length) throw new HttpError(404, 'Quiz introuvable');
    const answers = req.body.answers || [];
    const score = m.quiz.reduce((a, q, i) => a + (Number(answers[i]) === q.answer ? 1 : 0), 0);
    const total = m.quiz.length;
    const passed = score >= Math.ceil(total * 0.6);
    m.quizScore = score;
    m.quizTotal = total;
    if (passed && m.status !== 'done') {
      m.status = 'submitted';
      m.proof = 'quiz';
      m.submittedAt = new Date();
      m.stepsDone = m.steps.map((_, i) => i);
      realtime.toFamily(m.family, 'inbox', { reason: 'mission' });
    }
    await m.save();
    res.json({ score, total, passed, message: passed ? `${score}/${total} ! Bravo, Tiloo vérifie et les étoiles arrivent bientôt.` : `${score}/${total}. Presque ! Relis ta leçon et réessaie.` });
  })
);

// Preuve : photo, audio ou vidéo (vue du seul parent), ou un simple « C'est fait ».
router.post(
  '/:id/submit',
  requireChild,
  uploader('missions', 120).single('file'),
  wrap(async (req, res) => {
    const m = await Mission.findOne({ _id: req.params.id, child: req.child._id });
    if (!m) throw new HttpError(404, 'Mission introuvable');
    if (m.status === 'done') return res.json({ ok: true, status: 'done' });
    const f = req.file;
    if (['photo', 'audio', 'video'].includes(m.proofRequired) && !f && !req.body.done) throw new HttpError(400, `Envoie ${PROOF_TEXT[m.proofRequired]} pour terminer la mission`);
    m.status = 'submitted';
    m.submittedAt = new Date();
    m.proof = f ? (f.mimetype?.includes('video') ? 'video' : f.mimetype?.includes('audio') ? 'audio' : 'photo') : 'done';
    if (f) {
      removeMedia(m.photoUrl);
      m.photoUrl = mediaUrl('missions', f.filename);
    }
    m.stepsDone = m.steps.map((_, i) => i);
    await m.save();
    realtime.toFamily(m.family, 'inbox', { reason: 'mission' });
    res.json({ ok: true, status: m.status, message: 'Bravo ! Tiloo vérifie et les étoiles arrivent bientôt.' });
  })
);

/* ---------------- Côté parent ---------------- */

router.get(
  '/',
  requireAdult,
  wrap(async (req, res) => {
    const q = { family: req.familyId };
    if (req.query.child) q.child = req.query.child;
    if (req.query.status) q.status = req.query.status;
    const list = await Mission.find(q).sort({ createdAt: -1 }).limit(100).populate('child', 'firstName color avatar');
    res.json(list.map((m) => ({ ...m.toJSON(), due: dueText(m), announcement: tilooAnnouncement(m) })));
  })
);

router.get(
  '/:id',
  requireAdult,
  wrap(async (req, res) => {
    const m = await Mission.findOne({ _id: req.params.id, family: req.familyId }).populate('child', 'firstName color avatar');
    if (!m) throw new HttpError(404, 'Mission introuvable');
    res.json({ ...m.toJSON(), due: dueText(m), announcement: tilooAnnouncement(m), proofText: PROOF_TEXT[m.proofRequired] });
  })
);

router.post('/preview', requireAdult, (req, res) => res.json({ text: tilooAnnouncement({ title: req.body.title || 'Ta mission', dueAt: req.body.dueAt, dueText: req.body.dueText, stars: req.body.stars || 20 }) }));

// Quiz de Tiloo créé à partir de la leçon (matière, titre, classe) ; le parent peut le relire et le modifier.
router.post(
  '/quiz-preview',
  requireAdult,
  wrap(async (req, res) => {
    await assertFeature(req, 'lessonMissions');
    let grade = req.body.grade;
    if (!grade && req.body.child) grade = (await loadOwnChild(req, req.body.child)).grade;
    res.json({ questions: lessonQuiz({ subject: req.body.subject, title: req.body.title || '', grade, n: Number(req.body.n) || 5 }) });
  })
);

const clampStars = (n) => Math.min(Math.max(Number(n) || 20, 5), 200);

// Création en trois types : Maison, Leçon, Sur mesure. Photos du cahier, PDF et photo d'exemple en pièces jointes.
router.post(
  '/',
  requireAdult,
  uploader('lessons', 30).fields([{ name: 'photos', maxCount: 6 }, { name: 'pdf', maxCount: 1 }, { name: 'example', maxCount: 1 }]),
  wrap(async (req, res) => {
    const b = typeof req.body.meta === 'string' ? JSON.parse(req.body.meta) : req.body || {};
    const { children, child, kind = 'maison', template = 'autre', title, dueAt, dueText: due, recurrence = 'none', days = [], subject, lesson = {}, quiz = [], steps } = b;
    const ids = children?.length ? children : [child];
    // Formule de la famille : types de missions et nombre de missions en cours par enfant.
    try {
      if (kind === 'lecon') await assertFeature(req, 'lessonMissions');
      if (kind === 'custom') await assertFeature(req, 'customMissions');
      for (const id of ids) await assertLimit(req, 'activeMissions', await Mission.countDocuments({ child: id, family: req.familyId, status: { $in: ['todo', 'submitted'] } }));
    } catch (e) {
      for (const f of Object.values(req.files || {}).flat()) fs.unlink(f.path, () => {});
      throw e;
    }
    const tpl = MISSION_TEMPLATES.find((t) => t.key === template);
    const photos = (req.files?.photos || []).map((f) => mediaUrl('lessons', f.filename));
    const pdf = req.files?.pdf?.[0];
    const example = req.files?.example?.[0];
    const finalTitle = String(title || (kind === 'lecon' ? `Réviser : ${lesson.title || 'ta leçon'}` : tpl?.title) || 'Une mission spéciale').slice(0, 80);
    const finalSteps = (steps || (kind === 'maison' ? tpl?.steps : []) || []).filter(Boolean).slice(0, 10).map((text) => ({ text: String(text).slice(0, 120) }));
    const proofRequired = ['none', 'photo', 'audio', 'video', 'quiz'].includes(b.proof) ? b.proof : kind === 'lecon' ? 'quiz' : tpl?.proof || 'photo';
    const created = [];
    for (const id of ids) {
      const c = await loadOwnChild(req, id);
      const m = await Mission.create({
        family: req.familyId, child: c._id, kind, template: kind === 'maison' ? template : kind === 'lecon' ? 'lecon' : 'custom', title: finalTitle,
        steps: finalSteps, subject, proofRequired,
        lesson: kind === 'lecon' ? { title: lesson.title, grade: lesson.grade || c.grade, link: lesson.link, photos, pdfUrl: pdf ? mediaUrl('lessons', pdf.filename) : undefined } : undefined,
        quiz: kind === 'lecon' ? (quiz.length ? quiz : lessonQuiz({ subject, title: lesson.title, grade: c.grade, n: 5 })).map((q) => ({ q: q.q, options: q.options, answer: q.answer, explain: q.explain })) : [],
        examplePhotoUrl: example ? mediaUrl('lessons', example.filename) : undefined,
        dueAt: dueAt ? new Date(dueAt) : undefined, dueText: due, stars: clampStars(b.stars ?? tpl?.stars), recurrence, days, createdBy: req.user._id,
      });
      realtime.toChild(c._id, 'mission', { id: m._id, announcement: tilooAnnouncement(m) });
      created.push(m);
    }
    res.status(201).json(created);
  })
);

router.patch(
  '/:id',
  requireAdult,
  wrap(async (req, res) => {
    const m = await Mission.findOne({ _id: req.params.id, family: req.familyId });
    if (!m) throw new HttpError(404, 'Mission introuvable');
    for (const k of ['title', 'dueAt', 'dueText', 'stars', 'recurrence', 'days', 'proofRequired', 'quiz']) if (req.body[k] !== undefined) m[k] = req.body[k];
    if (req.body.steps) m.steps = req.body.steps.map((text) => ({ text }));
    await m.save();
    res.json(m);
  })
);

router.delete(
  '/:id',
  requireAdult,
  wrap(async (req, res) => {
    const m = await Mission.findOne({ _id: req.params.id, family: req.familyId });
    if (!m) throw new HttpError(404, 'Mission introuvable');
    removeMedia(m.photoUrl);
    await m.deleteOne();
    res.json({ ok: true });
  })
);

function nextDue(m) {
  const base = m.dueAt ? new Date(m.dueAt) : new Date();
  let next = new Date(Math.max(base.getTime(), Date.now()) + 86400000);
  next.setHours(base.getHours(), base.getMinutes(), 0, 0);
  for (let i = 0; i < 8; i++) {
    const wd = localParts(next).weekday;
    if (m.recurrence === 'schoolDays' && [0, 6, 3].includes(wd)) next = new Date(next.getTime() + 86400000);
    else if (m.recurrence === 'days' && m.days?.length && !m.days.includes(wd)) next = new Date(next.getTime() + 86400000);
    else break;
  }
  return next;
}

// Le parent confirme : les étoiles tombent, la preuve s'efface, Tiloo annonce le reste pour la récompense visée.
router.post(
  '/:id/confirm',
  requireAdult,
  wrap(async (req, res) => {
    const m = await Mission.findOne({ _id: req.params.id, family: req.familyId });
    if (!m) throw new HttpError(404, 'Mission introuvable');
    if (m.status === 'done') return res.json(m);
    m.status = 'done';
    m.confirmedAt = new Date();
    m.encouragement = req.body.encouragement || 'Bravo, mission réussie !';
    removeMedia(m.photoUrl);
    m.photoUrl = undefined;
    await m.save();
    const child = await stars.award(m.child, m.stars, 'mission', `Mission : ${m.title}`, { quiet: true });
    await Usage.updateOne({ child: m.child, date: dayKey() }, { $push: { learned: `Mission « ${m.title.toLowerCase()} » réussie` } });
    await alerts.info(m.child, 'mission_done', `Mission réussie : ${m.title}`);
    const goal = child ? await goalOf(child) : null;
    realtime.toChild(m.child, 'mission-done', { id: m._id, stars: m.stars, title: m.title, encouragement: m.encouragement, goal: goalPhrase(goal) });
    if (m.recurrence !== 'none') {
      await Mission.create({
        family: m.family, child: m.child, kind: m.kind, template: m.template, title: m.title, steps: m.steps, subject: m.subject, lesson: m.lesson, quiz: m.quiz,
        proofRequired: m.proofRequired, stars: m.stars, recurrence: m.recurrence, days: m.days, examplePhotoUrl: m.examplePhotoUrl,
        dueAt: nextDue(m), createdBy: m.createdBy, parentMission: m.parentMission || m._id,
      });
    }
    realtime.toFamily(req.familyId, 'inbox', { reason: 'mission' });
    res.json(m);
  })
);

router.post(
  '/:id/reject',
  requireAdult,
  wrap(async (req, res) => {
    const m = await Mission.findOne({ _id: req.params.id, family: req.familyId });
    if (!m) throw new HttpError(404, 'Mission introuvable');
    m.status = 'todo';
    removeMedia(m.photoUrl);
    m.photoUrl = undefined;
    m.stepsDone = [];
    m.encouragement = req.body.note || 'Encore un petit effort, tu y es presque !';
    await m.save();
    realtime.toChild(m.child, 'mission', { id: m._id, announcement: m.encouragement });
    realtime.toFamily(req.familyId, 'inbox', { reason: 'mission' });
    res.json(m);
  })
);

module.exports = router;
module.exports.dueText = dueText;
module.exports.childView = childView;
