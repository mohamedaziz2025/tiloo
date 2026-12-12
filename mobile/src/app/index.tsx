import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import Logo from '@/components/Logo';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';

// 1 · Lancement : Tiloo rebondit sur fond Mandarine, 1,5 s maximum.
export default function Launch() {
  const { ready, adultToken, childToken, mode, profile } = useAuth();
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      if (mode === 'child' && childToken) router.replace('/child');
      else if (adultToken) {
        const u = profile?.user;
        if (!u?.adultVerifiedAt) router.replace('/onboarding/verify');
        else if (!profile?.children?.length) router.replace('/onboarding/child-profile');
        else router.replace('/who');
      } else router.replace('/onboarding');
    }, 1200);
    return () => clearTimeout(t);
  }, [ready, adultToken, childToken, mode, profile]);
  return (
    <View style={{ flex: 1, backgroundColor: C.nuit, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
      <Tiloo size={150} mood="happy" />
      <Logo size={56} color="#fff" />
    </View>
  );
}
