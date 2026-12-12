import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { C, F } from '@/lib/theme';

// Barre du bas parent : Accueil, Reels, Missions et boutique, Messages, Réglages.
const TABS: Record<string, { label: string; icon: string }> = {
  index: { label: 'Accueil', icon: 'home' },
  reels: { label: 'Reels', icon: 'playCircle' },
  missions: { label: 'Missions', icon: 'bag' },
  messages: { label: 'Messages', icon: 'messages' },
  settings: { label: 'Réglages', icon: 'sliders' },
};

function ParentTabBar({ state, navigateToTab }: any) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.ligne, paddingTop: 8, paddingBottom: insets.bottom + 8 }}>
      {state.routes.map((route: any, i: number) => {
        const t = TABS[route.name];
        if (!t) return null;
        const active = state.index === i;
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => navigateToTab(route.key)} style={{ minWidth: 64, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <Icon name={t.icon} size={24} color={active ? C.nuit : '#6B7088'} stroke={active ? 2 : 1.6} />
            <Text style={{ fontFamily: active ? F.pSemi : F.pMedium, fontSize: 11, color: active ? C.nuit : '#6B7088' }}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function ParentTabs() {
  return (
    <Tabs id={undefined} screenOptions={{ headerShown: false }} tabBar={(props: any) => <ParentTabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="reels" />
      <Tabs.Screen name="missions" />
      <Tabs.Screen name="messages" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
