import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Card, Chip, ErrorText, Field, PButton, PHeader, PScreen, pt, Section, Segmented } from '@/components/parent/ui';
import { PremiumGate } from '@/components/parent/Premium';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// Réservé aux formules qui incluent les cercles de parents.
export default function QuestionNew() {
  return <PremiumGate feature="community" title="Nouvelle publication"><QuestionNewContent /></PremiumGate>;
}

// 76 · Nouvelle question : rédaction, choix du cercle, pseudonyme. Rappel : pas de photo ni de nom d'enfant.
function QuestionNewContent() {
  const { circle: initial } = useLocalSearchParams<{ circle?: string }>();
  const { adult, profile } = useAuth();
  const { data } = useApi<any>(adult, '/community/circles');
  const [circle, setCircle] = useState<string | undefined>(initial);
  const [kind, setKind] = useState<'question' | 'testimony' | 'poll'>('question');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [options, setOptions] = useState(['', '', '']);
  const [pseudo, setPseudo] = useState(profile?.user?.pseudonym || '');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      if (!data?.charterAccepted) await adult.post('/community/charter', { pseudonym: pseudo || undefined });
      await adult.post(`/community/circles/${circle}/posts`, { kind, title, text, poll: options.filter(Boolean), pseudonym: pseudo || undefined });
      router.replace({ pathname: '/parent/circle/[id]', params: { id: circle! } });
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <PScreen header={<PHeader title="Nouvelle publication" />} footer={<View style={{ padding: 20, paddingTop: 8 }}><PButton label="Publier" disabled={!circle || !title.trim()} loading={busy} onPress={submit} /></View>}>
      <Segmented value={kind} onChange={setKind} options={[{ value: 'question', label: 'Question' }, { value: 'testimony', label: 'Témoignage' }, { value: 'poll', label: 'Sondage' }]} />
      <Section title="Cercle">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(data?.circles || []).map((c: any) => <Chip key={c.id} label={c.name} dot={c.color} selected={circle === c.id} onPress={() => setCircle(c.id)} />)}
        </View>
      </Section>
      <Section title="Votre message">
        <View style={{ gap: 12 }}>
          <Field label={kind === 'poll' ? 'Question du sondage' : 'Titre'} value={title} onChangeText={setTitle} placeholder="Combien de temps d’écran à 8 ans ?" />
          {kind !== 'poll' ? <Field label="Détails" value={text} onChangeText={setText} multiline /> : options.map((o, i) => <Field key={i} label={`Choix ${i + 1}`} value={o} onChangeText={(t) => setOptions(options.map((x, k) => (k === i ? t : x)))} />)}
          <Field label="Pseudonyme" value={pseudo} onChangeText={setPseudo} placeholder="Maman de L." hint="Facultatif. Sinon, seul votre prénom apparaît." />
        </View>
      </Section>
      <Card style={{ marginTop: 14, backgroundColor: C.watchBg }}>
        <Text style={[pt.semi, { color: C.watch }]}>Rappel : pas de photo ni de nom d’enfant, pas de coordonnées.</Text>
      </Card>
      <ErrorText text={err} />
      <View style={{ height: 40 }} />
    </PScreen>
  );
}
