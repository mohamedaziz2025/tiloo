import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { Loader } from '@/components/parent/ui';
import SwipeDeck from '@/components/parent/SwipeDeck';
import { useAuth } from '@/lib/auth';
import { useParent } from '@/lib/parentCtx';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 52 · Tri des reels : plein écran, glisser à droite pour garder, à gauche pour refuser ; ✕, annuler, ✓.
export default function ReelsSort() {
  const { child } = useLocalSearchParams<{ child: string }>();
  const { adult } = useAuth();
  const { bump } = useParent();
  const { data } = useApi<any>(adult, `/reels/${child}/queue`);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.nuitDark }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
        <Pressable accessibilityLabel="Fermer" onPress={() => { bump(); router.back(); }} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="x" size={20} color="#fff" />
        </Pressable>
        <View>
          <Text style={{ fontFamily: F.pBold, fontSize: 16, color: '#fff' }}>Sélection pour {data?.child?.firstName || ''}</Text>
          <Text style={{ fontFamily: F.p, fontSize: 12, color: 'rgba(255,255,255,0.7)' }}>Analysée par Tiloo · rien n’arrive sans votre choix</Text>
        </View>
      </View>
      <View style={{ flex: 1, paddingHorizontal: 20, paddingBottom: 16 }}>
        {!data ? <Loader /> : (
          <SwipeDeck
            reels={data.reels}
            childAge={data.child?.age}
            onDecide={(r, keep) => adult.post(`/reels/${r.id}/decide`, { keep }).catch(() => {})}
            onUndo={(r) => adult.post(`/reels/${r.id}/undo`).catch(() => {})}
          />
        )}
      </View>
    </SafeAreaView>
  );
}
