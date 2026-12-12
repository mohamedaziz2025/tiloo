import { router } from 'expo-router';
import React from 'react';
import { Platform, StyleProp, Text, View, ViewStyle } from 'react-native';
import { FeatureKey, isPremiumError, useAccess } from '@/lib/access';
import { C } from '@/lib/theme';
import Icon from '../Icon';
import { Card, confirmAction, PButton, PHeader, PScreen, pt, Tag } from './ui';

const TEXT: Partial<Record<FeatureKey, string>> = {
  community: 'Les cercles de parents et les conseils d’experts font partie des formules Premium : échangez avec d’autres parents et retrouvez des fiches courtes par âge.',
  location: 'La localisation et les zones (maison, école, club) font partie des formules Premium, avec l’alerte à l’arrivée et le bouton « Faire sonner ».',
  challenges: 'Les défis font partie des formules Premium : lancez un défi à votre enfant dans sa conversation familiale, avec des trophées en jeu.',
};

export const showPlans = () => router.push('/parent/account');

// Fenêtre « Fonction Premium » : message du serveur (ou de l'écran) et accès direct aux formules.
export function premiumDialog(message: string) {
  // Sur le web, window.confirm n'affiche que OK / Annuler : la question rend le choix clair.
  confirmAction('Fonction Premium', Platform.OS === 'web' ? `${message}\n\nVoir les formules ?` : message, showPlans, 'Voir les formules');
}

// Dans un catch : affiche la fenêtre pour une réponse 402 et renvoie true ; sinon false (erreur à afficher par l'écran).
export function handlePremium(e: unknown) {
  if (!isPremiumError(e)) return false;
  premiumDialog(e.message);
  return true;
}

export function PremiumTag() {
  return <Tag label="Premium" icon="lock" color={C.lavandeDark} bg={C.tintLavande} />;
}

// Sous le quota de reels : la formule plafonne parfois le réglage du parent (simple information).
export function ReelCapHint({ quota }: { quota: number }) {
  const cap = useAccess().limit('dailyReels');
  if (cap === null || cap >= quota) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
      <Icon name="info" size={16} color={C.muted} />
      <Text style={[pt.muted, { flex: 1 }]}>Votre formule limite à {cap} reels par jour.</Text>
    </View>
  );
}

// Encart affiché à la place d'une fonction fermée par la formule.
export function PremiumNotice({ feature, text, style }: { feature?: FeatureKey; text?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Card style={[{ alignItems: 'center', gap: 10, paddingVertical: 24 }, style]}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.tintLavande, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="lock" color={C.lavandeDark} />
      </View>
      <Text style={[pt.h3, { textAlign: 'center' }]}>Fonction Premium</Text>
      <Text style={[pt.muted, { textAlign: 'center' }]}>{text || (feature && TEXT[feature]) || 'Cette fonction fait partie des formules Premium.'}</Text>
      <PButton label="Voir les formules" onPress={showPlans} style={{ alignSelf: 'stretch', marginTop: 6 }} />
    </Card>
  );
}

// Écran entier réservé à une formule : l'encart remplace le contenu, sans appel à l'API.
export function PremiumGate({ feature, title, children }: { feature: FeatureKey; title: string; children: React.ReactNode }) {
  const { can } = useAccess();
  if (can(feature)) return <>{children}</>;
  return (
    <PScreen header={<PHeader title={title} />}>
      <PremiumNotice feature={feature} />
    </PScreen>
  );
}
