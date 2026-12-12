import { router } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import Avatar from '@/components/Avatar';
import { PremiumTag } from '@/components/parent/Premium';
import { Card, PHeader, PScreen, pt, Row, Section } from '@/components/parent/ui';
import { FeatureKey, useAccess } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';

// Réglages : par enfant (temps, protection, reels, jeux, localisation), famille, communauté et conseils, compte.
export default function Settings() {
  const { profile } = useAuth();
  const isParent = profile?.user?.role === 'parent';
  const kids = profile?.children || [];
  // Fonctions fermées par la formule : petite étiquette, la ligne reste ouverte (l'écran explique).
  const { can } = useAccess();
  const premium = (k: FeatureKey) => (can(k) ? undefined : <PremiumTag />);
  return (
    <PScreen header={<PHeader title="Réglages" back={false} />}>
      {isParent ? kids.map((c: any, k: number) => (
        <Section key={c._id} title={c.firstName} style={{ marginTop: k ? 22 : 4 }}>
          <Card padded={false}>
            <Row border={false} left={<Avatar avatar={c.avatar} size={40} ring={c.color} />} title={`${c.firstName} · ${c.age} ans · ${c.grade}`} subtitle="Tous ses réglages" onPress={() => router.push({ pathname: '/parent/child-settings/[id]', params: { id: c._id } })} />
            <Row icon="clock" iconColor={C.mandarineDark} iconBg={C.tintMandarine} title="Temps et horaires" subtitle="Durée par jour, plages, pause à distance" onPress={() => router.push({ pathname: '/parent/time/[id]', params: { id: c._id } })} />
            <Row icon="shield" title="Protection" subtitle="Filtre anti-lumière bleue, captures, reels par jour" onPress={() => router.push({ pathname: '/parent/protection', params: { child: c._id } })} />
            <Row icon="gamepad" iconColor={C.mentheDark} iconBg={C.tintMenthe} title="Barème des jeux" subtitle="Étoiles par bonne réponse, plafond par jour" onPress={() => router.push({ pathname: '/parent/games-scale', params: { child: c._id } })} />
            <Row icon="users" iconColor={C.lavandeDark} iconBg={C.tintLavande} title="Vidéos des amis" subtitle="Interrupteur général, validation automatique ami par ami" onPress={() => router.push({ pathname: '/parent/friend-videos/[id]', params: { id: c._id } })} />
            <Row icon="compass" iconColor={C.lagonDark} iconBg={C.tintLagon} title="Localisation" subtitle="Seulement si l’enfant a son propre téléphone" right={premium('location')} onPress={() => router.push({ pathname: '/parent/location/[id]', params: { id: c._id } })} />
          </Card>
        </Section>
      )) : (
        <Card style={{ marginTop: 4 }}><Text style={pt.body}>Vous êtes « {profile?.user?.relation} » : vous discutez et lancez des défis aux enfants, sans accès aux réglages.</Text></Card>
      )}
      <Section title="Au quotidien">
        <Card padded={false}>
          <Row border={false} icon="mail" iconColor={C.lavandeDark} iconBg={C.tintLavande} title="Message à mon enfant" subtitle="Tiloo le lira dans sa conversation" onPress={() => router.push('/parent/note-new')} />
          <Row icon="trophy" title="Défier mon enfant" subtitle="Trophées et surprise réelle facultative" right={premium('challenges')} onPress={() => router.push('/parent/challenge-new')} />
          <Row icon="bell" title="Alertes" subtitle="Urgent, à regarder, info" onPress={() => router.push('/parent/alerts')} />
          <Row icon="calendar" title="Résumés de la semaine" subtitle="Temps, étoiles, matières travaillées" onPress={() => kids[0] && router.push({ pathname: '/parent/weekly/[id]', params: { id: kids[0]._id } })} />
        </Card>
      </Section>
      <Section title="Communauté et conseils">
        <Card padded={false}>
          <Row border={false} icon="chat" title="Communauté de parents" subtitle="Cercles par thème" right={premium('community')} onPress={() => router.push('/parent/community')} />
          <Row icon="book" title="Conseils éducatifs" subtitle="Fiches courtes par âge" right={premium('community')} onPress={() => router.push('/parent/advice')} />
        </Card>
      </Section>
      <Section title="Famille et compte">
        <Card padded={false}>
          <Row border={false} icon="child" title="Enfants" subtitle="Profils, ajouter un enfant, passer la main" onPress={() => router.push('/parent/children')} />
          <Row icon="users" title="Famille" subtitle="Parents et proches invités" onPress={() => router.push('/parent/family')} />
          <Row icon="lock" title="Code parent" subtitle="Modifier le code à 4 chiffres" onPress={() => router.push('/onboarding/pin')} />
          <Row icon="settings" title="Compte et données" subtitle="Abonnement, export, suppression, aide" onPress={() => router.push('/parent/account')} />
          <Row icon="logout" title="Qui utilise Tiloo ?" onPress={() => router.replace('/who')} />
        </Card>
      </Section>
      <View style={{ height: 20 }} />
    </PScreen>
  );
}
