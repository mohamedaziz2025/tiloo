import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { KidHeader, Loading, SpeakText } from '@/components/kid/ui';
import { useAuth } from '@/lib/auth';
import { useLayout } from '@/lib/layout';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const PODIUM = [{ rank: 2, h: 90, color: '#E3E5EE' }, { rank: 1, h: 130, color: C.citron }, { rank: 3, h: 70, color: '#F6D2BF' }];

// 40 · Classement des défis : amis de la semaine, trophées, badges. Remis à zéro chaque lundi.
export default function Leaderboard() {
  const { kid } = useAuth();
  const { gutter } = useLayout();
  const { data } = useApi<any>(kid, '/play/trophies');
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.coton }}>
      <KidHeader title="Classement des défis" />
      {!data ? <Loading /> : (
        <ScrollView contentContainerStyle={{ padding: gutter, paddingTop: 0, gap: 12, paddingBottom: 40 }}>
          <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.encre, marginTop: -6 }}>Cette semaine · fin dans {data.daysLeft} jour{data.daysLeft > 1 ? 's' : ''}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 10, marginTop: 10 }}>
            {PODIUM.map((p) => {
              const r = data.rows.find((x: any) => x.rank === p.rank);
              return (
                <View key={p.rank} style={{ alignItems: 'center', gap: 6, width: 96 }}>
                  {r ? <Avatar avatar={r.avatar} size={p.rank === 1 ? 64 : 52} /> : <View style={{ height: 52 }} />}
                  <View style={{ width: 90, height: p.h, borderTopLeftRadius: 14, borderTopRightRadius: 14, backgroundColor: p.color, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: F.logo, fontSize: 30, color: C.nuit }}>{p.rank}</Text>
                  </View>
                </View>
              );
            })}
          </View>
          {data.rows.map((r: any) => (
            <View key={String(r.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: r.me ? C.tintCitron : '#fff', borderRadius: 18, borderWidth: r.me ? 2 : 1, borderColor: r.me ? C.citron : C.ligne, padding: 10 }}>
              <Text style={{ width: 22, fontFamily: F.logo, fontSize: 18, color: C.nuit, textAlign: 'center' }}>{r.rank}</Text>
              <Avatar avatar={r.avatar} size={36} />
              <Text style={{ flex: 1, fontFamily: F.title, fontSize: 17, color: C.nuit }}>{r.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.nuit, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Icon name="trophy" size={13} color={C.citron} stroke={2.4} />
                <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: '#fff' }}>{r.trophies}</Text>
              </View>
            </View>
          ))}
          <SpeakText style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre, marginTop: 4 }}>Les trophées servent au classement. Les étoiles pour la boutique se gagnent avec les missions et les jeux.</SpeakText>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
