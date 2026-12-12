import { router } from 'expo-router';
import React from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar, { AdultBadge } from '@/components/Avatar';
import Icon from '@/components/Icon';
import { Loading, TabTitle, TrophyPill } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { tap } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { useSocketEvents } from '@/lib/socket';
import { C, F, textOn } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 35 · Messages : conversation Tiloo épinglée, puis famille, groupes et amis ; « + » pour créer un groupe.
export default function Messages() {
  const { kid, child, childToken } = useAuth();
  const { gutter, tablet, k } = useLayout();
  const { data, reload } = useApi<any>(kid, '/chat/conversations');
  useSocketEvents(childToken, { message: () => reload() });
  const m = data?.messaging;
  const icon = (c: any) => {
    if (c.kind === 'tiloo') return <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.tintMandarine, alignItems: 'center', justifyContent: 'center' }}><Tiloo size={42} bounce={false} /></View>;
    if (c.kind === 'family') return <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Icon name="heart" size={26} color={C.mandarineDark} stroke={2.4} /></View>;
    if (c.kind === 'group') return <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.color || C.menthe, alignItems: 'center', justifyContent: 'center' }}><Icon name={c.icon || 'users'} size={24} color={textOn(c.color || C.menthe)} stroke={2.4} /></View>;
    const friend = c.children.find((x: any) => x.kind === 'child' && String(x.id) !== String(child?.id));
    return friend ? <Avatar avatar={friend.avatar} size={52} /> : <AdultBadge name={c.title} size={52} />;
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ padding: gutter, paddingBottom: 130, gap: 10 }} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
        <TabTitle
          title="Discuter"
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TrophyPill count={child?.trophies ?? 0} onPress={() => router.push('/child/leaderboard')} />
              <Pressable accessibilityLabel="Nouveau groupe" onPress={() => { tap(); router.push('/child/group-new'); }} style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: C.lavande, borderBottomWidth: 4, borderBottomColor: C.lavandeDark, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="plus" size={26} stroke={2.8} />
              </Pressable>
            </View>
          }
        />
        {tablet ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.nuit, borderRadius: 18, padding: 12 }}>
            <Tiloo size={40} bounce={false} />
            <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 15, color: '#fff' }}>Crée un groupe avec ta famille ou tes amis avec le bouton +</Text>
          </View>
        ) : null}
        {m && !m.open ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#2A2F55', borderRadius: 18, padding: 12 }}>
            <Tiloo size={40} mood="sleeping" bounce={false} />
            <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 15, color: '#fff' }}>{m.reason === 'off' ? 'La messagerie fait une pause. Ta famille et Tiloo peuvent toujours t’écrire.' : `On rouvre à ${String(m.start).replace(':00', ' h')} ! Ta famille et Tiloo peuvent t’écrire.`}</Text>
          </View>
        ) : null}
        {!data ? <Loading color={C.lavande} /> : data.conversations.map((c: any) => (
          <Pressable key={c.id} onPress={() => { tap(); router.push({ pathname: '/child/chat/[id]', params: { id: c.id } }); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.kind === 'family' ? C.lavande : '#fff', borderRadius: 24, padding: 12 * k, minHeight: 76, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            {icon(c)}
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.title, fontSize: 18 * k, color: C.nuit }} numberOfLines={1}>{c.title}</Text>
              <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: c.kind === 'family' ? C.nuit : C.encre }} numberOfLines={1}>{c.lastPreview || 'Dis bonjour !'}</Text>
            </View>
            {c.unread ? <View style={{ minWidth: 28, height: 28, borderRadius: 14, backgroundColor: C.mandarine, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}><Text style={{ fontFamily: F.kidBold, color: C.nuit }}>{c.unread}</Text></View> : null}
          </Pressable>
        ))}
        <Pressable onPress={() => router.push('/child/friends')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 }}>
          <Icon name="users" size={18} color={C.lavandeDark} stroke={2.2} />
          <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.lavandeDark }}>Mes amis et mon code</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
