import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Share, Text, View } from 'react-native';
import { AdultBadge } from '@/components/Avatar';
import { Card, confirmAction, Field, Loader, PButton, PHeader, PScreen, pt, Row, Section, Segmented, Tag } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 67 · Famille : proches invités et leur rôle (Parent, Proche). Un proche discute et joue, sans réglages.
export default function Family() {
  const { adult, profile } = useAuth();
  const { data, reload } = useApi<any>(adult, '/family');
  const [role, setRole] = useState<'parent' | 'relative'>('relative');
  const [relation, setRelation] = useState('Mamie');
  const [invite, setInvite] = useState<any>(null);
  const isParent = profile?.user?.role === 'parent';
  if (!data) return <PScreen header={<PHeader title="Famille" />}><Loader /></PScreen>;
  const create = async () => setInvite(await adult.post('/family/invites', { role, relation: role === 'parent' ? 'Parent' : relation }));
  const msg = invite ? `Rejoins la famille sur Tiloo ! Ouvre l’appli, choisis « J’ai une invitation » et entre le code ${invite.code}.` : '';
  return (
    <PScreen header={<PHeader title="Famille" subtitle={data.family.name} />}>
      <Card padded={false}>
        {data.members.map((m: any, i: number) => (
          <Row key={m._id} border={i > 0} left={<AdultBadge name={m.relation && m.relation !== 'Parent' ? m.relation : m.name} color={m.color} />} title={`${m.name}${m._id === profile?.user?._id ? ' (vous)' : ''}`} subtitle={m.relation}
            right={<View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Tag label={m.role === 'parent' ? 'Parent' : 'Proche'} color={m.role === 'parent' ? C.nuit : C.lavandeDark} bg={m.role === 'parent' ? C.brume : C.tintLavande} />
              {isParent && m._id !== profile?.user?._id ? <Text onPress={() => confirmAction('Retirer ce membre ?', `${m.name} n’aura plus accès à la famille.`, async () => { await adult.del(`/family/members/${m._id}`); reload(); }, 'Retirer', true)} style={{ fontFamily: F.pSemi, color: C.urgent, padding: 6 }}>Retirer</Text> : null}
            </View>} />
        ))}
      </Card>
      {isParent ? (
        <Section title="Inviter quelqu’un">
          <Card style={{ gap: 12 }}>
            <Segmented value={role} onChange={(v) => { setRole(v); setInvite(null); }} options={[{ value: 'relative', label: 'Proche' }, { value: 'parent', label: 'Parent' }]} />
            <Text style={pt.muted}>{role === 'parent' ? 'L’autre parent a les mêmes droits que vous.' : 'Grands-parents, oncles, tantes, cousins : ils discutent et jouent avec les enfants, sans accès aux réglages.'}</Text>
            {role === 'relative' ? <Field label="Lien avec les enfants" value={relation} onChangeText={setRelation} placeholder="Mamie, Tonton Yanis…" /> : null}
            {invite ? (
              <View style={{ alignItems: 'center', gap: 10 }}>
                <Text style={{ fontFamily: F.pBold, fontSize: 30, letterSpacing: 4, color: C.nuit }}>{invite.code}</Text>
                <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
                  <PButton small style={{ flex: 1 }} variant="secondary" icon="copy" label="Copier" onPress={() => Clipboard.setStringAsync(msg)} />
                  <PButton small style={{ flex: 1 }} icon="share" label="Partager" onPress={() => Share.share({ message: msg })} />
                </View>
              </View>
            ) : <PButton icon="share" label="Créer une invitation" onPress={create} />}
          </Card>
        </Section>
      ) : null}
    </PScreen>
  );
}
