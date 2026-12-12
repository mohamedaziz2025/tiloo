import { router } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import Avatar from '@/components/Avatar';
import { Card, Loader, PButton, PHeader, PScreen, pt, Row } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// Enfants : un compte parent gère plusieurs profils enfants.
export default function ChildrenTab() {
  const { adult, enterChild } = useAuth();
  const { data } = useApi<any[]>(adult, '/children');
  return (
    <PScreen header={<PHeader title="Enfants"  />}>
      {!data ? <Loader /> : (
        <View style={{ gap: 14 }}>
          {data.map((c) => (
            <Card key={c._id} padded={false}>
              <Row
                border={false}
                left={<Avatar avatar={c.avatar} size={52} ring={c.color} />}
                title={`${c.firstName} · ${c.age} ans`}
                subtitle={`${c.grade} · ${c.stars} étoiles · série de ${c.streak?.count || 0} jours`}
                onPress={() => router.push({ pathname: '/parent/child/[id]', params: { id: c._id } })}
              />
              <Row icon="sliders" title="Réglages" subtitle="Temps, contenus, création, messagerie" onPress={() => router.push({ pathname: '/parent/child-settings/[id]', params: { id: c._id } })} />
              <Row icon="messages" title="Conversations" onPress={() => router.push({ pathname: '/parent/child/[id]', params: { id: c._id, tab: 'friends' } })} />
              <Row icon="calendar" title="Résumé de la semaine" onPress={() => router.push({ pathname: '/parent/weekly/[id]', params: { id: c._id } })} />
              <Row icon="lock" iconColor={C.mandarineDark} iconBg={C.tintMandarine} title={`Passer la main à ${c.firstName}`} subtitle="Ouvre l’espace enfant sur cet appareil" onPress={async () => { const me = await enterChild(c._id); router.replace(!me.metTilooAt ? '/kid-setup/meet' : '/child'); }} />
            </Card>
          ))}
          <PButton icon="plus" variant="secondary" label="Ajouter un enfant" onPress={() => router.push('/onboarding/child-profile')} />
          <Text style={[pt.muted, { textAlign: 'center' }]}>Formule gratuite : 1 enfant · Famille : jusqu’à 4 enfants.</Text>
        </View>
      )}
    </PScreen>
  );
}
