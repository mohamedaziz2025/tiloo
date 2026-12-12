import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { ReelThumb } from '@/components/ReelArt';
import { Card, confirmAction, Empty, Loader, PHeader, PScreen, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { mmss, PLATFORM_LABEL } from '@/lib/kid';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 53 · Reels validés : ce que l'enfant peut regarder, retrait possible à tout moment.
export default function ReelsKept() {
  const { child } = useLocalSearchParams<{ child: string }>();
  const { adult } = useAuth();
  const { data, reload } = useApi<any[]>(adult, `/reels/${child}/kept`);
  return (
    <PScreen header={<PHeader title="Reels validés" />}>
      {!data ? <Loader /> : data.length === 0 ? <Empty icon="playCircle" title="Aucun reel dans le fil" text="Triez la sélection de Tiloo pour en ajouter." /> : (
        <Card padded={false}>
          {data.map((r, i) => (
            <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.ligne }}>
              <View style={{ width: 44, height: 64, borderRadius: 8, overflow: 'hidden' }}>
                <ReelThumb reel={r} width={44} height={64} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={pt.semi} numberOfLines={2}>{r.title}</Text>
                <Text style={pt.muted}>{r.author}{PLATFORM_LABEL[r.via] ? ` · ${PLATFORM_LABEL[r.via]}` : ''}{r.duration ? ` · ${mmss(r.duration)}` : ''}{r.seen ? ' · déjà vu' : ' · nouveau'}</Text>
              </View>
              <Pressable accessibilityLabel="Retirer" onPress={() => confirmAction('Retirer ce reel ?', `« ${r.title} » ne sera plus dans le fil.`, async () => { await adult.post(`/reels/${r.id}/remove`); reload(); }, 'Retirer', true)} style={{ minHeight: 36, borderRadius: 10, borderWidth: 1, borderColor: C.urgentBorder, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="x" size={14} color={C.urgent} />
                <Text style={{ fontFamily: F.pSemi, fontSize: 13, color: C.urgent }}>Retirer</Text>
              </Pressable>
            </View>
          ))}
        </Card>
      )}
    </PScreen>
  );
}
