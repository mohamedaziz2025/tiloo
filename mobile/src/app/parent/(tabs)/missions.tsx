import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { Card, ChildSelector, confirmAction, Empty, Loader, PHeader, PScreen, pt, Row, Segmented, Tag } from '@/components/parent/ui';
import ShopManager from '@/components/parent/ShopManager';
import { useAuth } from '@/lib/auth';
import { ago } from '@/lib/format';
import { MISSION_ICON } from '@/lib/kid';
import { useParent } from '@/lib/parentCtx';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const REC: Record<string, string> = { daily: 'Chaque jour', schoolDays: 'Chaque jour d’école', days: 'Certains jours' };
const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const KIND: Record<string, string> = { maison: 'Maison', lecon: 'Leçon', custom: 'Sur mesure' };

// 56 · Missions (en cours, à confirmer, récurrentes) et 59 · Boutique de l'enfant.
export default function MissionsTab() {
  const { adult, profile } = useAuth();
  const { childId, setChildId, tick } = useParent();
  const [view, setView] = useState<'missions' | 'shop'>('missions');
  const [tab, setTab] = useState('submitted');
  const { data, reload } = useApi<any[]>(adult, `/missions${childId ? `?child=${childId}` : ''}`);
  useEffect(() => {
    if (tick) reload();
  }, [tick, reload]);
  const kids = profile?.children || [];
  const kidName = kids.find((k: any) => k._id === childId)?.firstName || (kids.length === 1 ? kids[0].firstName : '');
  const list = (data || []).filter((m) => (tab === 'todo' ? m.status === 'todo' : tab === 'submitted' ? m.status === 'submitted' : tab === 'recurring' ? m.recurrence !== 'none' && m.status !== 'done' : m.status === 'done'));
  const proofLabel = (m: any) => ({ photo: 'Photo envoyée', audio: 'Audio envoyé', video: 'Vidéo envoyée', quiz: `Quiz réussi ${m.quizScore}/${m.quizTotal}` } as any)[m.proof] || '« C’est fait »';
  return (
    <PScreen
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => { reload(); }} />}
      header={
        <>
          <PHeader title={view === 'shop' ? `Boutique${kidName ? ` de ${kidName}` : ''}` : 'Missions'} back={false} />
          {kids.length > 1 ? <ChildSelector items={kids} value={childId} onChange={setChildId} /> : null}
        </>
      }
      footer={view === 'missions' ? (
        <Pressable accessibilityLabel="Nouvelle mission" onPress={() => router.push('/parent/mission-new')} style={{ position: 'absolute', right: 20, bottom: 24, height: 54, borderRadius: 27, backgroundColor: C.nuit, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, elevation: 6, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10 }}>
          <Icon name="plus" color="#fff" />
          <Text style={[pt.semi, { color: '#fff' }]}>Nouvelle mission</Text>
        </Pressable>
      ) : undefined}>
      <Segmented value={view} onChange={setView} options={[{ value: 'missions', label: 'Missions' }, { value: 'shop', label: 'Boutique' }]} />
      <View style={{ marginTop: 14 }}>
        {view === 'shop' ? <ShopManager childId={childId} tick={tick} /> : (
          <>
            <Segmented value={tab} onChange={setTab} options={[{ value: 'submitted', label: 'À confirmer' }, { value: 'todo', label: 'En cours' }, { value: 'recurring', label: 'Récurrentes' }, { value: 'done', label: 'Réussies' }]} />
            <View style={{ marginTop: 12 }}>
              {!data ? <Loader /> : (
                <Card padded={false}>
                  {list.length === 0 ? <Empty icon="backpack" title="Rien ici" text="Créez une mission Maison, Leçon ou Sur mesure." /> : list.map((m, i) => (
                    <Row
                      key={m._id}
                      border={i > 0}
                      icon={MISSION_ICON[m.template] || 'star'}
                      iconColor={C.mandarineDark}
                      iconBg={C.tintMandarine}
                      title={`${m.title}${kids.length > 1 ? ` · ${m.child?.firstName}` : ''}`}
                      subtitle={m.status === 'submitted' ? `${proofLabel(m)} ${ago(m.submittedAt)}` : m.status === 'done' ? `Réussie ${ago(m.confirmedAt)}` : [KIND[m.kind], m.due, m.recurrence !== 'none' ? (m.recurrence === 'days' ? `Chaque ${m.days.map((d: number) => DAYS[d]).join(', ')}` : REC[m.recurrence]) : null].filter(Boolean).join(' · ')}
                      right={<Tag label={`⭐ ${m.stars}`} color={C.citronDark} bg={C.tintCitron} />}
                      onPress={() => (m.status === 'submitted' ? router.push({ pathname: '/parent/mission/[id]', params: { id: m._id } }) : m.status === 'todo' ? confirmAction('Supprimer la mission ?', m.title, async () => { await adult.del(`/missions/${m._id}`); reload(); }, 'Supprimer', true) : undefined)}
                    />
                  ))}
                </Card>
              )}
            </View>
          </>
        )}
      </View>
    </PScreen>
  );
}
