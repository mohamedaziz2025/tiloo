import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { Card, Loader, PButton, PHeader, PScreen, pt, Tag } from '@/components/parent/ui';
import { PremiumGate } from '@/components/parent/Premium';
import { useAuth } from '@/lib/auth';
import { ago } from '@/lib/format';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const KIND: Record<string, { label: string; color: string; bg: string }> = {
  question: { label: 'Question', color: C.info, bg: C.infoBg },
  testimony: { label: 'Témoignage', color: C.lavandeDark, bg: C.tintLavande },
  poll: { label: 'Sondage', color: C.mandarineDark, bg: C.tintMandarine },
};

// Réservé aux formules qui incluent les cercles de parents.
export default function Circle() {
  return <PremiumGate feature="community" title="Cercle"><CircleContent /></PremiumGate>;
}

// 75 · Discussion d'un cercle : questions, réponses, sondages ; réponses d'experts mises en avant, signalement.
function CircleContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult } = useAuth();
  const { data, reload } = useApi<any>(adult, `/community/circles/${id}/posts`);
  if (!data) return <PScreen header={<PHeader title="Cercle" />}><Loader /></PScreen>;
  const c = data.circle;
  const vote = async (post: any, option: string) => {
    await adult.post(`/community/posts/${post.id}/vote`, { option });
    reload();
  };
  return (
    <PScreen header={<PHeader title={c.name} subtitle="Cercle de parents" right={<PButton small variant={c.joined ? 'secondary' : 'primary'} label={c.joined ? 'Membre' : 'Rejoindre'} onPress={async () => { await adult.post(`/community/circles/${id}/join`); reload(); }} />} />}>
      <Text style={pt.muted}>{c.description}</Text>
      {c.nextExpertSession ? (
        <Card style={{ marginTop: 12, flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: C.tintCitron }}>
          <Icon name="calendar" color={C.citronDark} />
          <View style={{ flex: 1 }}>
            <Text style={pt.semi}>{c.nextExpertSession.topic}</Text>
            <Text style={pt.muted}>Avec {c.nextExpertSession.expert} · {new Date(c.nextExpertSession.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</Text>
          </View>
        </Card>
      ) : null}
      <PButton style={{ marginTop: 12 }} icon="plus" label="Poser une question" onPress={() => router.push({ pathname: '/parent/question-new', params: { circle: id } })} />
      <View style={{ gap: 12, marginTop: 14 }}>
        {data.posts.length === 0 ? <Card><Text style={pt.body}>Aucune discussion pour le moment. Lancez la première !</Text></Card> : data.posts.map((p: any) => (
          <Card key={p.id} onPress={() => router.push({ pathname: '/parent/post/[id]', params: { id: p.id } })} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Tag label={KIND[p.kind].label} color={KIND[p.kind].color} bg={KIND[p.kind].bg} />
              {p.expertAnswer ? <Tag label="Réponse d’expert" icon="award" color={C.ok} bg={C.okBg} /> : null}
            </View>
            <Text style={pt.h3}>{p.title}</Text>
            {p.text ? <Text style={pt.body} numberOfLines={3}>{p.text}</Text> : null}
            {p.kind === 'poll' ? (
              <View style={{ gap: 6 }}>
                {p.poll.map((o: any) => {
                  const total = p.poll.reduce((a: number, x: any) => a + x.votes, 0) || 1;
                  return (
                    <Pressable key={o.id} onPress={() => vote(p, o.id)} style={{ borderRadius: 10, borderWidth: 1, borderColor: o.mine ? C.nuit : C.ligne, overflow: 'hidden' }}>
                      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(o.votes / total) * 100}%`, backgroundColor: C.brume }} />
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 10 }}>
                        <Text style={{ fontFamily: o.mine ? F.pBold : F.p, color: C.nuit }}>{o.label}</Text>
                        <Text style={pt.muted}>{Math.round((o.votes / total) * 100)} %</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            <Text style={pt.muted}>{p.author} · {ago(p.createdAt)} · {p.answers} réponse{p.answers > 1 ? 's' : ''}</Text>
          </Card>
        ))}
      </View>
    </PScreen>
  );
}
