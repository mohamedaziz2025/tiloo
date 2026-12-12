import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { PremiumTag } from '@/components/parent/Premium';
import { Card, confirmAction, Loader, PButton, PHeader, PScreen, pt, Row, Section, ToggleRow } from '@/components/parent/ui';
import { useAccess } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';
import { useChildSettings } from '@/lib/useChildSettings';

// Réglages de l'enfant : temps et horaires, protection, reels, jeux, messagerie. Chaque réglage expliqué en une phrase.
export default function ChildSettings() {
  const { id, onboarding } = useLocalSearchParams<{ id: string; onboarding?: string }>();
  const { adult, refreshProfile } = useAuth();
  const { child, s, save, preset } = useChildSettings(id);
  const { can } = useAccess();
  if (!child || !s) return <PScreen header={<PHeader title="Réglages" />}><Loader /></PScreen>;
  const m = s.messaging;
  return (
    <PScreen header={<PHeader title={`Réglages de ${child.firstName}`} subtitle={s.preset === 'custom' ? 'Personnalisés' : `Recommandés ${s.preset} ans`} />}>
      <Card padded={false}>
        <Row border={false} icon="clock" iconColor={C.mandarineDark} iconBg={C.tintMandarine} title="Temps et horaires" subtitle={`${s.dailyMinutes.week} min en semaine, ${s.dailyMinutes.weekend} le week-end · ${s.schedule.start.replace(':00', ' h')} – ${s.schedule.end.replace(':00', ' h')}`} onPress={() => router.push({ pathname: '/parent/time/[id]', params: { id } })} />
        <Row icon="shield" iconColor={C.nuit} iconBg={C.brume} title="Protection" subtitle={`Filtre lumière bleue : ${({ never: 'jamais', evening: 'le soir', always: 'toujours' } as any)[s.blueLight || 'evening']} · captures ${s.blockScreenshots === false ? 'autorisées' : 'bloquées'} · ${s.videoQuota} reels par jour`} onPress={() => router.push({ pathname: '/parent/protection', params: { child: id } })} />
        <Row icon="playCircle" iconColor={C.lagonDark} iconBg={C.tintLagon} title="Reels : sources et sélection" subtitle="Chaînes et liens, tri par swipe, reels validés" onPress={() => router.push({ pathname: '/parent/source-new', params: { child: id } })} />
        <Row icon="gamepad" iconColor={C.mentheDark} iconBg={C.tintMenthe} title="Barème des jeux" subtitle={`${s.games?.starsPerAnswer ?? 3} étoiles par bonne réponse, ${s.games?.dailyCap ?? 60} par jour maximum`} onPress={() => router.push({ pathname: '/parent/games-scale', params: { child: id } })} />
        <Row icon="video" iconColor={C.mandarineDark} iconBg={C.tintMandarine} title="Création de vidéos" subtitle={s.creation.enabled === false ? 'Désactivée' : `Vidéos de ${s.creation.maxDuration} s, ${s.creation.postsPerDay} par jour, validées par vous`} right={can('videoCreation') ? undefined : <PremiumTag />} onPress={() => router.push({ pathname: '/parent/content/[id]', params: { id } })} />
        <Row icon="users" iconColor={C.lavandeDark} iconBg={C.tintLavande} title="Vidéos des amis" subtitle={s.friendVideos === false ? 'Onglet « Mes amis » masqué' : 'Visibles après votre validation, sauf amis en validation automatique'} onPress={() => router.push({ pathname: '/parent/friend-videos/[id]', params: { id } })} />
        <Row icon="compass" iconColor={C.mentheDark} iconBg={C.tintMenthe} title="Localisation" subtitle={s.location?.enabled && s.location?.ownDevice ? 'Activée · zones et « Faire sonner »' : 'Désactivée · seulement si l’enfant a son propre téléphone'} right={can('location') ? undefined : <PremiumTag />} onPress={() => router.push({ pathname: '/parent/location/[id]', params: { id } })} />
      </Card>
      <Section title="Messagerie">
        <Card padded={false}>
          <ToggleRow border={false} title="Messagerie" subtitle="Discuter avec les amis validés et la famille." value={m.enabled} onChange={(v) => save({ messaging: { enabled: v } })} />
          <ToggleRow title="Clavier" subtitle="Écrire au clavier ; chaque message est analysé avant l’envoi." value={m.keyboard} onChange={(v) => save({ messaging: { keyboard: v } })} />
          <ToggleRow title="Messages vocaux" subtitle="Messages courts au micro." value={m.voice} onChange={(v) => save({ messaging: { voice: v } })} />
          <ToggleRow title="Photos" subtitle="Chaque photo passe par votre validation." value={m.photos} onChange={(v) => save({ messaging: { photos: v } })} />
          <ToggleRow title="Dessins" subtitle="Dessiner et envoyer un dessin." value={m.drawings} onChange={(v) => save({ messaging: { drawings: v } })} />
          <Row icon="moon" title="Horaires de la messagerie" subtitle={`Ouverte de ${m.start.replace(':00', ' h')} à ${m.end.replace(':00', ' h')}. Tiloo dort en dehors.`} onPress={() => router.push({ pathname: '/parent/time/[id]', params: { id } })} />
        </Card>
      </Section>
      <Section title="Confort">
        <Card padded={false}>
          <ToggleRow border={false} title="Sons" subtitle="Sons courts et doux dans l’espace enfant." value={s.sounds !== false} onChange={(v) => save({ sounds: v })} />
          <ToggleRow title="Réduire les animations" subtitle="Moins de mouvements à l’écran." value={!!s.reduceMotion} onChange={(v) => save({ reduceMotion: v })} />
        </Card>
      </Section>
      <View style={{ gap: 10, marginTop: 18 }}>
        <PButton variant="secondary" icon="refresh" label="Revenir aux réglages recommandés" onPress={() => preset()} />
        {onboarding ? <PButton label="Continuer" onPress={() => router.replace({ pathname: '/onboarding/pin', params: { id } })} /> : null}
        {!onboarding ? (
          <PButton variant="danger" icon="trash" label={`Supprimer le profil de ${child.firstName}`} onPress={() => confirmAction(`Supprimer ${child.firstName} ?`, 'Toutes ses données seront effacées. Cette action est définitive.', async () => { await adult.del(`/children/${id}`); await refreshProfile(); router.replace('/parent'); }, 'Supprimer', true)} />
        ) : null}
      </View>
      <Text style={[pt.muted, { marginTop: 10 }]}>Les changements s’appliquent tout de suite. Côté enfant, c’est toujours Tiloo qui annonce les limites.</Text>
    </PScreen>
  );
}
