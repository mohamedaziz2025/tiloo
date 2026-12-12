import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import InboxRow, { useInboxActions } from '@/components/parent/InboxRow';
import { Card, Chip, ChildSelector, Empty, Loader, PHeader, PScreen, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { useParent } from '@/lib/parentCtx';
import { useApi } from '@/lib/useApi';

const FILTERS = [
  { key: null, label: 'Tout' },
  { key: 'video', label: 'Vidéos' },
  { key: 'friendVideo', label: 'Vidéos d’amis' },
  { key: 'proof', label: 'Preuves' },
  { key: 'friend', label: 'Amis' },
  { key: 'mission', label: 'Missions' },
  { key: 'alert', label: 'Alertes' },
  { key: 'photo', label: 'Photos' },
  { key: 'reward', label: 'À remettre' },
];

// 56 · À traiter : liste unique avec filtres ; glisser à droite pour valider, à gauche pour refuser.
export default function Inbox() {
  const { adult, profile } = useAuth();
  const { childId, setChildId, tick } = useParent();
  const [type, setType] = useState<string | null>(null);
  const { data, reload } = useApi<any[]>(adult, `/parent/inbox${type ? `?type=${type}` : ''}`);
  useEffect(() => {
    if (tick) reload();
  }, [tick, reload]);
  const { act, open } = useInboxActions(reload);
  const items = (data || []).filter((i) => !childId || String(i.child?._id) === childId);
  return (
    <PScreen header={<><PHeader title="À traiter" /><ChildSelector items={profile?.children || []} value={childId} onChange={setChildId} /></>}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
        {FILTERS.map((f) => <Chip key={String(f.key)} label={f.label} selected={type === f.key} onPress={() => setType(f.key)} />)}
      </ScrollView>
      <Text style={[pt.muted, { marginBottom: 10 }]}>Glissez à droite pour valider, à gauche pour refuser.</Text>
      {!data ? <Loader /> : (
        <Card padded={false}>
          {items.length === 0 ? <Empty title="Tout est à jour" text="Rien à traiter pour le moment." /> : items.map((i, k) => (
            <InboxRow key={`${i.type}-${i.id}`} item={i} border={k > 0} onAct={(ok) => act(i, ok)} onOpen={() => open(i)} />
          ))}
        </Card>
      )}
      <View style={{ height: 20 }} />
    </PScreen>
  );
}
