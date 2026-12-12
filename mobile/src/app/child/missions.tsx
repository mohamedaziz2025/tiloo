import { router } from 'expo-router';
import React from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { Loading, SpeakText, StarPill } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { tap } from '@/lib/feedback';
import { MISSION_COLOR, MISSION_ICON } from '@/lib/kid';
import { useLayout } from '@/lib/layout';
import { C, darkOf, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 21 · Mes missions : « À faire », « Tiloo vérifie », « Réussies », avec la jauge de la prochaine récompense.
export default function Missions() {
  const { kid } = useAuth();
  const { gutter } = useLayout();
  const { data, reload } = useApi<any>(kid, '/missions/mine');
  const row = (m: any, state: 'todo' | 'checking' | 'done') => {
    const color = MISSION_COLOR[m.template] || C.mandarine;
    return (
      <Pressable key={m.id} onPress={() => { tap(); router.push({ pathname: '/child/mission/[id]', params: { id: m.id } }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: state === 'done' ? 'rgba(255,255,255,0.6)' : '#fff', borderRadius: 24, padding: 12 }}>
        <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: state === 'done' ? C.lagon : color, alignItems: 'center', justifyContent: 'center', opacity: state === 'done' ? 0.7 : 1 }}>
          <Icon name={MISSION_ICON[m.template] || 'star'} size={26} color={C.nuit} stroke={2.2} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <SpeakText style={{ fontFamily: F.title, fontSize: 18, lineHeight: 21, color: state === 'done' ? C.encre : C.nuit }}>{m.title}</SpeakText>
          <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>⭐ +{m.stars} · {state === 'checking' ? 'en attente' : state === 'done' ? 'réussie' : m.due || 'quand tu veux'}</Text>
          {state === 'checking' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: C.tintCitron, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, marginTop: 2 }}>
              <Icon name="clock" size={12} color={C.citronDark} stroke={2.4} />
              <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.citronDark }}>Tiloo vérifie</Text>
            </View>
          ) : state === 'done' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: C.tintMenthe, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, marginTop: 2 }}>
              <Icon name="check" size={12} color={C.ok} stroke={2.6} />
              <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.ok }}>Réussie</Text>
            </View>
          ) : null}
        </View>
        {state === 'todo' ? (
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: color, borderBottomWidth: 3, borderBottomColor: darkOf(color), alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="chevronRight" size={22} stroke={2.6} />
          </View>
        ) : null}
      </Pressable>
    );
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: gutter, paddingTop: 6 }}>
        <Pressable accessibilityLabel="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/child'))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chevronLeft" size={26} stroke={2.6} />
        </Pressable>
        <Text style={{ flex: 1, fontFamily: F.logo, fontSize: 30, lineHeight: 32, color: C.nuit }}>Mes missions</Text>
        {data ? <StarPill count={data.stars} onPress={() => router.push('/child/shop')} /> : null}
      </View>
      {!data ? <Loading /> : (
        <ScrollView contentContainerStyle={{ padding: gutter, gap: 12, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Tiloo size={52} mood="happy" bounce={false} />
            <View style={{ flex: 1, backgroundColor: '#fff', borderRadius: 18, padding: 12 }}>
              <SpeakText style={{ fontFamily: F.kidBold, fontSize: 15, color: C.nuit }}>
                {data.goal ? (data.goal.left ? `Encore ${data.goal.left} étoiles pour ${data.goal.title.toLowerCase()}. On s’y met ?` : `Tu peux t’offrir ${data.goal.title.toLowerCase()} !`) : 'Chaque mission réussie rapporte des étoiles pour la boutique !'}
              </SpeakText>
            </View>
          </View>
          <Text style={{ fontFamily: F.title, fontSize: 22, color: C.nuit, marginTop: 4 }}>À faire</Text>
          {data.todo.length ? data.todo.map((m: any) => row(m, 'todo')) : <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.encre }}>Tout est fait, bravo !</Text>}
          {data.checking.length ? (
            <>
              <Text style={{ fontFamily: F.title, fontSize: 22, color: C.nuit, marginTop: 4 }}>Tiloo vérifie</Text>
              {data.checking.map((m: any) => row(m, 'checking'))}
            </>
          ) : null}
          {data.done.length ? (
            <>
              <Text style={{ fontFamily: F.title, fontSize: 22, color: C.nuit, marginTop: 4 }}>Réussies</Text>
              {data.done.map((m: any) => row(m, 'done'))}
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
