import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView, Share, Text, View } from 'react-native';
import { Card, Loader, PButton, PHeader, PScreen, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 60 · Résumé de la semaine : cartes à faire défiler — appris, créé, joué avec, réussites. Partage avec l'autre parent.
export default function Weekly() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult } = useAuth();
  const { data: w } = useApi<any>(adult, `/children/${id}/weekly`);
  if (!w) return <PScreen header={<PHeader title="Résumé de la semaine" />}><Loader /></PScreen>;
  const cards = [
    { title: 'Ce que j’ai appris', color: C.lagon, lines: w.learned.slice(0, 5), empty: 'Pas encore de nouvelle connaissance cette semaine.', big: `${w.learned.length}` },
    { title: 'Ce que j’ai créé', color: C.mandarine, lines: w.created.map((v: any) => `« ${v.title} » · ${v.status === 'published' ? 'publiée' : v.status === 'pending' ? 'en attente' : v.status}`), empty: 'Aucune vidéo cette semaine.', big: `${w.created.length}` },
    { title: 'Avec qui j’ai joué', color: C.lavande, lines: w.playedWith.length ? [w.playedWith.join(', ')] : [], empty: 'Joué en solo cette semaine.', big: `${w.games}` , sub: 'parties' },
    { title: 'Mes réussites', color: C.menthe, lines: [...w.missions.map((m: any) => `Mission « ${m.title} » (+${m.stars} ⭐)`), `${w.challengesDone} défi${w.challengesDone > 1 ? 's' : ''} relevé${w.challengesDone > 1 ? 's' : ''}`, `${w.stars} étoiles gagnées`], empty: '', big: `${w.stars}`, sub: 'étoiles' },
  ];
  const share = () => Share.share({ message: `Semaine de ${w.child.firstName} sur Tiloo : ${w.minutes} min, ${w.learned.length} choses apprises, ${w.games} parties, ${w.stars} étoiles gagnées.` });
  return (
    <PScreen header={<PHeader title={`La semaine de ${w.child.firstName}`} subtitle={`${w.minutes} min au total · série de ${w.streak?.count || 0} jours`} />} contentStyle={{ paddingHorizontal: 0 }}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }} snapToInterval={312} decelerationRate="fast">
        {cards.map((c) => (
          <Card key={c.title} style={{ width: 300, minHeight: 360, gap: 10 }}>
            <View style={{ height: 6, width: 40, borderRadius: 3, backgroundColor: c.color }} />
            <Text style={pt.h2}>{c.title}</Text>
            <Text style={{ fontFamily: F.pBold, fontSize: 44, color: C.nuit }}>{c.big}<Text style={pt.muted}> {c.sub || ''}</Text></Text>
            {c.lines.length ? c.lines.map((l: string, i: number) => <Text key={i} style={pt.body}>• {l}</Text>) : <Text style={pt.muted}>{c.empty}</Text>}
          </Card>
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, marginTop: 16 }}>
        <PButton variant="secondary" icon="share" label="Partager avec l’autre parent" onPress={share} />
      </View>
    </PScreen>
  );
}
