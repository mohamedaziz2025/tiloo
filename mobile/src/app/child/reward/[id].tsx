import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Celebrate from '@/components/Celebrate';
import Icon from '@/components/Icon';
import { Gauge, KidButton, Loading, rewardIcon, SpeakText, StarPill } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { success, tap } from '@/lib/feedback';
import { takeReward } from '@/lib/kid';
import { useLayout } from '@/lib/layout';
import { C, F, textOn } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const TYPE: Record<string, string> = { objet: 'Un objet', sortie: 'Une sortie', temps: 'Du temps bonus', privilege: 'Un privilège' };

// 19 · Fiche récompense : grande illustration, prix, « Je la prends » ou « Épingler comme objectif ».
// 20 · Récompense achetée : fête courte, « Elle arrive bientôt ».
export default function Reward() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { kid, setChild } = useAuth();
  const { gutter } = useLayout();
  const { data, reload } = useApi<any>(kid, `/shop/rewards/${id}`);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}><Loading /></SafeAreaView>;
  const color = data.color || C.mandarine;
  const take = async () => {
    setBusy(true);
    setErr(null);
    try {
      await takeReward(kid, data);
      setDone(true);
      const me = await kid.get('/child/me').catch(() => null);
      if (me) setChild(me);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const pin = async () => {
    tap();
    await kid.post('/shop/goal', { reward: data.goal ? null : data.id }).catch(() => {});
    if (!data.goal) success();
    reload();
  };

  if (done) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.citron, padding: 24, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
        <Celebrate count={20} />
        <Tiloo size={170} mood="proud" />
        <Text style={{ fontFamily: F.logo, fontSize: 32, color: C.nuit, textAlign: 'center' }}>{data.title}</Text>
        <SpeakText style={{ fontFamily: F.kidBold, fontSize: 19, color: C.nuit, textAlign: 'center' }}>Elle arrive bientôt ! Tiloo s’en occupe.</SpeakText>
        <KidButton style={{ alignSelf: 'stretch', marginTop: 20 }} label="Retour à la boutique" color={C.nuit} onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter, paddingTop: 6 }}>
        <Pressable accessibilityLabel="Retour" onPress={() => router.back()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chevronLeft" size={26} stroke={2.6} />
        </Pressable>
        <StarPill count={data.stars} />
      </View>
      <ScrollView contentContainerStyle={{ padding: gutter, gap: 16 }}>
        <View style={{ height: 240, borderRadius: 30, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={rewardIcon(data.icon)} size={110} color={textOn(color)} stroke={1.8} />
          {data.isNew ? <View style={{ position: 'absolute', top: 14, right: 14, backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.nuit }}>Nouveau !</Text></View> : null}
        </View>
        <View style={{ gap: 4 }}>
          <SpeakText style={{ fontFamily: F.logo, fontSize: 30, lineHeight: 34, color: C.nuit }}>{data.title}</SpeakText>
          <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.encre }}>{[TYPE[data.type], data.when].filter(Boolean).join(' · ')}</Text>
        </View>
        <View style={{ backgroundColor: '#fff', borderRadius: 24, padding: 16, gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontFamily: F.logo, fontSize: 26, color: C.nuit }}>⭐ {data.cost}</Text>
            <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: data.left ? C.encre : C.ok }}>{data.left ? `Encore ${data.left} étoiles` : 'Tu as assez d’étoiles !'}</Text>
          </View>
          <Gauge value={(data.cost - data.left) / data.cost} color={C.citron} track={C.ligne} />
        </View>
        {err ? <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.urgentText, textAlign: 'center' }}>{err}</Text> : null}
        {data.pending ? (
          <View style={{ backgroundColor: C.tintMenthe, borderRadius: 20, padding: 14 }}>
            <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: C.nuit, textAlign: 'center' }}>Elle arrive bientôt ! Tiloo s’en occupe.</Text>
          </View>
        ) : !data.available ? (
          <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: C.encre, textAlign: 'center' }}>{data.note}</Text>
        ) : data.left ? null : (
          <KidButton label="Je la prends" color={C.citron} onPress={take} loading={busy} />
        )}
        <KidButton small label={data.goal ? 'Ce n’est plus mon objectif' : 'Épingler comme objectif'} icon="pin" color={data.goal ? '#fff' : C.nuit} onPress={pin} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Tiloo size={44} mood="happy" bounce={false} />
          <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 14, color: C.encre }}>Ton objectif s’affiche sur l’accueil avec sa jauge. Les missions et les jeux te rapprochent du but !</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
