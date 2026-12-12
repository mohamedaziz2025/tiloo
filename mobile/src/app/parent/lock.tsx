import * as LocalAuthentication from 'expo-local-authentication';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Logo from '@/components/Logo';
import { PButton } from '@/components/parent/ui';
import PinPad from '@/components/PinPad';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';

// 54 · Accès parent : code ou biométrie ; retour à l'espace enfant en un appui.
export default function Lock() {
  const { adult, profile, setMode } = useAuth();
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const hasPin = profile?.user?.hasPin;
  const enter = async () => {
    await setMode('parent');
    router.replace('/parent');
  };
  const bio = async () => {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Accès parent Tiloo' });
    if (r.success) enter();
  };
  useEffect(() => {
    if (!hasPin) enter();
    else if (profile?.user?.biometrics && Platform.OS !== 'web') bio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onChange = async (v: string) => {
    setPin(v);
    setErr(null);
    if (v.length === 4) {
      try {
        await adult.post('/auth/pin/verify', { pin: v });
        enter();
      } catch {
        setErr('Code incorrect. Réessayez.');
        setPin('');
      }
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.brume, justifyContent: 'space-between', padding: 24 }}>
      <View style={{ alignItems: 'center', gap: 10, marginTop: 20 }}>
        <Logo size={36} />
        <Text style={{ fontFamily: F.pBold, fontSize: 22, color: C.nuit }}>Espace parent</Text>
        <Text style={{ fontFamily: F.p, fontSize: 15, color: C.muted }}>Entrez votre code à 4 chiffres</Text>
      </View>
      <View style={{ alignItems: 'center', gap: 14 }}>
        <PinPad value={pin} onChange={onChange} onBiometric={profile?.user?.biometrics && Platform.OS !== 'web' ? bio : undefined} />
        {err ? <Text style={{ fontFamily: F.pSemi, color: C.urgent }}>{err}</Text> : null}
      </View>
      <PButton variant="ghost" label="Retour à l’espace enfant" onPress={() => (router.canGoBack() ? router.back() : router.replace('/who'))} />
    </SafeAreaView>
  );
}
