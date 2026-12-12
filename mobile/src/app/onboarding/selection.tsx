import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import Shell from '@/components/parent/Shell';
import SwipeDeck from '@/components/parent/SwipeDeck';
import { Loader, PButton } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

// 7 · Première sélection : Tiloo propose une dizaine de reels ; glisser à droite pour valider, à gauche pour refuser.
export default function Selection() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult } = useAuth();
  const { data } = useApi<any>(adult, `/reels/${id}/queue`);
  return (
    <Shell step={6} title="Gardez ou passez" subtitle="Glissez à droite pour le garder, à gauche pour le refuser." footer={<PButton label="Continuer" onPress={() => router.push({ pathname: '/onboarding/rewards', params: { id } })} />}>
      {!data ? <Loader /> : (
        <View style={{ minHeight: 560 }}>
          <SwipeDeck dark={false} reels={data.reels.slice(0, 10)} childAge={data.child?.age} onDecide={(r, keep) => adult.post(`/reels/${r.id}/decide`, { keep }).catch(() => {})} onUndo={(r) => adult.post(`/reels/${r.id}/undo`).catch(() => {})} />
        </View>
      )}
    </Shell>
  );
}
