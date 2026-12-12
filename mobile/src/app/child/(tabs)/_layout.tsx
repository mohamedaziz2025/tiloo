import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { tap } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { C, F } from '@/lib/theme';

// Barre du bas enfant : Accueil, Reels, Boutique au centre (bouton Citron surélevé, toujours visible), Jeux, Messages.
const TABS: Record<string, { label: string; icon: string; color: string }> = {
  index: { label: 'Accueil', icon: 'home', color: C.mandarineDark },
  reels: { label: 'Reels', icon: 'playCircle', color: C.lagonDark },
  shop: { label: 'Boutique', icon: 'bag', color: C.nuit },
  games: { label: 'Jeux', icon: 'gamepad', color: C.mentheDark },
  messages: { label: 'Messages', icon: 'messages', color: C.lavandeDark },
};

function KidTabBar({ state, navigateToTab }: any) {
  const insets = useSafeAreaInsets();
  const { tablet } = useLayout();
  const h = tablet ? 100 : 72;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h + insets.bottom, paddingBottom: insets.bottom, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.ligne, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: tablet ? 60 : 6 }}>
      {state.routes.map((route: any, i: number) => {
        const t = TABS[route.name];
        if (!t) return null;
        const active = state.index === i;
        const go = () => {
          tap();
          navigateToTab(route.key);
        };
        if (route.name === 'shop') {
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel="Boutique" onPress={go} style={{ alignItems: 'center', width: tablet ? 96 : 76 }}>
              <View style={{ width: tablet ? 70 : 58, height: tablet ? 70 : 58, marginTop: tablet ? -40 : -34, borderRadius: 35, borderWidth: 4, borderColor: '#fff', backgroundColor: C.citron, alignItems: 'center', justifyContent: 'center', shadowColor: C.nuit, shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 6 }}>
                <Icon name="bag" size={tablet ? 32 : 26} color={C.nuit} stroke={2.4} />
              </View>
              <Text style={{ fontFamily: F.kidBold, fontSize: tablet ? 14 : 12, color: C.nuit, marginTop: 2 }}>Boutique</Text>
            </Pressable>
          );
        }
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={t.label} onPress={go} style={{ width: tablet ? 96 : 66, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <Icon name={t.icon} size={tablet ? 28 : 24} color={active ? t.color : C.mutedKid} stroke={2.2} />
            <Text style={{ fontFamily: F.kidBold, fontSize: tablet ? 14 : 12, color: active ? t.color : C.mutedKid }}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function KidTabs() {
  return (
    <Tabs id={undefined} screenOptions={{ headerShown: false }} tabBar={(props: any) => <KidTabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="reels" />
      <Tabs.Screen name="shop" />
      <Tabs.Screen name="games" />
      <Tabs.Screen name="messages" />
    </Tabs>
  );
}
