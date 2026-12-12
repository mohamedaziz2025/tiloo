import * as LocalAuthentication from 'expo-local-authentication';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import PinPad from '@/components/PinPad';
import Shell from '@/components/parent/Shell';
import { ErrorText, pt, ToggleRow } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';

// 8 · Code parent : 4 chiffres, option Face ID ou empreinte. Protège l'espace parent sur un appareil partagé.
export default function Pin() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { adult, refreshProfile } = useAuth();
  const [first, setFirst] = useState('');
  const [pin, setPin] = useState('');
  const [bio, setBio] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') LocalAuthentication.hasHardwareAsync().then(async (h) => setBioAvailable(h && (await LocalAuthentication.isEnrolledAsync())));
  }, []);
  const confirming = first.length === 4;
  const onChange = async (v: string) => {
    setErr(null);
    if (!confirming) {
      setPin(v);
      if (v.length === 4) setTimeout(() => { setFirst(v); setPin(''); }, 150);
      return;
    }
    setPin(v);
    if (v.length === 4) {
      if (v !== first) {
        setErr('Les deux codes ne correspondent pas. Recommencez.');
        setFirst('');
        setPin('');
        return;
      }
      await adult.post('/auth/pin', { pin: v, biometrics: bio });
      await refreshProfile();
      router.replace(id ? { pathname: '/onboarding/invite', params: { id } } : '/parent');
    }
  };
  return (
    <Shell step={10} title={confirming ? 'Confirmez votre code' : 'Votre code parent'} subtitle="Il protège l’espace parent quand votre enfant utilise le même appareil.">
      <View style={{ marginTop: 10 }}>
        <PinPad value={pin} onChange={onChange} />
      </View>
      <ErrorText text={err} />
      {bioAvailable ? <ToggleRow border={false} title="Utiliser Face ID ou l’empreinte" subtitle="En plus du code, pour aller plus vite." value={bio} onChange={setBio} /> : null}
      <Text style={[pt.muted, { textAlign: 'center' }]}>Ne choisissez pas une date de naissance.</Text>
    </Shell>
  );
}
