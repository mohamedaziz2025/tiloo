import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { handlePremium } from '@/components/parent/Premium';
import Shell from '@/components/parent/Shell';
import { ErrorText, PButton, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';

const TEMPLATES = [
  { key: 'chambre', title: 'Ranger ta chambre', icon: 'bed', stars: 30, sub: 'Photo de la chambre · 30 étoiles' },
  { key: 'devoirs', title: 'Faire tes devoirs', icon: 'book', stars: 20, sub: 'Photo du cahier · 20 étoiles' },
  { key: 'lecture', title: 'Lire 15 minutes', icon: 'read', stars: 20, sub: '« C’est fait » · 20 étoiles' },
];

// 9 · Première mission : un modèle en un appui.
export default function FirstMission() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult, profile } = useAuth();
  const child = profile?.children?.find((c: any) => c._id === id);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const go = () => router.push({ pathname: '/onboarding/recommended', params: { id } });
  const pick = async (t: (typeof TEMPLATES)[number]) => {
    setBusy(t.key);
    setErr(null);
    try {
      const due = new Date();
      due.setHours(due.getHours() >= 18 ? 20 : 18, 0, 0, 0);
      await adult.post('/missions', { child: id, kind: 'maison', template: t.key, dueAt: due.toISOString() });
      go();
    } catch (e: any) {
      if (!handlePremium(e)) setErr(e.message);
      setBusy(null);
    }
  };
  return (
    <Shell step={8} title="Sa première mission" subtitle={`Tiloo l’annoncera à ${child?.firstName || 'votre enfant'}. Vous confirmerez d’un geste, et les étoiles tomberont.`} footer={<PButton variant="ghost" label="Plus tard" onPress={go} />}>
      {TEMPLATES.map((t) => (
        <Pressable key={t.key} onPress={() => pick(t)} disabled={!!busy} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: C.ligne, padding: 14, opacity: busy && busy !== t.key ? 0.5 : pressed ? 0.85 : 1 })}>
          <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: C.tintMandarine, alignItems: 'center', justifyContent: 'center' }}><Icon name={t.icon} size={24} color={C.mandarineDark} /></View>
          <View style={{ flex: 1 }}>
            <Text style={pt.h3}>{t.title}</Text>
            <Text style={pt.muted}>{t.sub}</Text>
          </View>
          <Text style={{ fontFamily: F.pSemi, color: C.info }}>{busy === t.key ? '…' : 'Choisir'}</Text>
        </Pressable>
      ))}
      <ErrorText text={err} />
    </Shell>
  );
}
