import { router } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Celebrate from '@/components/Celebrate';
import Icon from '@/components/Icon';
import { KidButton, SpeakButton } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { success } from '@/lib/feedback';
import { C, F, textOn } from '@/lib/theme';
import { speak } from '@/lib/voice';

// 16 · Visite guidée en 3 bulles : la boutique, les missions, les reels. Puis 20 premières étoiles offertes.
const STEPS = [
  { icon: 'bag', color: C.citron, title: 'La boutique', text: 'Au centre de l’écran : de vraies récompenses à t’offrir avec tes étoiles.' },
  { icon: 'backpack', color: C.mandarine, title: 'Les missions', text: 'Chaque mission réussie te rapporte des étoiles. Les jeux aussi !' },
  { icon: 'playCircle', color: C.lagon, title: 'Les reels', text: 'Des vidéos choisies pour toi, à regarder chaque jour.' },
];

export default function Tour() {
  const { kid, setChild } = useAuth();
  const [i, setI] = useState(0);
  const [gift, setGift] = useState(false);
  const s = STEPS[i];
  const next = async () => {
    if (i < STEPS.length - 1) return setI(i + 1);
    const me = await kid.patch('/child/me', { tourDone: true }).catch(() => null);
    if (me) setChild(me);
    success();
    speak('Cadeau ! Voici tes vingt premières étoiles.');
    setGift(true);
  };
  if (gift) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.citron, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Celebrate count={20} />
        <Tiloo size={160} mood="proud" />
        <Text style={{ fontFamily: F.logo, fontSize: 30, color: C.nuit, textAlign: 'center' }}>Cadeau : 20 étoiles !</Text>
        <Text style={{ fontFamily: F.kidBold, fontSize: 18, color: C.nuit, textAlign: 'center' }}>Ta première mission t’attend sur l’accueil.</Text>
        <KidButton style={{ alignSelf: 'stretch', marginTop: 12 }} label="On y va !" color={C.nuit} onPress={() => router.replace('/child')} />
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.coton, padding: 24, justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 12 }}>
        {STEPS.map((_, k) => <View key={k} style={{ width: k === i ? 28 : 12, height: 12, borderRadius: 6, backgroundColor: k <= i ? C.mandarine : C.ligne }} />)}
      </View>
      <View style={{ alignItems: 'center', gap: 18 }}>
        <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: s.color, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={s.icon} size={56} color={textOn(s.color)} stroke={2} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Tiloo size={72} mood="happy" />
          <View style={{ flex: 1, backgroundColor: '#fff', borderRadius: 22, padding: 16, gap: 4 }}>
            <View style={{ position: 'absolute', right: -6, top: -14 }}><SpeakButton text={`${s.title}. ${s.text}`} /></View>
            <Text style={{ fontFamily: F.logo, fontSize: 24, color: C.nuit }}>{s.title}</Text>
            <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: C.encre, lineHeight: 22 }}>{s.text}</Text>
          </View>
        </View>
      </View>
      <KidButton label={i < STEPS.length - 1 ? 'Suivant' : 'Terminer la visite'} color={C.nuit} onPress={next} />
    </SafeAreaView>
  );
}
