import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import Icon from '@/components/Icon';
import { limitLabel, useAccess } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { C, F, PLATFORM } from '@/lib/theme';
import { useApi } from '@/lib/useApi';
import { handlePremium, showPlans } from './Premium';
import { Card, Chip, ErrorText, pt } from './ui';

// Détection de la plateforme pendant la saisie (le serveur refait la vérification).
export function detect(input: string): { platform: string; kind: string; count: number } | null {
  const parts = input.trim().split(/[\s,;]+/).filter(Boolean);
  const s = (parts[0] || '').toLowerCase();
  if (!s) return null;
  const count = parts.length;
  if (/youtu\.?be|youtube\.com/.test(s)) return { platform: 'youtube', kind: /watch\?v=|youtu\.be\/|\/shorts\//.test(s) ? 'reel' : 'chaîne', count };
  if (/tiktok\.com/.test(s)) return { platform: 'tiktok', kind: /\/video\/|vm\.tiktok|vt\.tiktok/.test(s) ? 'reel' : 'compte', count };
  if (/instagram\.com/.test(s)) return { platform: 'instagram', kind: /\/(reel|reels|p|tv)\//.test(s) ? 'reel' : 'compte', count };
  if (/^@[\w.\-]+$/.test(s)) return { platform: '', kind: 'compte', count };
  return null;
}

// 51 · Ajouter une source : coller un lien (ou plusieurs), détection automatique de la plateforme, chaînes suggérées par thème.
// YouTube : la chaîne entière est lue. TikTok et Instagram : liens des reels (ces plateformes ne listent pas les comptes sans leur interface officielle).
export default function SourcesEditor({ childId, firstName }: { childId: string; firstName?: string }) {
  const { adult } = useAuth();
  const { data, reload } = useApi<any>(adult, `/reels/${childId}/overview`);
  const { data: themes } = useApi<any[]>(adult, '/reels/suggestions');
  const [input, setInput] = useState('');
  const [platform, setPlatform] = useState('');
  const [theme, setTheme] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [warn, setWarn] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const d = detect(input);
  const add = async (body: any, key: string) => {
    setBusy(key);
    setErr(null);
    setMsg(null);
    setWarn(null);
    try {
      const r = await adult.post(`/reels/${childId}/sources`, body);
      setInput('');
      setPlatform('');
      if (r.added) setMsg(`${r.added} reel${r.added > 1 ? 's' : ''} proposé${r.added > 1 ? 's' : ''} par Tiloo${r.excluded ? `, ${r.excluded} écarté${r.excluded > 1 ? 's' : ''} d’office` : ''}. ${r.toSort} à trier.`);
      else if (!r.warning) setMsg(r.source?.note ? null : 'Source ajoutée.');
      if (r.warning) setWarn(r.warning);
      else if (r.source?.status === 'waiting' && r.source?.note) setWarn(r.source.note);
      reload();
    } catch (e: any) {
      if (!handlePremium(e)) setErr(e.message);
    } finally {
      setBusy(null);
    }
  };
  const have = new Set((data?.sources || []).map((s: any) => String(s.handle || '').toLowerCase()));
  // Sources permises par la formule (par enfant) : le compteur l'indique avant d'essayer.
  const { limit, summary } = useAccess();
  const max = limit('reelSources');
  const count = data?.sources?.length || 0;
  const full = max !== null && !!data && count >= max;
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 8, minHeight: 50, borderRadius: 12, borderWidth: 2, borderColor: C.nuit, backgroundColor: '#fff', paddingHorizontal: 12, paddingTop: 13 }}>
          <Icon name="link" size={18} color={C.muted} />
          <TextInput value={input} onChangeText={setInput} autoCapitalize="none" autoCorrect={false} multiline placeholder="youtube.com/@DrNozman" placeholderTextColor="#9AA0B4" style={{ flex: 1, fontFamily: F.p, fontSize: 15, color: C.nuit, minHeight: 46, maxHeight: 130, paddingTop: 0, textAlignVertical: 'top' }} />
        </View>
        <Pressable accessibilityLabel="Ajouter" disabled={!d || (!d.platform && !platform) || !!busy} onPress={() => add({ input, platform: d?.platform || platform }, 'input')} style={{ width: 50, height: 50, borderRadius: 12, backgroundColor: C.nuit, alignItems: 'center', justifyContent: 'center', opacity: d && (d.platform || platform) ? 1 : 0.4 }}>
          {busy === 'input' ? <ActivityIndicator color="#fff" /> : <Icon name="plus" size={22} color="#fff" />}
        </Pressable>
      </View>
      {d ? (
        d.platform ? (
          <Text style={pt.muted}>Détecté : {PLATFORM[d.platform].label} · {d.count > 1 ? `${d.count} liens` : d.kind}{d.platform !== 'youtube' && d.kind === 'compte' ? ' · collez plutôt les liens de ses reels (voir ci-dessous)' : ''}</Text>
        ) : (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Text style={pt.muted}>Sur quelle plateforme ?</Text>
            {['tiktok', 'instagram', 'youtube'].map((p) => <Chip key={p} label={PLATFORM[p].label} selected={platform === p} onPress={() => setPlatform(p)} />)}
          </View>
        )
      ) : null}
      {msg ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.okBg, borderRadius: 12, padding: 12 }}><Icon name="check" size={18} color={C.ok} /><Text style={[pt.body, { flex: 1 }]}>{msg}</Text></View> : null}
      {warn ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: C.watchBg, borderRadius: 12, padding: 12 }}><Icon name="info" size={18} color={C.watch} /><Text style={[pt.body, { flex: 1 }]}>{warn}</Text></View> : null}
      <ErrorText text={err} />
      {full ? (
        <Pressable onPress={showPlans} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: C.tintLavande, borderRadius: 12, padding: 12 }}>
          <Icon name="lock" size={18} color={C.lavandeDark} />
          <Text style={[pt.body, { flex: 1 }]}>Votre formule {summary?.plan.name} permet {limitLabel(max, 'source(s)')} par enfant : c’est complet. <Text style={{ fontFamily: F.pSemi, color: C.info }}>Voir les formules</Text></Text>
        </Pressable>
      ) : null}

      {data?.sources?.length ? (
        <Card padded={false}>
          <Text style={[pt.semi, { padding: 14, paddingBottom: 6 }]}>Vos sources · {max === null ? count : `${count} sur ${max}`}</Text>
          {data.sources.map((s: any) => {
            const p = PLATFORM[s.platform] || PLATFORM.links;
            return (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.ligne }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: p.color, alignItems: 'center', justifyContent: 'center' }}><Icon name={p.icon} size={16} color="#fff" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={pt.semi}>{s.platform === 'links' ? `${s.total} lien${s.total > 1 ? 's' : ''} de reels` : s.title}</Text>
                  <Text style={pt.muted}>{s.status === 'waiting' ? 'Collez les liens de ses reels' : `${p.label} · ${s.total} reel${s.total > 1 ? 's' : ''}`}</Text>
                </View>
                <Icon name={s.status === 'waiting' ? 'info' : 'check'} size={18} color={s.status === 'waiting' ? C.watch : C.ok} />
              </View>
            );
          })}
        </Card>
      ) : null}

      <Text style={pt.semi}>Pas d’idée ? Partez d’un thème</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(themes || []).map((t: any) => <Chip key={t.key} label={t.label} selected={theme === t.key} onPress={() => setTheme(theme === t.key ? null : t.key)} />)}
      </View>
      {theme ? (
        <Card padded={false}>
          {(themes || []).find((t: any) => t.key === theme)?.channels.map((c: any, i: number) => {
            const on = have.has(c.handle.toLowerCase());
            return (
              <View key={c.handle} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.ligne }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: PLATFORM.youtube.color, alignItems: 'center', justifyContent: 'center' }}><Icon name="play" size={16} color="#fff" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={pt.semi}>{c.title}</Text>
                  <Text style={pt.muted}>YouTube · {c.handle} · {c.lang === 'fr' ? 'en français' : 'en anglais'}</Text>
                </View>
                <Pressable disabled={on || !!busy} onPress={() => add({ input: `https://www.youtube.com/${c.handle}` }, c.handle)} style={{ minHeight: 34, borderRadius: 10, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: on ? C.okBg : C.nuit }}>
                  {busy === c.handle ? <ActivityIndicator color="#fff" /> : <Text style={{ fontFamily: F.pSemi, fontSize: 13, color: on ? C.ok : '#fff' }}>{on ? 'Ajoutée' : 'Ajouter'}</Text>}
                </Pressable>
              </View>
            );
          })}
        </Card>
      ) : null}
      <Card style={{ gap: 6 }}>
        <Text style={pt.semi}>Comment ça marche</Text>
        <Text style={pt.muted}>YouTube : collez le lien d’une chaîne (youtube.com/@nom). Tiloo récupère ses dernières vidéos, garde celles qui se lisent dans Tiloo et écarte d’office ce qui n’est pas adapté à {firstName || 'votre enfant'}.</Text>
        <Text style={pt.muted}>TikTok et Instagram : ces plateformes ne permettent pas de lister les publications d’un compte sans leur interface officielle. Collez les liens des reels qui vous plaisent, plusieurs d’un coup si vous voulez (un par ligne) : Tiloo les trie comme les autres.</Text>
        <Text style={pt.muted}>Dans tous les cas, rien n’arrive chez {firstName || 'votre enfant'} sans votre glissement à droite.</Text>
      </Card>
    </View>
  );
}
