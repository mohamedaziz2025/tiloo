import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import Icon from '@/components/Icon';
import Shell from '@/components/parent/Shell';
import { Card, Loader, PButton, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 10 · Réglages recommandés pour l'âge : temps par jour, horaires, reels, filtre anti-lumière bleue le soir. « Utiliser » ou « Personnaliser ».
export default function Recommended() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult, profile } = useAuth();
  const child = profile?.children?.find((c: any) => c._id === id);
  const { data } = useApi(adult, `/children/presets?age=${child?.age || 10}`);
  const next = () => router.replace(profile?.user?.hasPin ? { pathname: '/onboarding/invite', params: { id } } : { pathname: '/onboarding/pin', params: { id } });
  return (
    <Shell step={9} back={false} title={`Réglages conseillés pour ${child?.age || 10} ans`} subtitle="Vous pourrez tout changer plus tard."
      footer={<><PButton label="Utiliser ces réglages" onPress={next} /><PButton variant="secondary" label="Personnaliser" onPress={() => router.push({ pathname: '/parent/child-settings/[id]', params: { id, onboarding: '1' } })} /></>}>
      {!data ? <Loader /> : (
        <>
          <Card padded={false}>
            {data.summary.map((s: any, i: number) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.ligne }}>
                <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: C.brume, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={s.icon} size={18} stroke={1.8} />
                </View>
                <Text style={[pt.body, { flex: 1 }]}>{s.label}</Text>
                <Text style={{ fontFamily: F.pBold, fontSize: 14, color: C.nuit }}>{s.value}</Text>
              </View>
            ))}
          </Card>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: C.tintMandarine, borderRadius: 14, padding: 12 }}>
            <View style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: '#FBD3A8' }} />
            <Text style={[pt.body, { flex: 1, fontSize: 13 }]}>Le soir, l’écran de Tiloo prend une teinte chaude pour protéger les yeux de {child?.firstName || 'votre enfant'}.</Text>
          </View>
        </>
      )}
    </Shell>
  );
}
