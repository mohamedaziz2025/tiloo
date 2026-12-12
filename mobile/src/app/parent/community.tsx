import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { Card, Field, Loader, PButton, PHeader, PScreen, pt, Row, Section, Tag } from '@/components/parent/ui';
import { PremiumGate } from '@/components/parent/Premium';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// Réservé aux formules qui incluent les cercles de parents.
export default function Community() {
  return <PremiumGate feature="community" title="Communauté"><CommunityContent /></PremiumGate>;
}

// 74 · Communauté : cercles par thème et par âge, cercles rejoints, suggestions selon l'âge des enfants.
function CommunityContent() {
  const { adult } = useAuth();
  const { data, reload } = useApi<any>(adult, '/community/circles');
  const weekly = useApi<any[]>(adult, '/advice/weekly').data;
  const [pseudo, setPseudo] = useState('');
  if (!data) return <PScreen header={<PHeader title="Communauté"  />}><Loader /></PScreen>;
  const joined = data.circles.filter((c: any) => c.joined);
  const suggested = data.circles.filter((c: any) => !c.joined && c.suggested);
  const others = data.circles.filter((c: any) => !c.joined && !c.suggested);
  const circleRow = (c: any, i: number) => (
    <Row key={c.id} border={i > 0} icon={c.icon} iconColor={C.nuit} iconBg={c.color} title={c.name} subtitle={`${c.members} membres · ${c.posts} discussions${c.nextExpertSession ? ' · Q&R expert bientôt' : ''}`} onPress={() => router.push({ pathname: '/parent/circle/[id]', params: { id: c.id } })} />
  );
  return (
    <PScreen header={<PHeader title="Communauté"  right={<PButton small icon="plus" label="Question" onPress={() => router.push('/parent/question-new')} />} />}>
      {!data.charterAccepted ? (
        <Card style={{ gap: 10 }}>
          <Text style={pt.h3}>La charte des cercles</Text>
          <Text style={pt.body}>Bienveillance, pas de photo ni de nom d’enfant, pas de publicité. L’équipe Tiloo modère, et vous pouvez signaler un message.</Text>
          <Field label="Pseudonyme (facultatif)" value={pseudo} onChangeText={setPseudo} placeholder="Maman de L." />
          <PButton label="J’accepte la charte" onPress={async () => { await adult.post('/community/charter', { pseudonym: pseudo || undefined }); reload(); }} />
        </Card>
      ) : null}
      <Pressable onPress={() => router.push('/parent/advice')} style={{ marginTop: 14 }}>
        <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: C.nuit }}>
          <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.citron, alignItems: 'center', justifyContent: 'center' }}><Icon name="spark" /></View>
          <View style={{ flex: 1 }}>
            <Text style={[pt.label, { color: C.citron }]}>Conseil de la semaine</Text>
            <Text style={[pt.semi, { color: '#fff' }]}>{weekly?.[0]?.headline || 'Fiches et idées d’activités par âge'}</Text>
          </View>
          <Icon name="chevronRight" color="#fff" />
        </Card>
      </Pressable>
      {joined.length ? <Section title="Mes cercles"><Card padded={false}>{joined.map(circleRow)}</Card></Section> : null}
      {suggested.length ? <Section title="Suggérés pour vous"><Card padded={false}>{suggested.map(circleRow)}</Card></Section> : null}
      <Section title="Tous les cercles"><Card padded={false}>{others.map(circleRow)}</Card></Section>
      <Text style={[pt.muted, { marginTop: 14 }]}>Une séance de questions-réponses avec un expert a lieu chaque mois dans les cercles.</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}><Tag label="Modéré par l’équipe Tiloo" icon="shield" color={C.ok} bg={C.okBg} /></View>
    </PScreen>
  );
}
