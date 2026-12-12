import { router } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Card, Chip, Field, PButton, PHeader, PScreen, pt, Section } from '@/components/parent/ui';
import Tiloo from '@/components/Tiloo';
import { HoldToRecord, VoicePlayer } from '@/components/Voice';
import { useAuth } from '@/lib/auth';
import { useParent } from '@/lib/parentCtx';
import { C, F } from '@/lib/theme';
import { speak } from '@/lib/voice';

const IDEAS = ['Je suis super fier de toi !', 'Bravo pour tes devoirs, champion !', 'Bonne journée, je pense à toi.', 'On fait des crêpes ce soir ?'];
const WHEN = [
  { key: 'now', label: 'Maintenant' },
  { key: '16', label: 'À 16 h 30' },
  { key: '18', label: 'À 18 h' },
];

// 72 · Message à mon enfant : texte ou vocal, aperçu de Tiloo qui le lira ; envoi immédiat ou à l'heure choisie.
export default function NoteNew() {
  const { adult, profile } = useAuth();
  const { childId } = useParent();
  const kids = profile?.children || [];
  const [child, setChild] = useState(childId || kids[0]?._id);
  const [text, setText] = useState('');
  const [voice, setVoice] = useState<{ uri: string; duration: number } | null>(null);
  const [when, setWhen] = useState('now');
  const [busy, setBusy] = useState(false);
  const sendAt = () => {
    if (when === 'now') return new Date();
    const d = new Date();
    if (when === '16') d.setHours(16, 30, 0, 0);
    else d.setHours(18, 0, 0, 0);
    if (d < new Date()) d.setDate(d.getDate() + 1);
    return d;
  };
  const send = async () => {
    setBusy(true);
    await adult.upload('/notes', 'voice', voice ? { uri: voice.uri, name: 'voix.m4a', type: 'audio/m4a' } : null, { child, text, sendAt: sendAt().toISOString() }).catch(() => {});
    setBusy(false);
    router.back();
  };
  const name = kids.find((k: any) => k._id === child)?.firstName;
  return (
    <PScreen header={<PHeader title="Message à mon enfant" />} footer={<View style={{ padding: 20, paddingTop: 8 }}><PButton label={when === 'now' ? 'Envoyer' : 'Programmer'} disabled={!text.trim() && !voice} loading={busy} onPress={send} /></View>}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {kids.map((k: any) => <Chip key={k._id} label={k.firstName} dot={k.color} selected={child === k._id} onPress={() => setChild(k._id)} />)}
      </View>
      <Section title="Votre message">
        <Field value={text} onChangeText={setText} multiline placeholder="Écrivez un encouragement…" maxLength={200} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {IDEAS.map((i) => <Chip key={i} label={i} onPress={() => setText(i)} />)}
        </View>
        <Card style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <HoldToRecord size={52} color={C.brume} onDone={setVoice} />
          <View style={{ flex: 1 }}>
            {voice ? <VoicePlayer uri={voice.uri} duration={voice.duration} /> : <Text style={pt.muted}>Ou maintenez le micro pour un message vocal.</Text>}
          </View>
        </Card>
      </Section>
      <Section title="Quand ?">
        <View style={{ flexDirection: 'row', gap: 8 }}>{WHEN.map((w) => <Chip key={w.key} label={w.label} selected={when === w.key} onPress={() => setWhen(w.key)} />)}</View>
      </Section>
      <Section title={`Ce que ${name || 'votre enfant'} verra`}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, backgroundColor: C.lavande, borderRadius: 16, padding: 14 }}>
          <Tiloo size={70} mood="happy" bounce={false} />
          <View style={{ flex: 1, backgroundColor: '#fff', borderRadius: 16, borderBottomLeftRadius: 4, padding: 12, gap: 6 }}>
            <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.lavandeDark }}>💌 Tiloo a un message pour toi !</Text>
            <Text style={{ fontFamily: F.title, fontSize: 18, color: C.nuit }}>{text || '…'}</Text>
          </View>
        </View>
        {text ? <PButton style={{ marginTop: 10 }} small variant="secondary" icon="speaker" label="Écouter la voix de Tiloo" onPress={() => speak(text)} /> : null}
        <Text style={[pt.muted, { marginTop: 8 }]}>Tiloo transmet le message comme venant de lui.</Text>
      </Section>
      <View style={{ height: 40 }} />
    </PScreen>
  );
}
