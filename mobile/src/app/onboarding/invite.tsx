import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Share, Text, View } from 'react-native';
import Shell from '@/components/parent/Shell';
import { Card, PButton, pt, Segmented } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C, F } from '@/lib/theme';

// 9 · Inviter l'autre parent (mêmes droits) — ou un proche depuis l'écran Famille.
export default function Invite() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { adult } = useAuth();
  const [role, setRole] = useState<'parent' | 'relative'>('parent');
  const [invite, setInvite] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const create = async () => setInvite(await adult.post('/family/invites', { role, relation: role === 'parent' ? 'Parent' : 'Proche' }));
  const message = invite ? `Rejoins notre famille sur Tiloo : ouvre l’appli, choisis « J’ai une invitation » et entre le code ${invite.code}. (${invite.link})` : '';
  const next = () => (id ? router.replace({ pathname: '/onboarding/handoff', params: { id } }) : router.back());
  return (
    <Shell step={11} title="Inviter l’autre parent" subtitle="Les deux parents ont les mêmes droits : valider, régler, être alertés." footer={<PButton variant={invite ? 'primary' : 'secondary'} label={invite ? 'Continuer' : 'Plus tard'} onPress={next} />}>
      <Segmented value={role} onChange={(v) => { setRole(v); setInvite(null); }} options={[{ value: 'parent', label: 'Parent' }, { value: 'relative', label: 'Proche' }]} />
      {!invite ? (
        <PButton icon="share" label="Créer un lien d’invitation" onPress={create} />
      ) : (
        <Card style={{ gap: 12, alignItems: 'center' }}>
          <Text style={pt.muted}>Code d’invitation</Text>
          <Text style={{ fontFamily: F.pBold, fontSize: 32, letterSpacing: 4, color: C.nuit }}>{invite.code}</Text>
          <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
            <PButton style={{ flex: 1 }} variant="secondary" icon="copy" label={copied ? 'Copié' : 'Copier'} onPress={async () => { await Clipboard.setStringAsync(message); setCopied(true); }} />
            <PButton style={{ flex: 1 }} icon="share" label="Partager" onPress={() => Share.share({ message })} />
          </View>
        </Card>
      )}
    </Shell>
  );
}
