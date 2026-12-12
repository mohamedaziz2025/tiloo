import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Avatar from '@/components/Avatar';
import { Bars, Card, Loader, PButton, PHeader, PScreen, pt, Ring, Row, Segmented, Tag } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { ago, sinceLabel } from '@/lib/format';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const DAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const ACT_LABEL: Record<string, string> = { videos: 'Vidéos', games: 'Jeux', chat: 'Discussion', create: 'Création', other: 'Autre' };
const ACT_COLOR: Record<string, string> = { videos: C.lagon, games: C.menthe, chat: C.lavande, create: C.mandarine, other: C.ligne };
const STATUS: Record<string, { label: string; color: string; bg: string }> = {
  published: { label: 'Publiée', color: C.ok, bg: C.okBg },
  pending: { label: 'À valider', color: C.watch, bg: C.watchBg },
  blocked: { label: 'Bloquée', color: C.urgent, bg: C.urgentBg },
  refused: { label: 'Refusée', color: C.muted, bg: C.brume },
  draft: { label: 'Brouillon', color: C.muted, bg: C.brume },
  hidden: { label: 'Masquée', color: C.watch, bg: C.watchBg },
};

// 59 · Fiche enfant : onglets Activité, Progrès, Amis, Vidéos. Chiffres toujours accompagnés d'une phrase.
export default function ChildSheet() {
  const { id, tab: initial } = useLocalSearchParams<{ id: string; tab?: string }>();
  const { adult } = useAuth();
  const [tab, setTab] = useState(initial || 'activity');
  const { data: d } = useApi<any>(adult, `/children/${id}/dashboard`);
  const contacts = useApi<any[]>(adult, `/children/${id}/contacts`).data;
  const videos = useApi<any[]>(adult, `/children/${id}/videos`);
  if (!d) return <PScreen header={<PHeader title="Fiche enfant" />}><Loader /></PScreen>;
  const c = d.child;
  const actTotal = Object.values(d.activity as Record<string, number>).reduce((a, b) => a + b, 0) || 1;
  return (
    <PScreen header={<PHeader title={c.firstName} subtitle={`${c.age} ans · ${c.grade}`} right={<PButton small variant="secondary" icon="sliders" label="Réglages" onPress={() => router.push({ pathname: '/parent/child-settings/[id]', params: { id } })} />} />}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar avatar={c.avatar} size={64} ring={c.color} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={pt.h3}>{d.stars} étoiles · niveau {c.level}</Text>
          <Text style={pt.muted}>Série de {d.streak?.count || 0} jours d’apprentissage (record : {d.streak?.best || 0}).</Text>
        </View>
      </Card>
      <View style={{ marginTop: 14 }}>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'activity', label: 'Activité' }, { value: 'progress', label: 'Progrès' }, { value: 'friends', label: 'Amis' }, { value: 'videos', label: 'Vidéos' }]} />
      </View>
      {tab === 'activity' ? (
        <View style={{ gap: 12, marginTop: 14 }}>
          <Card style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
            <Ring value={d.today.minutes} max={d.today.limit} color={c.color} sub={`/ ${d.today.limit} min`} />
            <View style={{ flex: 1 }}>
              <Text style={pt.h3}>{d.today.minutes} min aujourd’hui</Text>
              <Text style={[pt.body, { color: C.muted }]}>{d.today.sentence}</Text>
            </View>
          </Card>
          <Card style={{ gap: 12 }}>
            <Text style={pt.h3}>Les 7 derniers jours</Text>
            <Bars data={d.week.map((w: any) => ({ label: DAYS[new Date(`${w.date}T12:00:00`).getDay()], value: w.minutes }))} />
            <Text style={pt.muted}>Moyenne : {Math.round(d.week.reduce((a: number, w: any) => a + w.minutes, 0) / 7)} min par jour.</Text>
          </Card>
          <Card style={{ gap: 10 }}>
            <Text style={pt.h3}>Répartition</Text>
            <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden' }}>
              {Object.entries(d.activity).filter(([, v]: any) => v > 0).map(([k, v]: any) => <View key={k} style={{ flex: v, backgroundColor: ACT_COLOR[k] }} />)}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {Object.entries(d.activity).filter(([, v]: any) => v > 0).map(([k, v]: any) => (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: ACT_COLOR[k] }} />
                  <Text style={pt.muted}>{ACT_LABEL[k]} {Math.round((v / actTotal) * 100)} %</Text>
                </View>
              ))}
            </View>
          </Card>
          <Card style={{ gap: 8 }}>
            <Text style={pt.h3}>Thèmes préférés</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {d.themes.slice(0, 6).map((t: any) => <Tag key={t.key} label={`${t.label} · ${t.count}`} />)}
              {!d.themes.length ? <Text style={pt.muted}>Pas encore assez de vidéos regardées.</Text> : null}
            </View>
          </Card>
          {d.today.learned?.length ? (
            <Card style={{ gap: 6 }}>
              <Text style={pt.h3}>Appris aujourd’hui</Text>
              {d.today.learned.map((l: string, i: number) => <Text key={i} style={pt.body}>• {l}</Text>)}
            </Card>
          ) : null}
          <PButton variant="secondary" icon="calendar" label="Résumé de la semaine" onPress={() => router.push({ pathname: '/parent/weekly/[id]', params: { id } })} />
        </View>
      ) : tab === 'progress' ? (
        <View style={{ gap: 10, marginTop: 14 }}>
          {d.progress.length ? d.progress.map((p: any) => (
            <Card key={p.subject} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={pt.h3}>{p.label}</Text>
                <Text style={pt.semi}>{p.rate} %</Text>
              </View>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: C.brume }}>
                <View style={{ width: `${p.rate}%`, height: 10, borderRadius: 5, backgroundColor: p.rate >= 70 ? C.ok : p.rate >= 45 ? C.citron : C.mandarine }} />
              </View>
              <Text style={pt.muted}>{p.games} partie{p.games > 1 ? 's' : ''} ce mois-ci. {p.rate >= 70 ? 'Très à l’aise.' : p.rate >= 45 ? 'En bonne progression.' : 'Les jeux s’adaptent pour l’aider.'}</Text>
            </Card>
          )) : <Card><Text style={pt.body}>Les progrès par matière apparaîtront après quelques parties.</Text></Card>}
        </View>
      ) : tab === 'friends' ? (
        <View style={{ gap: 10, marginTop: 14 }}>
          <Card padded={false}>
            {(contacts || []).length === 0 ? <Text style={[pt.muted, { padding: 14 }]}>Pas encore d’amis validés.</Text> : contacts!.map((f, i) => (
              <Row key={f.id} border={i > 0} left={<Avatar avatar={f.child.avatar} size={40} />} title={f.child.firstName} subtitle={`Parent : ${f.parentName || '—'} · ami ${sinceLabel(f.since)}`} right={f.status === 'blocked' ? <Tag label="Bloqué" color={C.urgent} bg={C.urgentBg} /> : null} onPress={() => router.push({ pathname: '/parent/contacts/[id]', params: { id } })} />
            ))}
          </Card>
          <PButton variant="secondary" label="Gérer les contacts" onPress={() => router.push({ pathname: '/parent/contacts/[id]', params: { id } })} />
          <PButton variant="secondary" icon="messages" label="Lire ses conversations" onPress={() => router.push('/parent/messages')} />
        </View>
      ) : (
        <View style={{ gap: 10, marginTop: 14 }}>
          <Card padded={false}>
            {(videos.data || []).length === 0 ? <Text style={[pt.muted, { padding: 14 }]}>Aucune vidéo pour le moment.</Text> : videos.data!.map((v, i) => (
              <Row key={v._id} border={i > 0} icon="video" iconColor={C.lagonDark} iconBg={C.tintLagon} title={v.title} subtitle={`${Math.round(v.duration || 0)} s · ${ago(v.createdAt)}`} right={<Tag label={STATUS[v.status]?.label || v.status} color={STATUS[v.status]?.color} bg={STATUS[v.status]?.bg} />} onPress={() => (['pending', 'blocked'].includes(v.status) ? router.push({ pathname: '/parent/video/[id]', params: { id: v._id } }) : undefined)} />
            ))}
          </Card>
          {(videos.data || []).filter((v) => v.status === 'published').length ? (
            <Text style={pt.muted}>Vous pouvez retirer une vidéo publiée à tout moment depuis cette liste (appui long).</Text>
          ) : null}
        </View>
      )}
    </PScreen>
  );
}
