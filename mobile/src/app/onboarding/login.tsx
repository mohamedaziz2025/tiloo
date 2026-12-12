import { router } from 'expo-router';
import React, { useState } from 'react';
import { Text } from 'react-native';
import Shell from '@/components/parent/Shell';
import { ErrorText, Field, PButton, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const p = await login(email.trim(), password);
      router.replace(!p.user.adultVerifiedAt ? '/onboarding/verify' : p.children.length ? '/who' : '/onboarding/child-profile');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell title="Bon retour !" subtitle="Connectez-vous à votre compte parent." footer={<PButton label="Se connecter" onPress={submit} loading={busy} disabled={!email || !password} />}>
      <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="vous@exemple.fr" />
      <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" placeholder="••••••" onSubmitEditing={submit} />
      <ErrorText text={err} />
      <Text style={pt.muted}>Compte de démonstration : demo@tiloo.app · tiloo123 (code parent 1234)</Text>
    </Shell>
  );
}
