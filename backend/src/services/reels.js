// Reels choisis par le parent : sources TikTok, Instagram, YouTube ou liens collés.
// Les vidéos ne sont jamais téléchargées : on garde l'identifiant et on les lit avec le lecteur intégré officiel.
const { Reel, Source } = require('../models');
const { normalize } = require('./moderation');

const PLATFORM_LABEL = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

async function get(url, { json = false, timeout = 8000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    // Les cookies de consentement évitent la page d'accord de YouTube depuis un serveur européen.
    const r = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers: { 'user-agent': UA, 'accept-language': 'fr-FR,fr;q=0.9', cookie: 'CONSENT=YES+cb; SOCS=CAI' } });
    if (!r.ok) return null;
    return json ? await r.json() : { text: await r.text(), url: r.url };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

// Reconnaît la plateforme et le type de lien (un reel précis ou une chaîne / un compte).
function parseInput(raw, platformHint) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^@[\w.\-]+$/.test(s) && platformHint) return { platform: platformHint, kind: 'channel', handle: s };
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|vm|vt)\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  if (['youtube.com', 'youtu.be', 'youtube-nocookie.com', 'music.youtube.com'].includes(host)) {
    if (host === 'youtu.be' && parts[0]) return { platform: 'youtube', kind: 'video', id: parts[0], url: s };
    if (u.searchParams.get('v')) return { platform: 'youtube', kind: 'video', id: u.searchParams.get('v'), url: s };
    if (['shorts', 'embed', 'live'].includes(parts[0]) && parts[1]) return { platform: 'youtube', kind: 'video', id: parts[1], url: s };
    if (parts[0]?.startsWith('@')) return { platform: 'youtube', kind: 'channel', handle: parts[0], url: `https://www.youtube.com/${parts[0]}` };
    if (parts[0] === 'channel' && parts[1]) return { platform: 'youtube', kind: 'channel', channelId: parts[1], url: s };
    if (['c', 'user'].includes(parts[0]) && parts[1]) return { platform: 'youtube', kind: 'channel', handle: parts[1], url: s };
    return null;
  }
  if (host.endsWith('tiktok.com')) {
    if (/^(vm|vt)\./.test(u.hostname)) return { platform: 'tiktok', kind: 'short', url: s };
    const vi = parts.indexOf('video');
    if (vi > 0 && parts[vi + 1]) return { platform: 'tiktok', kind: 'video', id: parts[vi + 1], handle: parts[0], url: s };
    if (parts[0]?.startsWith('@')) return { platform: 'tiktok', kind: 'channel', handle: parts[0], url: `https://www.tiktok.com/${parts[0]}` };
    return null;
  }
  if (host.endsWith('instagram.com')) {
    if (['reel', 'reels', 'p', 'tv'].includes(parts[0]) && parts[1]) return { platform: 'instagram', kind: 'video', id: parts[1], url: s };
    if (parts[0] && !['explore', 'accounts', 'stories'].includes(parts[0])) return { platform: 'instagram', kind: 'channel', handle: `@${parts[0]}`, url: `https://www.instagram.com/${parts[0]}/` };
  }
  return null;
}

// Analyse automatique : titre, description et compte. Elle aide le parent, sans jamais décider à sa place.
const TAGS = [
  { tag: 'Ustensile chaud', re: /micro.?ondes?|four\b|poele|casserole|friteuse|bouillant/ },
  { tag: 'Objet coupant', re: /couteau|cutter|ciseaux|hachoir|scie\b/ },
  { tag: 'Feu', re: /\bfeu\b|allumette|briquet|bougie|flamme|petard/ },
  { tag: 'Peut faire peur', re: /horreur|zombie|monstre effrayant|terrifiant|jumpscare|creepy/, minAge: 12 },
  { tag: 'Défi risqué', re: /defi dangereux|challenge dangereux|ne faites pas ca|sans les mains en velo/ },
];
const EXCLUDE = [
  { why: 'Contenu choquant', re: /\bsexe|sexy|porno|\bnue?s?\b|drogue|cannabis|alcool|biere|vodka|tabac|cigarette|vapoteuse|pistolet|fusil|sang\b|gore|meurtre|tuer\b/ },
  { why: 'Publicité', re: /code promo|lien en bio|sponsoris|achete[sz]? maintenant|\bpromo\b|-\d+ ?%/ },
  { why: 'Insultes', re: /\b(con|connard|pute|merde|encule|ta gueule|nique)\b/ },
];

function analyzeReel({ title = '', caption = '', author = '' }, age = 10) {
  const text = normalize(`${title} ${caption} ${author}`);
  const exclusion = EXCLUDE.find((e) => e.re.test(text));
  if (exclusion) return { ok: false, excluded: true, summary: `Écarté d’office : ${exclusion.why.toLowerCase()}`, tags: [exclusion.why], minAge: 18 };
  const hits = TAGS.filter((t) => t.re.test(text));
  const minAge = Math.max(8, ...hits.map((h) => h.minAge || 8));
  if (minAge > age) return { ok: false, excluded: true, summary: `Écarté d’office : pas adapté à ${age} ans`, tags: hits.map((h) => h.tag), minAge };
  return { ok: hits.length === 0, excluded: false, summary: hits.length ? hits.map((h) => h.tag).join(', ') : 'OK', tags: hits.map((h) => h.tag), minAge, score: hits.length ? 0.6 : 0.95 };
}

async function oembed(parsed) {
  if (parsed.platform === 'youtube') {
    const d = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${parsed.id}`)}`, { json: true });
    return d ? { title: d.title, author: d.author_name, thumbUrl: `https://i.ytimg.com/vi/${parsed.id}/hqdefault.jpg` } : { thumbUrl: `https://i.ytimg.com/vi/${parsed.id}/hqdefault.jpg` };
  }
  if (parsed.platform === 'tiktok') {
    const d = await get(`https://www.tiktok.com/oembed?url=${encodeURIComponent(parsed.url)}`, { json: true });
    return d ? { title: d.title, author: d.author_unique_id ? `@${d.author_unique_id}` : d.author_name, thumbUrl: d.thumbnail_url } : null;
  }
  // L'oEmbed d'Instagram demande un jeton Meta : à brancher, le titre reste générique en attendant.
  return null;
}

// YouTube : une vidéo n'est lisible dans Tiloo que si son auteur autorise l'intégration (sinon le lecteur affiche une erreur).
async function youtubeInfo(id) {
  const [o, sh] = await Promise.all([
    get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { json: true, timeout: 6000 }),
    fetch(`https://www.youtube.com/shorts/${id}`, { method: 'HEAD', redirect: 'manual', headers: { 'user-agent': UA, cookie: 'CONSENT=YES+cb; SOCS=CAI' } }).then((r) => r.status === 200).catch(() => false),
  ]);
  return { embeddable: !!o, short: sh, author: o?.author_name };
}

async function createReel(child, source, data) {
  if (data.embedId && (await Reel.exists({ child: child._id, platform: data.platform, embedId: data.embedId }))) return null;
  const a = analyzeReel(data, child.age || 10);
  return Reel.create({
    family: child.family, child: child._id, source: source?._id, ...data,
    tags: a.tags, minAge: a.minAge, analysis: { ok: a.ok, score: a.score, summary: a.summary, excluded: a.excluded },
    status: a.excluded ? 'excluded' : 'pending',
  });
}

// Lien d'un reel précis, collé à la main par le parent.
async function addLink(child, parsed) {
  let p = parsed;
  if (p.kind === 'short') {
    const r = await get(p.url);
    const again = r && parseInput(r.url);
    if (!again || again.kind !== 'video') return { error: 'Ce lien TikTok n’a pas pu être ouvert. Collez le lien complet de la vidéo.' };
    p = again;
  }
  const meta = (await oembed(p)) || {};
  let short = false;
  if (p.platform === 'youtube') {
    const info = await youtubeInfo(p.id);
    if (!info.embeddable) return { error: 'Cette vidéo YouTube ne peut pas être lue dans Tiloo (intégration désactivée par son auteur, ou vidéo privée).' };
    short = info.short;
    meta.author = meta.author || info.author;
  }
  if (p.platform === 'tiktok' && !meta.title && !meta.author) return { error: 'Cette vidéo TikTok est introuvable ou privée.' };
  let source = await Source.findOne({ child: child._id, platform: 'links' });
  if (!source) source = await Source.create({ family: child.family, child: child._id, platform: 'links', kind: 'links', title: 'Liens de reels', status: 'ok' });
  const reel = await createReel(child, source, {
    platform: p.platform, via: p.platform, url: p.url, embedId: p.id, short,
    title: meta.title || `Reel ${PLATFORM_LABEL[p.platform]}`, author: meta.author || p.handle || PLATFORM_LABEL[p.platform], thumbUrl: meta.thumbUrl, color: '#1E2240',
  });
  if (!reel) return { error: 'Ce reel est déjà dans la sélection.' };
  return { source, reel, added: reel.status === 'pending' ? 1 : 0, excluded: reel.status === 'excluded' ? 1 : 0 };
}

// Dernières vidéos d'une chaîne YouTube, par son flux public.
async function youtubeChannel(source, child) {
  let channelId = source.channelId;
  if (!channelId) {
    const page = await get(source.url || `https://www.youtube.com/${source.handle}`);
    channelId = page?.text.match(/"(?:channelId|externalId)":"(UC[\w-]{22})"/)?.[1] || page?.text.match(/channel\/(UC[\w-]{22})/)?.[1];
    if (!channelId) return { added: 0, error: 'Chaîne introuvable pour le moment' };
    source.channelId = channelId;
    const name = page.text.match(/<meta property="og:title" content="([^"]+)"/)?.[1];
    if (name) source.title = name.replace(/&amp;/g, '&').replace(/&#39;/g, '’');
  }
  const feed = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
  if (!feed) return { added: 0, error: 'Flux de la chaîne indisponible' };
  const entries = feed.text.split('<entry>').slice(1, 21);
  let added = 0;
  let excluded = 0;
  let blocked = 0;
  const items = entries.map((e) => ({
    id: e.match(/<yt:videoId>([^<]+)</)?.[1],
    title: (e.match(/<title>([^<]*)</)?.[1] || '').replace(/&amp;/g, '&').replace(/&#39;/g, '’').replace(/&quot;/g, '"'),
    caption: (e.match(/<media:description>([^<]*)</)?.[1] || '').slice(0, 200),
  })).filter((x) => x.id);
  const fresh = [];
  for (const it of items) if (!(await Reel.exists({ child: child._id, platform: 'youtube', embedId: it.id }))) fresh.push(it);
  const infos = await Promise.all(fresh.map((it) => youtubeInfo(it.id)));
  for (const [i, it] of fresh.entries()) {
    if (!infos[i].embeddable) {
      blocked++;
      continue;
    }
    const reel = await createReel(child, source, { platform: 'youtube', via: 'youtube', url: `https://www.youtube.com/watch?v=${it.id}`, embedId: it.id, short: infos[i].short, title: it.title, caption: it.caption, author: source.title, thumbUrl: `https://i.ytimg.com/vi/${it.id}/hqdefault.jpg` });
    if (reel?.status === 'pending') added++;
    if (reel?.status === 'excluded') excluded++;
  }
  source.lastFetchedAt = new Date();
  source.status = 'ok';
  source.note = undefined;
  await source.save();
  return { added, excluded, blocked };
}

// Ajouter une chaîne, un compte ou un lien. Retourne ce que Tiloo a pu trouver.
// Plusieurs liens peuvent être collés d'un coup (un par ligne ou séparés par des espaces).
async function addSources(child, { input, platform }) {
  const parts = String(input || '').split(/[\s,;]+/).filter(Boolean);
  if (parts.length <= 1) return addSource(child, { input, platform });
  const total = { added: 0, excluded: 0, errors: [], ok: 0 };
  for (const part of parts.slice(0, 30)) {
    const r = await addSource(child, { input: part, platform }).catch((e) => ({ error: e.message }));
    if (r.error && !r.source) total.errors.push(r.error);
    else {
      total.ok++;
      total.added += r.added || 0;
      total.excluded += r.excluded || 0;
      if (r.error) total.errors.push(r.error);
    }
  }
  const source = await Source.findOne({ child: child._id, platform: 'links' });
  return { source, added: total.added, excluded: total.excluded, error: total.errors.length ? `${total.ok} lien${total.ok > 1 ? 's' : ''} ajouté${total.ok > 1 ? 's' : ''}. ${[...new Set(total.errors)].slice(0, 2).join(' ')}` : undefined, source_ok: total.ok > 0 };
}

async function addSource(child, { input, platform }) {
  const parsed = parseInput(input, platform);
  if (!parsed) return { error: 'Lien non reconnu. Collez une chaîne ou un reel YouTube, TikTok ou Instagram.' };
  if (parsed.kind !== 'channel') return addLink(child, parsed);
  const handle = parsed.handle || parsed.channelId;
  let source = await Source.findOne({ child: child._id, platform: parsed.platform, handle });
  if (source) return { source, added: 0, error: 'Cette source est déjà ajoutée.' };
  source = await Source.create({ family: child.family, child: child._id, platform: parsed.platform, kind: 'channel', handle, url: parsed.url, channelId: parsed.channelId, title: handle });
  if (parsed.platform === 'youtube') {
    const r = await youtubeChannel(source, child);
    if (r.error) {
      source.status = 'waiting';
      source.note = r.error;
      await source.save();
    }
    return { source, ...r };
  }
  // TikTok et Instagram ne donnent pas encore accès aux publications d'un compte sans leur interface officielle.
  source.status = 'waiting';
  source.note = 'TikTok et Instagram ne permettent pas de lister les publications d’un compte sans leur interface officielle. Collez les liens de ses reels : Tiloo les trie comme les autres.';
  await source.save();
  return { source, added: 0 };
}

async function refreshSources(child) {
  const sources = await Source.find({ child: child._id, platform: 'youtube', kind: 'channel' });
  let added = 0;
  for (const s of sources) added += (await youtubeChannel(s, child)).added || 0;
  return added;
}

// Tiloo apprend des choix du parent : sources et thèmes souvent gardés passent en premier.
async function learnedOrder(child, reels) {
  const decided = await Reel.find({ child: child._id, status: { $in: ['kept', 'refused', 'removed'] } }).select('source theme status');
  const rate = (key, val) => {
    const all = decided.filter((d) => String(d[key]) === String(val));
    if (all.length < 2) return 0.5;
    return all.filter((d) => d.status === 'kept').length / all.length;
  };
  return reels
    .map((r) => ({ r, k: rate('source', r.source) + rate('theme', r.theme) + (r.analysis?.ok ? 0.3 : 0) + (r.short ? 0.25 : 0) }))
    .sort((a, b) => b.k - a.k || a.r.order - b.r.order)
    .map((x) => x.r);
}

module.exports = { PLATFORM_LABEL, parseInput, analyzeReel, addSource, addSources, addLink, youtubeChannel, refreshSources, learnedOrder };
