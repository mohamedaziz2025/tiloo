import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { Card, Chip, Field, Loader, PButton, PHeader, PScreen, pt, Tag } from '@/components/parent/ui';
import { SimplePlayer } from '@/components/VideoCard';
import { VoicePlayer } from '@/components/Voice';
import { mediaUri } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ago } from '@/lib/format';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const WORDS = ['On ne voit pas bien, tu refais la photo ?', 'Presque ! Encore un petit effort.', 'Tu peux faire encore mieux, j’en suis sûr !'];

// 86 · Valider une preuve : défi réussi ou à refaire en un appui, mot facultatif.
export default function Proof() {
  const { id, child, redo } = useLocalSearchParams<{ id: string; child: string; redo?: string }>();
  const { adult, adultToken } = useAuth();
  const { data: c } = useApi<any>(adult, `/play/challenges/${id}`);
  const [mode, setMode] = useState<'view' | 'redo'>(redo ? 'redo' : 'view');
  const [note, setNote] = useState(WORDS[0]);
  const [busy, setBusy] = useState(false);
  if (!c) return <PScreen header={<PHeader title="Preuve à valider" />}><Loader /></PScreen>;
  const p = c.participants.find((x: any) => String(x.id) === String(child));
  if (!p || p.status !== 'submitted') {
    return (
      <PScreen header={<PHeader title="Preuve à valider" />}>
        <Card><Text style={pt.body}>{p?.status === 'done' ? 'Défi déjà validé.' : 'Pas de preuve en attente pour ce défi.'}</Text></Card>
      </PScreen>
    );
  }
  const kind = p.proofKind || c.proof;
  const real = c.reward?.kind === 'real';
  const decide = async (success: boolean) => {
    setBusy(true);
    await adult.post(`/play/challenges/${id}/review`, { child, success, note: success ? undefined : note }).catch(() => {});
    router.back();
  };
  return (
    <PScreen header={<PHeader title="Preuve à valider" />}>
      <View style={{ borderRadius: 16, overflow: 'hidden', backgroundColor: '#F2E6D8' }}>
        {kind === 'audio' ? (
          <View style={{ padding: 24 }}><VoicePlayer uri={mediaUri(p.proofUrl, adultToken)!} /></View>
        ) : kind === 'video' ? (
          <SimplePlayer url={p.proofUrl} token={adultToken} height={360} />
        ) : (
          <Image source={{ uri: mediaUri(p.proofUrl, adultToken) }} style={{ width: '100%', height: 320 }} resizeMode="cover" />
        )}
        <View style={{ position: 'absolute', top: 10, left: 10 }}>
          <Tag label={kind === 'audio' ? 'Audio' : kind === 'video' ? 'Vidéo' : 'Photo'} icon={kind === 'audio' ? 'mic' : kind === 'video' ? 'video' : 'camera'} color="#fff" bg="rgba(30,34,64,0.7)" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 14 }}>
        <Avatar avatar={p.avatar} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={pt.h3}>{c.title}</Text>
          <Text style={pt.muted}>Envoyée par {p.name} · {ago(p.submittedAt)}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
        <Tag label={`Analyse : ${(p.analysis?.summary || 'rien détecté').toLowerCase()}`} icon="shieldCheck" color={p.analysis?.ok === false ? C.urgent : C.ok} bg={p.analysis?.ok === false ? C.urgentBg : C.okBg} />
        <Tag label={`Récompense : ${real ? c.reward.label.toLowerCase() : `${c.reward?.stars} étoiles`}`} icon="gift" color={C.citronDark} bg={C.tintCitron} />
      </View>
      {mode === 'view' ? (
        <View style={{ gap: 10, marginTop: 20 }}>
          <PButton icon="check" label="Défi réussi" loading={busy} onPress={() => decide(true)} />
          <PButton variant="secondary" label="À refaire, avec un petit mot" onPress={() => setMode('redo')} />
          <Text style={[pt.muted, { textAlign: 'center' }]}>{p.name} voit « Réussi ! » dès que vous validez.{real ? ` Pensez à remettre « ${c.reward.label} ».` : ''}</Text>
        </View>
      ) : (
        <View style={{ gap: 10, marginTop: 20 }}>
          {WORDS.map((w) => <Chip key={w} label={w} selected={note === w} onPress={() => setNote(w)} />)}
          <Field value={note} onChangeText={setNote} placeholder="Votre petit mot" />
          <PButton variant="warning" label="Envoyer « À refaire »" loading={busy} onPress={() => decide(false)} />
          <PButton variant="ghost" label="Revenir" onPress={() => setMode('view')} />
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Icon name="info" size={16} color={C.muted} />
            <Text style={[pt.muted, { flex: 1 }]}>Tiloo transmet votre mot à {p.name}, qui pourra renvoyer une preuve.</Text>
          </View>
        </View>
      )}
    </PScreen>
  );
}
