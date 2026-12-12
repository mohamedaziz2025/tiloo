import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { Card, LevelTag, Loader, notify, PButton, PHeader, PScreen, pt, Row } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { hour, sinceLabel } from '@/lib/format';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 64 · Détail d'une alerte : message en contexte, raison, et les actions (réglé, bloquer, contacter l'autre parent, signaler).
export default function AlertDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult } = useAuth();
  const { data, reload } = useApi<any>(adult, `/parent/alerts/${id}`);
  const [guide, setGuide] = useState(false);
  if (!data) return <PScreen header={<PHeader title="Alerte" />}><Loader /></PScreen>;
  const a = data.alert;
  const child = a.child?.firstName;
  const other = a.otherChild?.firstName;
  const action = async (type: string) => {
    const r = await adult.post(`/parent/alerts/${id}/action`, { type }).catch((e) => ({ message: e.message }));
    if (type === 'contact_parent' && r.conversation) return router.push({ pathname: '/parent/conversation/[id]', params: { id: r.conversation } });
    if (r.message) notify(r.message);
    if (type === 'resolved') return router.back();
    reload();
  };
  return (
    <PScreen header={<PHeader title={a.title} subtitle="Alerte" right={<LevelTag level={a.level} />} />}>
      <Text style={pt.muted}>
        {child}{other ? ` · conversation avec ${other}${data.friendSince ? `, ami ${sinceLabel(data.friendSince)}` : ''}` : ''} · {hour(a.createdAt)}
      </Text>
      {data.excerpt?.length ? (
        <Card style={{ marginTop: 14, gap: 8 }}>
          <Text style={pt.label}>Extrait de la conversation</Text>
          {data.excerpt.map((m: any) => (
            <View key={m.id} style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '82%', backgroundColor: m.highlighted ? C.urgentBg : m.mine ? C.tintLavande : C.brume, borderWidth: m.highlighted ? 1 : 0, borderColor: C.urgentBorder, borderRadius: 14, padding: 10 }}>
              {!m.mine ? <Text style={{ fontFamily: F.pSemi, fontSize: 12, color: C.muted }}>{m.sender}</Text> : null}
              <Text style={[pt.body, m.highlighted ? { color: C.urgentText, fontFamily: F.pSemi } : null]}>{m.text || (m.kind === 'sticker' ? '🙂 Sticker' : `(${m.kind})`)}</Text>
            </View>
          ))}
        </Card>
      ) : null}
      <Card style={{ marginTop: 10, flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: a.level === 'urgent' ? C.urgentBg : C.watchBg }}>
        <Icon name="alert" color={a.level === 'urgent' ? C.urgent : C.watch} />
        <View style={{ flex: 1 }}>
          <Text style={[pt.semi, { color: a.level === 'urgent' ? C.urgentText : C.watch }]}>{a.reason}</Text>
          {a.message && data.childAnswered === false ? <Text style={pt.muted}>{child} n’a pas encore répondu.</Text> : null}
        </View>
      </Card>
      {a.status === 'resolved' ? <Text style={[pt.semi, { color: C.ok, marginTop: 12 }]}>✓ Alerte réglée</Text> : null}
      <Text style={[pt.h3, { marginTop: 20, marginBottom: 10 }]}>Que voulez-vous faire ?</Text>
      <Card padded={false}>
        {a.otherChild ? <Row border={false} icon="lock" iconColor={C.urgent} iconBg={C.urgentBg} title={`Bloquer ${other}`} subtitle={`${child} ne pourra plus lui écrire`} onPress={() => action('block')} /> : null}
        {a.otherChild ? <Row icon="messages" title={`Contacter le parent de ${other}`} subtitle={data.otherParent ? `Message privé à ${data.otherParent}` : 'Message privé entre parents'} onPress={() => action('contact_parent')} /> : null}
        <Row border={!!a.otherChild} icon="flag" title="Signaler à l’équipe Tiloo" subtitle="Vérification sous 24 h" onPress={() => action('report')} />
        {data.guide ? <Row icon="book" iconColor={C.info} iconBg={C.infoBg} title="Comment en parler" subtitle={data.guide.title} onPress={() => setGuide(true)} /> : null}
      </Card>
      <View style={{ marginTop: 16, gap: 6 }}>
        <PButton variant="success" icon="check" label="C’est réglé" onPress={() => action('resolved')} />
        <Text style={[pt.muted, { textAlign: 'center' }]}>J’en ai parlé avec {child}</Text>
      </View>
      <Modal visible={guide} animationType="slide" onRequestClose={() => setGuide(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.brume }}>
          <ScrollView contentContainerStyle={{ padding: 24, gap: 14 }}>
            <Text style={pt.label}>Comment en parler à mon enfant</Text>
            <Text style={pt.h1}>{data.guide?.title}</Text>
            {data.guide?.tips.map((t: string, i: number) => (
              <Card key={i} style={{ flexDirection: 'row', gap: 12 }}>
                <Text style={[pt.h3, { color: C.mandarineDark }]}>{i + 1}</Text>
                <Text style={[pt.body, { flex: 1 }]}>{t}</Text>
              </Card>
            ))}
            <Text style={pt.muted}>Fiche relue par Sophie Lemoine, psychologue de l’enfant.</Text>
            <PButton label="Fermer" onPress={() => setGuide(false)} />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </PScreen>
  );
}
