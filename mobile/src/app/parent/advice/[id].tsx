import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { Card, Loader, PButton, PHeader, PScreen, pt, Tag } from '@/components/parent/ui';
import { PremiumGate } from '@/components/parent/Premium';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// Réservé aux formules qui incluent les conseils d’experts.
export default function AdviceSheet() {
  return <PremiumGate feature="community" title="Conseil"><AdviceSheetContent /></PremiumGate>;
}

// 78 · Fiche conseil : contenu court, auteur et métier, activité à faire ensemble. Enregistrer pour plus tard.
function AdviceSheetContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult } = useAuth();
  const { data: a, setData } = useApi<any>(adult, `/advice/${id}`);
  if (!a) return <PScreen header={<PHeader title="Conseil" />}><Loader /></PScreen>;
  const save = async () => {
    const r = await adult.post(`/advice/${id}/save`);
    setData({ ...a, saved: r.saved });
  };
  return (
    <PScreen header={<PHeader title={a.category} right={<PButton small variant={a.saved ? 'success' : 'secondary'} icon="bookmark" label={a.saved ? 'Enregistré' : 'Enregistrer'} onPress={save} />} />}>
      <View style={{ height: 120, borderRadius: 16, backgroundColor: a.color || C.lagon, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={a.icon || 'book'} size={48} />
      </View>
      <Text style={[pt.h1, { marginTop: 16 }]}>{a.title}</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
        <Tag label={`${a.minutes} min de lecture`} color={C.muted} bg="#fff" />
        <Tag label={`${a.ageMin}-${a.ageMax} ans`} color={C.muted} bg="#fff" />
      </View>
      <Text style={[pt.body, { marginTop: 14, fontSize: 16 }]}>{a.summary}</Text>
      <View style={{ gap: 10, marginTop: 14 }}>
        {(a.body || []).map((b: string, i: number) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.mandarine, marginTop: 8 }} />
            <Text style={[pt.body, { flex: 1 }]}>{b}</Text>
          </View>
        ))}
      </View>
      {a.activity ? (
        <Card style={{ marginTop: 16, backgroundColor: C.tintMenthe, gap: 6 }}>
          <Text style={[pt.label, { color: C.mentheDark }]}>À faire ensemble, sans écran</Text>
          <Text style={pt.semi}>{a.activity}</Text>
        </Card>
      ) : null}
      <Card style={{ marginTop: 12, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Icon name="award" color={C.ok} />
        <Text style={[pt.muted, { flex: 1 }]}>Écrit ou relu par {a.author}, {a.profession.toLowerCase()}.</Text>
      </Card>
    </PScreen>
  );
}
