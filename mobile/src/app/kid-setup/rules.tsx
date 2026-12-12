import { router } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { KidButton, SpeakButton } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { success } from '@/lib/feedback';
import { C, F } from '@/lib/theme';

// 15 · Les règles de Tiloo : trois cartes à valider.
const RULES = [
  { icon: 'users', color: C.lavande, title: 'Mes amis, je les connais en vrai', text: 'Sur Tiloo, j’ajoute seulement des amis que je connais dans la vraie vie.', mood: 'happy' },
  { icon: 'lock', color: C.citron, title: 'Je garde mes secrets', text: 'Mon adresse, mon école, mon numéro et mon nom de famille, je ne les dis à personne ici.', mood: 'curious' },
  { icon: 'shieldCheck', color: C.menthe, title: 'Ce que je vois reste dans Tiloo', text: 'Les reels et les vidéos de mes amis ne se partagent pas et ne se capturent pas.', mood: 'proud' },
] as const;

export default function Rules() {
  const { kid, setChild } = useAuth();
  const [i, setI] = useState(0);
  const r = RULES[i];
  const next = async () => {
    success();
    if (i < RULES.length - 1) return setI(i + 1);
    const me = await kid.patch('/child/me', { rulesAccepted: true, metTiloo: true }).catch(() => null);
    if (me) setChild(me);
    router.replace(me?.tourDoneAt ? '/child' : '/kid-setup/tour');
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.coton, padding: 20, justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 12 }}>
        {RULES.map((_, k) => <View key={k} style={{ width: k === i ? 28 : 12, height: 12, borderRadius: 6, backgroundColor: k <= i ? C.mandarine : C.ligne }} />)}
      </View>
      <View style={{ backgroundColor: r.color, borderRadius: 30, padding: 24, alignItems: 'center', gap: 16 }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={r.icon} size={42} stroke={2} />
        </View>
        <Text style={{ fontFamily: F.logo, fontSize: 27, color: C.nuit, textAlign: 'center', lineHeight: 31 }}>{r.title}</Text>
        <Text style={{ fontFamily: F.kidBold, fontSize: 18, color: C.nuit, textAlign: 'center', lineHeight: 24 }}>{r.text}</Text>
        <SpeakButton text={`${r.title}. ${r.text}`} color="#fff" size={52} />
      </View>
      <View style={{ alignItems: 'center' }}>
        <Tiloo size={96} mood={r.mood as any} />
      </View>
      <KidButton label="J’ai compris" icon="check" color={C.nuit} onPress={next} />
    </SafeAreaView>
  );
}
