import { router } from 'expo-router';
import React, { useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import Shell from '@/components/parent/Shell';
import { Card, PButton, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';

// 5 · Charte et données : 5 engagements illustrés, lisible en 30 secondes.
const PROMISES = [
  { icon: 'lock', color: C.lavande, title: 'Rien n’est public', text: 'Pas de recherche de profils, pas d’inconnus, pas d’abonnés.' },
  { icon: 'users', color: C.lagon, title: 'Vous validez chaque contact', text: 'Une amitié n’existe que si les deux parents acceptent.' },
  { icon: 'shieldCheck', color: C.menthe, title: 'Tout est vérifié', text: 'Chaque vidéo passe par une analyse automatique puis par vous.' },
  { icon: 'moon', color: C.citron, title: 'Le temps est limité', text: 'La fin de session est douce, jamais de coupure brutale.' },
  { icon: 'heart', color: C.mandarine, title: 'Zéro publicité', text: 'Aucune pub ciblée, aucun like public, aucune vente de données.' },
];

const FULL = [
  'Données collectées : prénom, année de naissance et classe de l’enfant ; e-mail et prénom du parent. Pas de géolocalisation, pas de carnet d’adresses.',
  'Hébergement en Europe. Suppression du compte et de toutes les données en deux étapes, depuis Réglages › Compte et données.',
  'Les photos de missions sont visibles du seul parent et supprimées après validation.',
  'Les messages sont analysés automatiquement (informations personnelles, rendez-vous, insultes, détresse). Les parents peuvent lire les conversations de leur enfant.',
  'Les vidéos publiées ne sont visibles que des amis choisis, jamais en dehors de Tiloo, sans téléchargement possible.',
  'Aucune publicité ciblée, aucun profilage commercial des enfants.',
];

export default function Charter() {
  const { adult, refreshProfile, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const accept = async () => {
    setBusy(true);
    await adult.post('/auth/charter').catch(() => {});
    const p = await refreshProfile();
    setBusy(false);
    router.replace(p?.children?.length ? '/who' : '/onboarding/child-profile');
  };
  return (
    <Shell step={3} back={false} title="Nos 5 engagements" subtitle="La sécurité est le produit. Voici ce que Tiloo vous promet." footer={<><PButton label="J’accepte la charte" onPress={accept} loading={busy} /><PButton variant="ghost" label="Lire le texte complet" onPress={() => setOpen(true)} /></>}>
      {PROMISES.map((p) => (
        <Card key={p.title} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: p.color, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={p.icon} color={C.nuit} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={pt.h3}>{p.title}</Text>
            <Text style={pt.muted}>{p.text}</Text>
          </View>
        </Card>
      ))}
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.brume }}>
          <ScrollView contentContainerStyle={{ padding: 24, gap: 14 }}>
            <Text style={pt.h1}>Charte et données</Text>
            {FULL.map((t, i) => (
              <Text key={i} style={pt.body}>{t}</Text>
            ))}
            <PButton label="Fermer" onPress={() => setOpen(false)} />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </Shell>
  );
}
