import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import Icon from '@/components/Icon';
import { rewardIcon } from '@/components/kid/ui';
import Shell from '@/components/parent/Shell';
import { Card, ErrorText, PButton, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';

const IDEAS = [
  { title: 'Un paquet de bonbons', cost: 50, icon: 'gift', color: '#FF7A45', type: 'objet', on: true },
  { title: 'Choisir le dessert', cost: 80, icon: 'utensils', color: '#2FCB8B', type: 'privilege', on: true },
  { title: 'Une séance de ciné', cost: 300, icon: 'video', color: '#8C7BF7', type: 'sortie', on: true },
  { title: 'Une sortie vélo', cost: 200, icon: 'bike', color: '#1FB5C9', type: 'sortie', on: false },
];
const TINT: Record<string, string> = { '#FF7A45': C.tintMandarine, '#2FCB8B': C.tintMenthe, '#8C7BF7': C.tintLavande, '#1FB5C9': C.tintLagon, '#FFC933': C.tintCitron };

// 8 · Premières récompenses : trois récompenses proposées avec leur prix en étoiles, modifiables.
export default function FirstRewards() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult, profile } = useAuth();
  const child = profile?.children?.find((c: any) => c._id === id);
  const [items, setItems] = useState(IDEAS);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const update = (i: number, patch: any) => setItems(items.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const next = async () => {
    setBusy(true);
    setErr(null);
    try {
      const existing = await adult.get('/family/rewards');
      const titles = new Set(existing.rewards.map((r: any) => r.title));
      for (const r of items.filter((x) => x.on && !titles.has(x.title))) await adult.post('/family/rewards', { title: r.title, cost: r.cost, icon: r.icon, color: r.color, type: r.type });
      router.push({ pathname: '/onboarding/mission', params: { id } });
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell step={7} title="Sa boutique" subtitle={`Les récompenses que ${child?.firstName || 'votre enfant'} pourra acheter avec ses étoiles. Il les verra comme la boutique de Tiloo.`} footer={<PButton label="Continuer" onPress={next} loading={busy} />}>
      <Card padded={false}>
        <Text style={[pt.semi, { padding: 14, paddingBottom: 6 }]}>Suggestions</Text>
        {items.map((r, i) => (
          <View key={r.title} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.ligne }}>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: r.on }} onPress={() => update(i, { on: !r.on })} style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: r.on ? C.nuit : C.ligne, backgroundColor: r.on ? C.nuit : '#fff', alignItems: 'center', justifyContent: 'center' }}>
              {r.on ? <Icon name="check" size={14} color="#fff" stroke={3} /> : null}
            </Pressable>
            <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: TINT[r.color] || C.brume, alignItems: 'center', justifyContent: 'center' }}><Icon name={rewardIcon(r.icon)} size={18} /></View>
            <Text style={[pt.semi, { flex: 1 }]}>{r.title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: C.ligne, borderRadius: 10, paddingHorizontal: 8 }}>
              <Icon name="star" size={14} color={C.citronDark} />
              <TextInput value={String(r.cost)} onChangeText={(t) => update(i, { cost: Number(t.replace(/\D/g, '')) || 0 })} keyboardType="number-pad" style={{ width: 44, minHeight: 34, fontFamily: F.pBold, fontSize: 14, color: C.nuit }} />
            </View>
          </View>
        ))}
      </Card>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput value={custom} onChangeText={setCustom} placeholder="Ajouter ma récompense" placeholderTextColor={C.info} style={{ flex: 1, minHeight: 44, fontFamily: F.pSemi, fontSize: 14, color: C.nuit }} />
        {custom.trim() ? <PButton small label="Ajouter" onPress={() => { setItems([...items, { title: custom.trim(), cost: 100, icon: 'gift', color: '#FFC933', type: 'objet', on: true }]); setCustom(''); }} /> : null}
      </View>
      <Text style={pt.muted}>{child?.firstName || 'Votre enfant'} gagne des étoiles avec ses missions et ses bonnes réponses aux jeux scolaires.</Text>
      <ErrorText text={err} />
    </Shell>
  );
}
