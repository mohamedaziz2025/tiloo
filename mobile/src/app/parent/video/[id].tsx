import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { Card, Chip, Field, Loader, PButton, PHeader, PScreen, pt, Segmented, Tag } from '@/components/parent/ui';
import { SimplePlayer } from '@/components/VideoCard';
import { useAuth } from '@/lib/auth';
import { ago } from '@/lib/format';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const NOTES = [
  'On ne montre pas notre maison, on en refait une ?',
  'On ne dit pas son nom de famille, tu la refais ?',
  'L’image est un peu sombre, on essaie à la lumière ?',
  'On garde cette vidéo pour la famille, d’accord ?',
  'Super idée ! On la refait ensemble ce week-end ?',
];

// 57 · Valider une vidéo : lecteur, résultat de l'analyse, audience proposée. Publier, Famille seulement, Refuser.
// 58 · Refuser avec un mot : mots prédéfinis bienveillants ou champ libre ; Tiloo transmet le mot à l'enfant.
export default function ValidateVideo() {
  const { id, refuse } = useLocalSearchParams<{ id: string; refuse?: string }>();
  const { adult, adultToken } = useAuth();
  const { data: v } = useApi<any>(adult, `/videos/review/${id}`);
  const pending = useApi<any[]>(adult, '/videos/review/pending').data;
  const [mode, setMode] = useState<'view' | 'refuse' | 'audience'>(refuse ? 'refuse' : 'view');
  const [note, setNote] = useState(NOTES[0]);
  const [custom, setCustom] = useState('');
  const [audience, setAudience] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  if (!v) return <PScreen header={<PHeader title="Vidéo" />}><Loader /></PScreen>;
  const aud = audience || v.audience;
  const idx = (pending || []).findIndex((p) => p.id === id);
  const decide = async (decision: string) => {
    setBusy(true);
    await adult.post(`/videos/${id}/review`, { decision, note: decision === 'refuse' ? custom.trim() || note : undefined, audience: aud }).catch(() => {});
    setBusy(false);
    const next = (pending || []).find((p) => p.id !== id && p.status === 'pending');
    if (next) router.replace({ pathname: '/parent/video/[id]', params: { id: next.id } });
    else router.back();
  };
  const audLabel = aud.kind === 'family' ? 'Famille seulement' : aud.kind === 'some' ? `${aud.children?.length || 0} amis choisis` : `Tous ses amis`;
  return (
    <PScreen header={<PHeader title={mode === 'refuse' ? 'Refuser avec un mot' : 'Valider une vidéo'} subtitle={pending?.length ? `${Math.max(idx, 0) + 1} sur ${pending.length} à valider` : undefined} />}>
      {mode !== 'refuse' ? (
        <>
          <SimplePlayer url={v.url} token={adultToken} decor={v.decor} height={430} color={v.thumbColor} />
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 14 }}>
            <Avatar avatar={v.author?.avatar} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={pt.h3}>Vidéo de {v.author?.firstName}</Text>
              <Text style={pt.muted}>« {v.title} » · {Math.round(v.duration)} s · {ago(v.createdAt)}</Text>
            </View>
          </View>
          <Card style={{ marginTop: 14, flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: v.analysis?.ok === false ? C.urgentBg : C.okBg }}>
            <Icon name={v.analysis?.ok === false ? 'alert' : 'shieldCheck'} color={v.analysis?.ok === false ? C.urgent : C.ok} />
            <Text style={[pt.semi, { flex: 1, color: v.analysis?.ok === false ? C.urgentText : C.ok }]}>Analyse automatique : {v.analysis?.summary?.toLowerCase() || 'rien détecté'}</Text>
          </Card>
          <Card style={{ marginTop: 10, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text style={pt.muted}>Audience choisie par {v.author?.firstName}</Text>
                <Text style={pt.semi}>{audLabel}{aud.kind === 'friends' ? ` · ${v.friendsCount}` : ''}</Text>
              </View>
              <Pressable onPress={() => setMode(mode === 'audience' ? 'view' : 'audience')}><Text style={{ fontFamily: F.pSemi, color: C.info }}>Modifier</Text></Pressable>
            </View>
            {mode === 'audience' ? (
              <Segmented value={aud.kind} onChange={(k) => setAudience({ kind: k, children: aud.children || [] })} options={[{ value: 'friends', label: 'Tous ses amis' }, { value: 'family', label: 'Famille' }]} />
            ) : null}
          </Card>
          <View style={{ gap: 10, marginTop: 16 }}>
            <PButton label="Publier" icon="check" loading={busy} onPress={() => decide('publish')} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PButton style={{ flex: 1 }} variant="secondary" label="Famille seulement" onPress={() => decide('family')} />
              <PButton style={{ flex: 1 }} variant="danger" label="Refuser" onPress={() => setMode('refuse')} />
            </View>
            <Text style={[pt.muted, { textAlign: 'center' }]}>Tiloo transmet votre réponse à {v.author?.firstName}, sans vous nommer.</Text>
          </View>
        </>
      ) : (
        <>
          <Text style={[pt.body, { color: C.muted }]}>Choisissez un petit mot bienveillant. Tiloo le dira à {v.author?.firstName} : « Pas cette fois ! … »</Text>
          <View style={{ gap: 8, marginTop: 14 }}>
            {NOTES.map((n) => <Chip key={n} label={n} selected={!custom && note === n} onPress={() => { setNote(n); setCustom(''); }} />)}
          </View>
          <View style={{ marginTop: 14 }}>
            <Field label="Ou écrivez le vôtre" value={custom} onChangeText={setCustom} placeholder="On la refait ensemble ?" multiline />
          </View>
          <View style={{ gap: 10, marginTop: 16 }}>
            <PButton variant="warning" label="Refuser la vidéo" loading={busy} onPress={() => decide('refuse')} />
            <PButton variant="secondary" label="Revenir à la vidéo" onPress={() => setMode('view')} />
          </View>
          <Card style={{ marginTop: 16 }}><Text style={pt.muted}>Message affiché à votre enfant : « Vidéo non publiée. » suivi de votre petit mot, transmis par Tiloo.</Text></Card>
        </>
      )}
    </PScreen>
  );
}
