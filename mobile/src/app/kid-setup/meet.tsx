import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { KidButton, SpeakButton } from '@/components/kid/ui';
import Tiloo, { StarShape } from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { success } from '@/lib/feedback';
import { C, F } from '@/lib/theme';
import { speak } from '@/lib/voice';

const STARS = [[0.12, 0.12, 14], [0.8, 0.24, 18], [0.2, 0.42, 10], [0.88, 0.5, 12], [0.1, 0.7, 9]];

// 12 · Rencontre avec Tiloo : sur un fond bleu nuit étoilé, l'enfant touche Tiloo pour le réveiller ; il se présente à voix haute.
export default function Meet() {
  const { child } = useAuth();
  const [awake, setAwake] = useState(false);
  const title = `Salut ${child?.firstName || ''}, moi c’est Tiloo !`;
  const text = 'Ici, tu gagnes des étoiles avec tes missions et en jouant. Avec, tu t’offres de vraies récompenses.';
  const wake = () => {
    if (awake) return speak(`${title} ${text}`);
    setAwake(true);
    success();
    speak(`${title} ${text}`);
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#2A2F55', padding: 24, justifyContent: 'space-between' }}>
      {STARS.map(([x, y, s], i) => (
        <View key={i} pointerEvents="none" style={{ position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%` }}>
          <StarShape size={s} fill={C.citron} stroke={C.citronDark} />
        </View>
      ))}
      <View pointerEvents="none" style={{ position: 'absolute', right: -30, top: 40, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="moon" size={48} color="#FFE7A3" fill="#FFE7A3" />
      </View>
      <View />
      <View style={{ alignItems: 'center', gap: 22 }}>
        <Pressable accessibilityLabel="Réveiller Tiloo" onPress={wake}>
          <Tiloo size={210} mood={awake ? 'happy' : 'sleeping'} />
        </Pressable>
        {awake ? (
          <View style={{ alignSelf: 'stretch', backgroundColor: C.creme, borderRadius: 24, padding: 18, gap: 8 }}>
            <View style={{ position: 'absolute', right: -6, top: -16 }}><SpeakButton text={`${title} ${text}`} /></View>
            <Text style={{ fontFamily: F.logo, fontSize: 24, lineHeight: 28, color: C.nuit }}>{title}</Text>
            <Text style={{ fontFamily: F.kidBold, fontSize: 16, lineHeight: 22, color: C.encre }}>{text}</Text>
          </View>
        ) : (
          <Text style={{ fontFamily: F.title, fontSize: 22, color: '#fff', textAlign: 'center' }}>Tiloo dort… Touche-le pour le réveiller !</Text>
        )}
      </View>
      {awake ? <KidButton label="C’est parti !" color={C.citron} onPress={() => router.replace('/kid-setup/avatar')} /> : <View style={{ height: 67 }} />}
    </SafeAreaView>
  );
}
