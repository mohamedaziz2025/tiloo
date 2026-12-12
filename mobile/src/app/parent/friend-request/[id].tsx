import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Avatar from '@/components/Avatar';
import { Card, Loader, PButton, PHeader, PScreen, pt, Tag } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 65 · Demande d'ami : avatar et prénom de l'enfant, nom du parent, amis en commun. Accepter ou Refuser.
export default function FriendRequest() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult } = useAuth();
  const { data } = useApi<any[]>(adult, '/friends/requests');
  const [busy, setBusy] = useState<string | null>(null);
  const r = data?.find((x) => x.id === id);
  if (!data) return <PScreen header={<PHeader title="Demande d’ami" />}><Loader /></PScreen>;
  if (!r) return <PScreen header={<PHeader title="Demande d’ami" />}><Text style={pt.body}>Cette demande a déjà été traitée.</Text></PScreen>;
  const decide = async (accept: boolean) => {
    setBusy(accept ? 'yes' : 'no');
    await adult.post(`/friends/requests/${id}`, { accept }).catch(() => {});
    router.back();
  };
  return (
    <PScreen header={<PHeader title="Demande d’ami" />}>
      <Card style={{ alignItems: 'center', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Avatar avatar={r.child.avatar} size={72} ring={r.child.color} />
          <Text style={pt.h2}>+</Text>
          <Avatar avatar={r.other.avatar} size={72} />
        </View>
        <Text style={[pt.h2, { textAlign: 'center' }]}>{r.other.firstName} veut être ami avec {r.child.firstName}</Text>
        <Text style={pt.body}>{r.other.age ? `${r.other.age} ans · ` : ''}Parent : {r.otherParent}</Text>
        {r.otherAccepted ? <Tag label={`${r.otherParent} a déjà accepté`} icon="check" color={C.ok} bg={C.okBg} /> : <Tag label={`En attente aussi de ${r.otherParent}`} color={C.watch} bg={C.watchBg} />}
      </Card>
      <Card style={{ marginTop: 12 }}>
        <Text style={pt.semi}>Amis en commun</Text>
        <Text style={pt.muted}>{r.common.length ? r.common.join(', ') : 'Aucun pour le moment'}</Text>
      </Card>
      <Text style={[pt.muted, { marginTop: 12 }]}>Les enfants s’ajoutent uniquement avec un code échangé en vrai. L’amitié n’existe que si les deux parents acceptent, et vous pouvez retirer ce contact à tout moment.</Text>
      <View style={{ gap: 10, marginTop: 16 }}>
        <PButton label="Accepter" icon="check" loading={busy === 'yes'} onPress={() => decide(true)} />
        <PButton variant="danger" label="Refuser" loading={busy === 'no'} onPress={() => decide(false)} />
      </View>
    </PScreen>
  );
}
