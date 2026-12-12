import * as LocalAuthentication from 'expo-local-authentication';
import { Redirect, router } from 'expo-router';
import React, { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KidHeader } from '@/components/kid/ui';
import PinPad from '@/components/PinPad';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';

// Retour de l'espace enfant : code parent ou biométrie.
export default function Exit() {
  const { adult, adultToken, leaveChild, profile } = useAuth();
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const leave = async () => {
    await leaveChild();
    router.replace('/who');
  };
  const onChange = async (v: string) => {
    setPin(v);
    setErr(null);
    if (v.length === 4) {
      try {
        await adult.post('/auth/pin/verify', { pin: v });
        leave();
      } catch {
        setErr('Ce n’est pas le bon code.');
        setPin('');
      }
    }
  };
  const bio = profile?.user?.biometrics && Platform.OS !== 'web' ? async () => {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Accès parent' });
    if (r.success) leave();
  } : undefined;
  if (!adultToken) return <Redirect href="/" />;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.nuit }}>
      <KidHeader light title="" />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 }}>
        <Text style={{ fontFamily: F.pBold, fontSize: 22, color: '#fff' }}>Code parent</Text>
        <Text style={{ fontFamily: F.p, fontSize: 15, color: '#C9CCD8', textAlign: 'center', paddingHorizontal: 30 }}>Pour changer de joueur ou ouvrir l’espace parent.</Text>
        <PinPad value={pin} onChange={onChange} dark onBiometric={bio} />
        {err ? <Text style={{ fontFamily: F.pSemi, color: '#FF9AA2' }}>{err}</Text> : null}
      </View>
    </SafeAreaView>
  );
}
