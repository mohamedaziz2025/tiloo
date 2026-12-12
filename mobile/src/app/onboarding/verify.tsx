import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import Shell from '@/components/parent/Shell';
import { Card, ErrorText, PButton, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';

// 4 · Vérification adulte et consentement pour l'enfant (explique pourquoi en une phrase).
export default function Verify() {
  const { adult, refreshProfile } = useAuth();
  const now = new Date().getFullYear();
  const years = Array.from({ length: 70 }, (_, i) => now - 18 - i);
  const [year, setYear] = useState<number | null>(null);
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await adult.post('/auth/verify', { birthYear: year, consent });
      await refreshProfile();
      router.replace('/onboarding/charter');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell step={2} back={false} title="Vous êtes bien un adulte ?" subtitle="En France, un enfant de moins de 15 ans ne peut pas consentir seul : nous avons besoin de votre accord." footer={<PButton label="Confirmer" onPress={submit} disabled={!year || !consent} loading={busy} />}>
      <Text style={pt.semi}>Votre année de naissance</Text>
      <Card padded={false} style={{ height: 180 }}>
        <ScrollView contentContainerStyle={{ padding: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {years.map((y) => (
              <Pressable key={y} onPress={() => setYear(y)} style={{ paddingHorizontal: 14, minHeight: 40, borderRadius: 10, justifyContent: 'center', backgroundColor: year === y ? C.nuit : C.brume }}>
                <Text style={{ fontFamily: F.pSemi, color: year === y ? '#fff' : C.nuit }}>{y}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </Card>
      <Pressable onPress={() => setConsent(!consent)} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }} accessibilityRole="checkbox" accessibilityState={{ checked: consent }}>
        <View style={{ width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: consent ? C.ok : C.ligne, backgroundColor: consent ? C.ok : '#fff', alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
          {consent ? <Icon name="check" size={18} color="#fff" stroke={3} /> : null}
        </View>
        <Text style={[pt.body, { flex: 1 }]}>Je suis le parent ou le responsable légal et je consens à ce que Tiloo traite le prénom, l’année de naissance et la classe de mon enfant, rien de plus.</Text>
      </Pressable>
      <ErrorText text={err} />
    </Shell>
  );
}
