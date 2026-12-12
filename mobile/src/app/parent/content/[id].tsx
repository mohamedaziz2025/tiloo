import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { ReelCapHint } from '@/components/parent/Premium';
import { Card, Chip, Loader, PButton, PHeader, PScreen, pt, Section, Segmented, Stepper, ToggleRow } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';
import { useChildSettings } from '@/lib/useChildSettings';

const THEMES = [
  { key: 'sciences', label: 'Sciences' }, { key: 'espace', label: 'Espace' }, { key: 'animaux', label: 'Animaux' }, { key: 'histoire', label: 'Histoire' },
  { key: 'geographie', label: 'Géographie' }, { key: 'langues', label: 'Langues' }, { key: 'maths', label: 'Maths' }, { key: 'bricolage', label: 'Bricolage' },
  { key: 'sport', label: 'Sport' }, { key: 'cuisine', label: 'Cuisine' }, { key: 'nature', label: 'Nature' },
];

// 81 · Contenus et création : thèmes, quota de vidéos, durée max des vidéos, publications par jour ; retour aux recommandés en un appui.
export default function ContentSettings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { child, s, save, preset } = useChildSettings(id);
  const { adult } = useAuth();
  const [friendVideos, setFriendVideos] = React.useState<boolean | null>(null);
  if (!s) return <PScreen header={<PHeader title="Contenus et création" />}><Loader /></PScreen>;
  const blocked: string[] = s.blockedThemes || [];
  return (
    <PScreen header={<PHeader title="Contenus et création" subtitle={child.firstName} />}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={pt.semi}>Vidéos par jour</Text>
          <Text style={pt.muted}>Commun aux onglets Tiloo et Mes amis.</Text>
        </View>
        <Stepper value={s.videoQuota} min={3} max={40} onChange={(v) => save({ videoQuota: v })} />
      </Card>
      <ReelCapHint quota={s.videoQuota} />
      <Section title="Thèmes autorisés">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {THEMES.map((t) => {
            const on = !blocked.includes(t.key);
            return <Chip key={t.key} label={t.label} dot={on ? C.ok : C.urgent} selected={on} onPress={() => save({ blockedThemes: on ? [...blocked, t.key] : blocked.filter((x) => x !== t.key) })} />;
          })}
        </View>
        <Text style={[pt.muted, { marginTop: 6 }]}>Toutes les vidéos Tiloo sont vérifiées et étiquetées par âge et par thème.</Text>
      </Section>
      <Section title="Vidéos des amis">
        <Card padded={false}>
          <ToggleRow border={false} title="Onglet « Mes amis »" subtitle="Chaque vidéo d’ami passe par vous, sauf les amis en validation automatique." value={friendVideos ?? s.friendVideos !== false} onChange={async (v) => { setFriendVideos(v); await adult.put(`/videos/friends/${id}`, { enabled: v }); }} />
        </Card>
        <PButton style={{ marginTop: 8 }} small variant="ghost" label="Gérer les vidéos des amis" onPress={() => router.push({ pathname: '/parent/friend-videos/[id]', params: { id } })} />
      </Section>
      <Section title="Création de vidéos">
        <Card padded={false}>
          <ToggleRow border={false} title="Créer des vidéos" subtitle="Chaque vidéo passe par l’analyse automatique, puis par vous." value={s.creation.enabled} onChange={(v) => save({ creation: { enabled: v } })} />
          <View style={{ padding: 14, gap: 8, borderTopWidth: 1, borderTopColor: C.ligne }}>
            <Text style={pt.semi}>Durée maximale</Text>
            <Segmented value={s.creation.maxDuration} onChange={(v) => save({ creation: { maxDuration: v } })} options={[{ value: 15, label: '15 s' }, { value: 30, label: '30 s' }, { value: 60, label: '60 s' }]} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderTopWidth: 1, borderTopColor: C.ligne }}>
            <View><Text style={pt.semi}>Publications par jour</Text><Text style={pt.muted}>Les brouillons ne comptent pas.</Text></View>
            <Stepper value={s.creation.postsPerDay} min={1} max={10} onChange={(v) => save({ creation: { postsPerDay: v } })} />
          </View>
        </Card>
      </Section>
      <PButton style={{ marginTop: 18 }} variant="secondary" icon="refresh" label="Revenir aux réglages recommandés" onPress={() => preset()} />
    </PScreen>
  );
}
