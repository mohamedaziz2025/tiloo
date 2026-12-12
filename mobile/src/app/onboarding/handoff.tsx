import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KidButton } from '@/components/kid/ui';
import { ErrorText, PButton } from '@/components/parent/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';

// 11 · Passer la main : « Donnez l'appareil à Léa ».
export default function Handoff() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, enterChild } = useAuth();
  const child = profile?.children?.find((c: any) => c._id === id) || profile?.children?.[0];
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    try {
      const me = await enterChild(child._id);
      router.replace(!me.metTilooAt ? '/kid-setup/meet' : '/child');
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.creme, padding: 24, justifyContent: 'space-between' }}>
      <View />
      <View style={{ alignItems: 'center', gap: 20 }}>
        <Tiloo size={180} mood="happy" />
        <Text style={{ fontFamily: F.logo, fontSize: 32, color: C.nuit, textAlign: 'center' }}>Donnez l’appareil à {child?.firstName}</Text>
        <Text style={{ fontFamily: F.kid, fontSize: 18, color: C.encre, textAlign: 'center' }}>Tiloo l’attend pour faire connaissance. Pour revenir, il faudra votre code parent.</Text>
        <ErrorText text={err} />
      </View>
      <View style={{ gap: 12 }}>
        <KidButton label={`C’est ${child?.firstName} !`} onPress={go} loading={busy} />
        <PButton variant="ghost" label="Plus tard, aller à l’espace parent" onPress={() => router.replace('/parent')} />
      </View>
    </SafeAreaView>
  );
}
