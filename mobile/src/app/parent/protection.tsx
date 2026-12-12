import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Icon from '@/components/Icon';
import { ReelCapHint } from '@/components/parent/Premium';
import { Card, Loader, PHeader, PScreen, pt, Segmented, Stepper, ToggleRow } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 70 · Protection : filtre anti-lumière bleue, captures d'écran, partage, vidéos des amis, quota de reels.
export default function Protection() {
  const { child } = useLocalSearchParams<{ child: string }>();
  const { adult } = useAuth();
  const { data } = useApi<any>(adult, `/children/${child}`);
  const [s, setS] = useState<any>(null);
  useEffect(() => {
    if (data?.settings) setS(data.settings);
  }, [data]);
  if (!s) return <PScreen header={<PHeader title="Protection" />}><Loader /></PScreen>;
  const save = async (patch: any) => {
    setS({ ...s, ...patch });
    await adult.put(`/children/${child}/settings`, patch).catch(() => {});
  };
  const blue = s.blueLight || 'evening';
  return (
    <PScreen header={<PHeader title="Protection" subtitle={data.firstName} />}>
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="moon" size={18} />
          <Text style={pt.semi}>Filtre anti-lumière bleue</Text>
        </View>
        <Segmented value={blue} onChange={(v) => save({ blueLight: v })} options={[{ value: 'never', label: 'Jamais' }, { value: 'evening', label: 'Le soir' }, { value: 'always', label: 'Toujours' }]} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, height: 64, borderRadius: 12, backgroundColor: blue === 'always' ? '#FCEBD5' : C.coton, borderWidth: 1, borderColor: C.ligne, justifyContent: 'flex-end', padding: 8 }}>
            <Text style={[pt.muted, { fontSize: 11 }]}>Journée</Text>
          </View>
          <View style={{ flex: 1, height: 64, borderRadius: 12, backgroundColor: blue === 'never' ? C.coton : '#FBE0C2', borderWidth: 1, borderColor: blue === 'never' ? C.ligne : '#F5C58F', justifyContent: 'flex-end', padding: 8 }}>
            <Text style={[pt.muted, { fontSize: 11, color: blue === 'never' ? C.muted : C.watch }]}>Après 19 h</Text>
          </View>
        </View>
        <Text style={pt.muted}>{blue === 'never' ? 'Aucune teinte chaude.' : blue === 'always' ? 'Teinte légère toute la journée, plus chaude à partir de 21 h.' : 'S’active automatiquement de 19 h à 7 h, plus chaude à partir de 21 h.'} Pour tout l’appareil, activez aussi Night Shift (iPhone) ou le mode confort visuel (Android).</Text>
      </Card>

      <Card padded={false} style={{ marginTop: 14 }}>
        <Text style={[pt.semi, { padding: 14, paddingBottom: 4 }]}>Rien ne sort de Tiloo</Text>
        <ToggleRow title="Bloquer les captures d’écran" subtitle="Sur les reels et photos des amis. Blocage total sur Android ; sur iPhone, contenu masqué pendant un enregistrement." value={s.blockScreenshots !== false} onChange={(v) => save({ blockScreenshots: v })} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: C.ligne }}>
          <View style={{ flex: 1 }}>
            <Text style={pt.semi}>Partage et téléchargement</Text>
            <Text style={pt.muted}>Impossibles sur tous les reels</Text>
          </View>
          <Icon name="lock" size={18} color={C.muted} />
        </View>
        <ToggleRow title="Vidéos des amis" subtitle="Avec votre validation, vidéo par vidéo" value={s.friendVideos !== false} onChange={(v) => save({ friendVideos: v })} />
        <ToggleRow title="Création de vidéos" subtitle="Le bouton « + » des reels ; chaque vidéo passe par vous avant l’envoi" value={s.creation?.enabled !== false} onChange={(v) => save({ creation: { ...(s.creation || {}), enabled: v } })} />
      </Card>

      <Card style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={pt.semi}>Reels par jour</Text>
          <Text style={pt.muted}>Puis « Tu as tout vu pour aujourd’hui »</Text>
        </View>
        <Stepper value={s.videoQuota || 15} onChange={(v) => save({ videoQuota: v })} step={5} min={5} max={40} />
      </Card>
      <ReelCapHint quota={s.videoQuota || 15} />
      <Text style={[pt.muted, { marginTop: 10, fontFamily: F.p }]}>Les changements s’appliquent tout de suite sur l’appareil de {data.firstName}.</Text>
    </PScreen>
  );
}
