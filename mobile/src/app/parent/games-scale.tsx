import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Card, Loader, PButton, PHeader, PScreen, pt, Stepper } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { useParent } from '@/lib/parentCtx';
import { useApi } from '@/lib/useApi';

// 62 · Barème des jeux : étoiles par bonne réponse et plafond par jour (les missions restent la source principale).
export default function GamesScale() {
  const { child } = useLocalSearchParams<{ child: string }>();
  const { adult } = useAuth();
  const { bump } = useParent();
  const { data } = useApi<any>(adult, `/children/${child}`);
  const [per, setPer] = useState(3);
  const [cap, setCap] = useState(60);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data?.settings?.games) {
      setPer(data.settings.games.starsPerAnswer ?? 3);
      setCap(data.settings.games.dailyCap ?? 60);
    }
  }, [data]);
  if (!data) return <PScreen header={<PHeader title="Barème des jeux" />}><Loader /></PScreen>;
  const save = async () => {
    setBusy(true);
    await adult.put(`/children/${child}/settings`, { games: { starsPerAnswer: per, dailyCap: cap } }).catch(() => {});
    bump();
    router.back();
  };
  return (
    <PScreen header={<PHeader title="Barème des jeux" subtitle={data.firstName} />} footer={<View style={{ padding: 20, paddingTop: 8 }}><PButton label="Enregistrer" loading={busy} onPress={save} /></View>}>
      <Card style={{ gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={pt.semi}>Étoiles par bonne réponse</Text>
            <Text style={pt.muted}>Dans tous les jeux scolaires</Text>
          </View>
          <Stepper value={per} onChange={setPer} min={1} max={10} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={pt.semi}>Plafond par jour</Text>
            <Text style={pt.muted}>Au-delà, {data.firstName} joue pour le plaisir</Text>
          </View>
          <Stepper value={cap} onChange={setCap} step={10} min={0} max={300} />
        </View>
      </Card>
      <Text style={[pt.muted, { marginTop: 12 }]}>Avec ce barème, {data.firstName} peut gagner jusqu’à {cap} étoiles par jour en jouant, soit environ {Math.ceil(cap / per)} bonnes réponses. Les missions restent la source principale d’étoiles.</Text>
    </PScreen>
  );
}
