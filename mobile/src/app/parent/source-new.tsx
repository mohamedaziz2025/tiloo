import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { PButton, PHeader, PScreen } from '@/components/parent/ui';
import SourcesEditor from '@/components/parent/SourcesEditor';
import { useAuth } from '@/lib/auth';
import { useParent } from '@/lib/parentCtx';

// 51 · Ajouter une source.
export default function SourceNew() {
  const { child } = useLocalSearchParams<{ child: string }>();
  const { profile } = useAuth();
  const { bump } = useParent();
  const kid = profile?.children?.find((c: any) => c._id === child);
  return (
    <PScreen header={<PHeader title="Ajouter une source" subtitle={kid ? `Pour ${kid.firstName}` : undefined} onBack={() => { bump(); router.back(); }} />} footer={<View style={{ padding: 20, paddingTop: 8 }}><PButton label="Voir la sélection de Tiloo" onPress={() => router.replace({ pathname: '/parent/reels-sort', params: { child } })} /></View>}>
      <SourcesEditor childId={child} firstName={kid?.firstName} />
    </PScreen>
  );
}
