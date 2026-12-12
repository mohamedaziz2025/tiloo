import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import Avatar from '@/components/Avatar';
import { Card, confirmAction, Empty, Loader, PButton, PHeader, PScreen, pt, Tag } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 66 · Contacts de l'enfant : liste avec date d'ajout ; retirer ou bloquer.
export default function Contacts() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult, profile } = useAuth();
  const { data, reload } = useApi<any[]>(adult, `/children/${id}/contacts`);
  const child = profile?.children?.find((c: any) => c._id === id);
  const act = (f: any, block: boolean) =>
    confirmAction(block ? `Bloquer ${f.child.firstName} ?` : `Retirer ${f.child.firstName} ?`, block ? `${child?.firstName} ne pourra plus lui écrire ni voir ses vidéos.` : 'Le contact disparaît de la liste d’amis.', async () => {
      await adult.del(`/children/${id}/contacts/${f.id}${block ? '?block=1' : ''}`);
      reload();
    }, block ? 'Bloquer' : 'Retirer', true);
  return (
    <PScreen header={<PHeader title={`Contacts de ${child?.firstName || ''}`} />}>
      {!data ? <Loader /> : data.length === 0 ? <Empty icon="users" title="Aucun contact" text="Votre enfant ajoute un ami avec un code échangé en vrai ; vous recevez la demande." /> : (
        <View style={{ gap: 10 }}>
          {data.map((f) => (
            <Card key={f.id} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Avatar avatar={f.child.avatar} size={48} />
                <View style={{ flex: 1 }}>
                  <Text style={pt.h3}>{f.child.firstName}</Text>
                  <Text style={pt.muted}>Parent : {f.parentName || '—'} · ajouté le {new Date(f.since).toLocaleDateString('fr-FR')}</Text>
                </View>
                {f.status === 'blocked' ? <Tag label="Bloqué" color={C.urgent} bg={C.urgentBg} /> : null}
              </View>
              {f.status !== 'blocked' ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <PButton small style={{ flex: 1 }} variant="secondary" label="Retirer" onPress={() => act(f, false)} />
                  <PButton small style={{ flex: 1 }} variant="danger" label="Bloquer" onPress={() => act(f, true)} />
                </View>
              ) : null}
            </Card>
          ))}
        </View>
      )}
    </PScreen>
  );
}
