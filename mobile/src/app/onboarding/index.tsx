import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { FlatList, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { PButton } from '@/components/parent/ui';
import ReelArt from '@/components/ReelArt';
import Tiloo from '@/components/Tiloo';
import { C, F } from '@/lib/theme';

// 1 · Bienvenue : trois écrans courts, « Créer mon compte » et « J'ai déjà un compte ».
const SLIDES = [
  { color: C.nuit, icon: 'playCircle', title: 'Vous choisissez ce qu’il regarde. Il gagne ses récompenses en apprenant.' },
  { color: C.citron, icon: 'bag', title: 'Missions et bonnes réponses rapportent des étoiles pour la boutique de Tiloo.' },
  { color: C.lagon, icon: 'lock', title: 'Rien ne sort de l’appli : pas de partage, pas d’inconnus, pas de publicité.' },
];

export default function Welcome() {
  const { width: w } = useWindowDimensions();
  const [i, setI] = useState(0);
  const list = useRef<FlatList>(null);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.coton }} edges={['bottom', 'left', 'right']}>
      <FlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / w))}
        keyExtractor={(s) => s.title}
        renderItem={({ item }) => (
          <View style={{ width: w }}>
            <View style={{ height: 380, backgroundColor: item.color, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ position: 'absolute', right: -40, top: -30, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.18)' }} />
              <View style={{ position: 'absolute', left: -30, bottom: -40, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.15)' }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 22, marginTop: 30 }}>
                <Tiloo size={130} mood="happy" />
                <View style={{ width: 110, height: 190, borderRadius: 20, backgroundColor: C.nuit, padding: 8 }}>
                  <View style={{ flex: 1, borderRadius: 14, overflow: 'hidden', backgroundColor: C.lagon, alignItems: 'center', justifyContent: 'center' }}>
                    {item.icon === 'playCircle' ? <ReelArt shape="planet" color={C.lagon} accent="#F2B880" width={94} height={174} /> : <Icon name={item.icon} size={42} color={C.nuit} stroke={2} />}
                  </View>
                </View>
              </View>
            </View>
            <View style={{ padding: 28, gap: 12 }}>
              <Text style={{ fontFamily: F.logo, fontSize: 34, color: C.nuit }}>tiloo</Text>
              <Text style={{ fontFamily: F.pBold, fontSize: 22, lineHeight: 29, color: C.nuit }}>{item.title}</Text>
            </View>
          </View>
        )}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 18 }}>
        {SLIDES.map((_, k) => <View key={k} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: k === i ? C.nuit : C.ligne }} />)}
      </View>
      <View style={{ paddingHorizontal: 24, paddingBottom: 18, gap: 6 }}>
        <PButton label="Créer mon compte" onPress={() => router.push('/onboarding/account')} />
        <Pressable onPress={() => router.push('/onboarding/login')} style={{ minHeight: 46, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.pSemi, fontSize: 15, color: C.nuit }}>J’ai déjà un compte</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/onboarding/join')} style={{ alignItems: 'center' }}>
          <Text style={{ fontFamily: F.pMedium, fontSize: 13, color: C.muted }}>J’ai une invitation de l’autre parent</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
