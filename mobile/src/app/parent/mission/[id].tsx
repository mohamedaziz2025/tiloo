import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { Card, Chip, Field, Loader, PButton, PHeader, PScreen, pt } from '@/components/parent/ui';
import { SimplePlayer } from '@/components/VideoCard';
import { VoicePlayer } from '@/components/Voice';
import { mediaUri } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ago } from '@/lib/format';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const WORDS = ['Bravo, mission réussie !', 'Super travail, je suis fier de toi !', 'Génial, merci pour ton aide !', 'Trop fort !'];

// 58 · Valider une preuve de mission : photo, audio, vidéo ou quiz de Tiloo ; mot d'encouragement transmis par Tiloo. Preuve effacée ensuite.
export default function ConfirmMission() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult, adultToken } = useAuth();
  const { data } = useApi<any[]>(adult, '/missions?status=submitted');
  const m = data?.find((x) => x._id === id);
  const [word, setWord] = useState(WORDS[0]);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data) return <PScreen header={<PHeader title="Mission" />}><Loader /></PScreen>;
  if (!m) return <PScreen header={<PHeader title="Mission" />}><Text style={pt.body}>Cette mission a déjà été confirmée.</Text></PScreen>;
  const confirm = async () => {
    setBusy(true);
    await adult.post(`/missions/${id}/confirm`, { encouragement: custom.trim() || word }).catch(() => {});
    router.back();
  };
  const reject = async () => {
    await adult.post(`/missions/${id}/reject`, { note: custom.trim() || 'Encore un petit effort, tu y es presque !' }).catch(() => {});
    router.back();
  };
  return (
    <PScreen header={<PHeader title={m.title} subtitle={`${m.child?.firstName} · ${ago(m.submittedAt)}`} />}>
      {m.photoUrl && m.proof === 'video' ? (
        <SimplePlayer url={m.photoUrl} token={adultToken} height={360} />
      ) : m.photoUrl && m.proof === 'audio' ? (
        <Card><VoicePlayer uri={mediaUri(m.photoUrl, adultToken)!} color={C.lavande} /></Card>
      ) : m.photoUrl ? (
        <Image source={{ uri: mediaUri(m.photoUrl, adultToken) }} style={{ width: '100%', height: 320, borderRadius: 16, backgroundColor: C.ligne }} />
      ) : m.proof === 'quiz' ? (
        <Card style={{ gap: 4 }}>
          <Text style={pt.h3}>Quiz de Tiloo réussi : {m.quizScore}/{m.quizTotal}</Text>
          <Text style={pt.muted}>Leçon : {m.lesson?.title}</Text>
        </Card>
      ) : (
        <Card><Text style={pt.body}>{m.child?.firstName} a appuyé sur « C’est fait ».</Text></Card>
      )}
      {m.photoUrl ? <Text style={[pt.muted, { marginTop: 8 }]}>Preuve visible de vous seul, effacée dès la confirmation.</Text> : null}
      {m.steps?.length ? <Text style={[pt.muted, { marginTop: 8 }]}>Étapes : {m.steps.map((x: any) => x.text).join(' · ')}</Text> : null}
      <Text style={[pt.h3, { marginTop: 18, marginBottom: 10 }]}>Un mot d’encouragement (transmis par Tiloo)</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {WORDS.map((w) => <Chip key={w} label={w} selected={!custom && word === w} onPress={() => { setWord(w); setCustom(''); }} />)}
      </View>
      <View style={{ marginTop: 10 }}><Field value={custom} onChangeText={setCustom} placeholder="Ou écrivez le vôtre" /></View>
      <View style={{ gap: 10, marginTop: 18 }}>
        <PButton variant="success" icon="check" label={`Confirmer · ${m.stars} étoiles`} loading={busy} onPress={confirm} />
        <PButton variant="secondary" label="Pas encore, à refaire" onPress={reject} />
      </View>
    </PScreen>
  );
}
