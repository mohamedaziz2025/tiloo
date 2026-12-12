import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Shell from '@/components/parent/Shell';
import { Card, ErrorText, Field, PButton, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';

// Rejoindre une famille : autre parent (mêmes droits) ou proche (discute et joue, sans réglages).
export default function Join() {
  const params = useLocalSearchParams<{ code?: string }>();
  const { join, adult } = useAuth();
  const [code, setCode] = useState(String(params.code || ''));
  const [invite, setInvite] = useState<any>(null);
  const [v, setV] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const check = async (c = code) => {
    setErr(null);
    try {
      setInvite(await adult.get(`/auth/invite/${c.trim().toUpperCase()}`));
    } catch (e: any) {
      setErr(e.message);
    }
  };
  useEffect(() => {
    if (params.code) check(String(params.code));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await join(code.trim().toUpperCase(), v.name, v.email.trim(), v.password);
      router.replace('/parent');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  if (!invite) {
    return (
      <Shell title="Rejoindre une famille" subtitle="Entrez le code reçu dans le lien d’invitation." footer={<PButton label="Vérifier le code" onPress={() => check()} disabled={code.length < 6} />}>
        <Field label="Code d’invitation" value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="AB12CD34" />
        <ErrorText text={err} />
      </Shell>
    );
  }
  return (
    <Shell title={`Bienvenue dans la ${invite.family}`} footer={<PButton label="Rejoindre la famille" onPress={submit} loading={busy} disabled={!v.name || !v.email || v.password.length < 6} />}>
      <Card>
        <Text style={pt.semi}>Rôle : {invite.role === 'parent' ? 'Parent' : invite.relation || 'Proche'}</Text>
        <Text style={pt.muted}>{invite.role === 'parent' ? 'Vous aurez les mêmes droits que l’autre parent.' : `Vous pourrez discuter et jouer avec ${invite.children.join(', ')}, sans accès aux réglages.`}</Text>
      </Card>
      <View style={{ gap: 12 }}>
        <Field label="Votre prénom" value={v.name} onChangeText={(t) => setV({ ...v, name: t })} />
        <Field label="E-mail" value={v.email} onChangeText={(t) => setV({ ...v, email: t })} keyboardType="email-address" autoCapitalize="none" />
        <Field label="Mot de passe" value={v.password} onChangeText={(t) => setV({ ...v, password: t })} secureTextEntry />
      </View>
      <ErrorText text={err} />
    </Shell>
  );
}
