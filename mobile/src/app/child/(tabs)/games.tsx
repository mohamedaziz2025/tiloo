import { router } from 'expo-router';
import React from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { Gauge, Loading, SpeakText, StarPill, TabTitle } from '@/components/kid/ui';
import { useAuth } from '@/lib/auth';
import { useSession } from '@/lib/childSession';
import { tap, warn } from '@/lib/feedback';
import { SUBJECT_SHORT } from '@/lib/kid';
import { useLayout } from '@/lib/layout';
import { C, F, textOn } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 23 · Jeux : matières en cartes colorées, niveau de la classe, progrès par matière, étoiles gagnées aujourd'hui.
export default function Games() {
  const { kid, child } = useAuth();
  const session = useSession();
  const { gutter, col, tablet, k } = useLayout();
  const { data, reload } = useApi<any>(kid, '/play/school');
  const open = (subject: string, extra: any = {}) => {
    tap();
    router.push({ pathname: '/child/game/[subject]', params: { subject, ...extra } });
  };
  // Matière pas encore ouverte (formule de la famille) : Tiloo le dit gentiment, sans parler de prix.
  const closed = () => {
    warn();
    session.pushToast('Cette matière n’est pas encore ouverte pour toi.', 'tiloo');
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: session.bg }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ padding: gutter, paddingBottom: 130, gap: 14 }} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
        <TabTitle title="Jeux" right={<StarPill count={child?.stars ?? 0} onPress={() => router.push('/child/shop')} />} sub={data ? `Niveau ${data.grade} · chaque bonne réponse rapporte des étoiles` : undefined} />
        {!data ? <Loading color={C.menthe} /> : (
          <>
            <Pressable onPress={() => open(data.daily.subject, { topic: data.daily.topic, daily: '1' })} style={({ pressed }) => ({ backgroundColor: C.nuit, borderRadius: 22, padding: 16 * k, flexDirection: 'row', alignItems: 'center', gap: 14, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              <View style={{ width: 52 * k, height: 52 * k, borderRadius: 14, backgroundColor: C.menthe, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.logo, fontSize: 20 * k, color: C.nuit }}>{SUBJECT_SHORT[data.daily.subject]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.citron, letterSpacing: 0.6 }}>JEU DU JOUR</Text>
                <SpeakText style={{ fontFamily: F.title, fontSize: 19 * k, lineHeight: 23 * k, color: '#fff' }}>{data.daily.title}</SpeakText>
                <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.citron, marginTop: 2 }}>{data.daily.upTo ? `⭐ jusqu’à +${data.daily.upTo} étoiles` : 'Plafond du jour atteint : on joue pour le plaisir !'}</Text>
              </View>
              <Icon name="chevronRight" size={22} color="#fff" />
            </Pressable>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {data.subjects.map((s: any) => (
                <Pressable key={s.key} accessibilityLabel={s.locked ? `${s.label}, pas encore ouverte` : `${s.label}, niveau ${s.level}`} onPress={() => (s.locked ? closed() : open(s.key))} style={({ pressed }) => ({ width: col(tablet ? 3 : 2), backgroundColor: '#fff', borderRadius: 22, borderWidth: 1, borderColor: C.ligne, padding: 14, gap: 12, opacity: s.locked ? 0.55 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 40 * k, height: 40 * k, borderRadius: 12, backgroundColor: s.color, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontFamily: F.logo, fontSize: 15 * k, color: textOn(s.color) }}>{s.short}</Text>
                    </View>
                    <Text style={{ flex: 1, fontFamily: F.title, fontSize: 17 * k, lineHeight: 20 * k, color: C.nuit }}>{s.label}</Text>
                    {s.locked ? <Icon name="lock" size={18} color={C.encre} stroke={2.4} /> : null}
                  </View>
                  <Gauge value={s.progress || 0.04} color={s.color} track={C.ligne} height={8} />
                  <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.encre }}>{s.played ? `${Math.round(s.progress * 100)} % de réussite · ${s.level}` : `Niveau ${s.level}`}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="star" size={18} color={C.citronDark} stroke={2.2} />
              <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 14, color: C.encre }}>{data.today.stars} étoiles gagnées aujourd’hui sur {data.today.cap} possibles</Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
