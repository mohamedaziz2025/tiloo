import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { Card, Chip, ErrorText, Field, PButton, PHeader, PScreen, pt, Section, Stepper, ToggleRow } from '@/components/parent/ui';
import { handlePremium, PremiumGate } from '@/components/parent/Premium';
import { useAuth } from '@/lib/auth';
import { useParent } from '@/lib/parentCtx';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const KINDS = [
  { v: 'photo', l: 'Photo', title: 'La plus haute tour en Lego', instruction: 'Construis la tour la plus haute possible, puis prends-la en photo.' },
  { v: 'video', l: 'Vidéo', title: '10 sauts de kangourou', instruction: 'Fais 10 sauts de kangourou sans tomber et filme-toi.' },
  { v: 'audio', l: 'Audio', title: 'Lis une histoire à Mamie', instruction: 'Lis une page de ton livre préféré à voix haute.' },
  { v: 'drawing', l: 'Dessin', title: 'Dessine la famille', instruction: 'Dessine toute la famille dans Tiloo.' },
  { v: 'quiz', l: 'Quiz', title: 'Quiz des capitales', instruction: '' },
  { v: 'riddle', l: 'Devinette sonore', title: 'Devinette sonore', instruction: '' },
];

// Réservé aux formules qui incluent les défis.
export default function ChallengeNew() {
  return <PremiumGate feature="challenges" title="Défier mon enfant"><ChallengeNewContent /></PremiumGate>;
}

// 64 · Défier mon enfant : défi dans la conversation familiale, trophées, surprise réelle facultative ; vous validez la preuve.
function ChallengeNewContent() {
  const { adult, profile } = useAuth();
  const { childId, bump } = useParent();
  const kids = profile?.children || [];
  const [to, setTo] = useState<string>(childId || kids[0]?._id);
  const [kind, setKind] = useState(KINDS[0]);
  const [title, setTitle] = useState(KINDS[0].title);
  const [instruction, setInstruction] = useState(KINDS[0].instruction);
  const [trophies, setTrophies] = useState(20);
  const [withSurprise, setWithSurprise] = useState(true);
  const [surprise, setSurprise] = useState('Un Kinder');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const templates = useApi<any>(adult, '/play/reward-templates').data;
  const firstName = kids.find((k: any) => k._id === to)?.firstName || 'votre enfant';
  const me = profile?.user;
  const from = me?.relation && !['Parent', 'Proche'].includes(me.relation) ? me.relation : me?.name;
  const choose = (k: (typeof KINDS)[number]) => {
    setKind(k);
    setTitle(k.title);
    setInstruction(k.instruction);
  };
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await adult.post('/play/challenges', {
        child: to, kind: kind.v, title: title.trim(), instruction: instruction.trim() || undefined, trophies,
        subject: kind.v === 'quiz' ? 'hg' : undefined, topic: kind.v === 'quiz' ? 'capitales' : undefined,
        surprise: withSurprise && surprise.trim() ? surprise.trim() : undefined,
      });
      bump();
      router.back();
    } catch (e: any) {
      if (!handlePremium(e)) setErr(e.message);
      setBusy(false);
    }
  };
  return (
    <PScreen header={<PHeader title="Défier mon enfant" />} footer={<View style={{ padding: 20, paddingTop: 8 }}><PButton icon="trophy" label="Envoyer le défi" disabled={!to || !title.trim()} loading={busy} onPress={send} /></View>}>
      {kids.length > 1 ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {kids.map((k: any) => <Chip key={k._id} label={k.firstName} dot={k.color} selected={to === k._id} onPress={() => setTo(k._id)} />)}
        </View>
      ) : null}
      <Text style={[pt.muted, { marginTop: 8 }]}>Le défi arrive dans la conversation familiale de {firstName}. Les trophées comptent pour son classement entre amis.</Text>
      <Section title="Type de défi">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {KINDS.map((k) => <Chip key={k.v} label={k.l} selected={kind.v === k.v} onPress={() => choose(k)} />)}
        </ScrollView>
        <View style={{ gap: 10, marginTop: 12 }}>
          <Field label="Titre" value={title} onChangeText={setTitle} maxLength={80} />
          {!['quiz', 'riddle'].includes(kind.v) ? <Field label="Consigne" value={instruction} onChangeText={setInstruction} multiline maxLength={300} /> : null}
        </View>
      </Section>
      <Section title="Trophées en jeu">
        <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name="trophy" size={18} /><Text style={pt.semi}>Trophées</Text></View>
          <Stepper value={trophies} onChange={setTrophies} step={5} min={5} max={100} />
        </Card>
      </Section>
      <Section title="Surprise réelle">
        <Card padded={false}>
          <ToggleRow border={false} title="Ajouter une surprise" subtitle="Elle arrivera dans « À traiter » pour penser à la remettre" value={withSurprise} onChange={setWithSurprise} />
          {withSurprise ? (
            <View style={{ padding: 14, paddingTop: 0, gap: 10 }}>
              <Field value={surprise} onChangeText={setSurprise} placeholder="Un Kinder" maxLength={60} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {(templates?.labels || []).map((l: string) => <Chip key={l} label={l} selected={surprise === l} onPress={() => setSurprise(l)} />)}
              </ScrollView>
            </View>
          ) : null}
        </Card>
      </Section>
      <Section title={`Ce que ${firstName} verra`}>
        <View style={{ backgroundColor: '#F3F0FF', borderRadius: 16, padding: 14 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 16, borderWidth: 2, borderColor: C.nuit, padding: 12, gap: 6, alignSelf: 'flex-start', maxWidth: 280 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="trophy" size={16} /><Text style={{ fontFamily: F.title, fontSize: 16, color: C.nuit }}>{title || kind.title}</Text></View>
            <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.encre }}>{from} te défie · {kind.l}</Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <View style={{ backgroundColor: C.nuit, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ fontFamily: F.kidBold, fontSize: 12, color: '#fff' }}>🏆 {trophies} trophées</Text></View>
              {withSurprise && surprise.trim() ? <View style={{ backgroundColor: C.tintCitron, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.citronDark }}>+ surprise : {surprise.toLowerCase()}</Text></View> : null}
            </View>
          </View>
        </View>
        <Text style={[pt.muted, { marginTop: 6 }]}>{['photo', 'audio', 'video', 'drawing'].includes(kind.v) ? `Vous validerez la preuve envoyée par ${firstName}.` : 'Le résultat est automatique.'}</Text>
      </Section>
      <ErrorText text={err} />
      <View style={{ height: 20 }} />
    </PScreen>
  );
}
