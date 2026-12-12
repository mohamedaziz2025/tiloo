import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Card, Chip, ChildSelector, Empty, LevelTag, LEVELS, Loader, PHeader, PScreen, pt, Row } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { ago } from '@/lib/format';
import { useParent } from '@/lib/parentCtx';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 63 · Alertes : liste par niveau (Urgent, À regarder, Info) ; pastille de couleur, icône et mot.
export default function Alerts() {
  const { adult, profile } = useAuth();
  const { childId, setChildId, tick } = useParent();
  const [level, setLevel] = useState<string | null>(null);
  const { data, reload } = useApi<any[]>(adult, `/parent/alerts?${level ? `level=${level}&` : ''}${childId ? `child=${childId}` : ''}`);
  useEffect(() => {
    if (tick) reload();
  }, [tick, reload]);
  const groups = ['urgent', 'watch', 'info'].map((l) => ({ l, items: (data || []).filter((a) => a.level === l) }));
  return (
    <PScreen header={<><PHeader title="Alertes" /><ChildSelector items={profile?.children || []} value={childId} onChange={setChildId} /></>}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
        <Chip label="Toutes" selected={!level} onPress={() => setLevel(null)} />
        {Object.entries(LEVELS).map(([k, v]) => <Chip key={k} label={v.label} dot={v.color} selected={level === k} onPress={() => setLevel(k)} />)}
      </ScrollView>
      {!data ? <Loader /> : data.length === 0 ? <Empty title="Aucune alerte" text="Tout se passe bien." /> : groups.filter((g) => g.items.length).map((g) => (
        <View key={g.l} style={{ marginBottom: 16 }}>
          <Text style={[pt.label, { marginBottom: 8, color: LEVELS[g.l].color }]}>{LEVELS[g.l].label}</Text>
          <Card padded={false}>
            {g.items.map((a, i) => (
              <Row
                key={a._id}
                border={i > 0}
                icon={LEVELS[a.level].icon}
                iconColor={LEVELS[a.level].color}
                iconBg={LEVELS[a.level].bg}
                title={a.title}
                subtitle={`${a.child?.firstName || ''} · ${ago(a.createdAt)}${a.status === 'resolved' ? ' · Réglée' : ''}`}
                right={a.status === 'open' && !a.readAt ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.urgent }} /> : null}
                onPress={() => router.push({ pathname: '/parent/alert/[id]', params: { id: a._id } })}
              />
            ))}
          </Card>
        </View>
      ))}
      <Text style={pt.muted}>Les infos (nouvel ami, vidéo publiée, mission réussie) sont aussi reprises dans le résumé de la semaine.</Text>
    </PScreen>
  );
}
