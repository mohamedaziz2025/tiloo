import { router } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Shell from '@/components/parent/Shell';
import { ErrorText, Field, notify, PButton, pt } from '@/components/parent/ui';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';

// 3 · Compte parent : un champ par étape, clavier adapté.
const STEPS = [
  { key: 'name', label: 'Votre prénom', placeholder: 'Samir', keyboard: 'default', auto: 'given-name', title: 'Comment vous appelez-vous ?' },
  { key: 'email', label: 'Votre e-mail', placeholder: 'vous@exemple.fr', keyboard: 'email-address', auto: 'email', title: 'Votre adresse e-mail' },
  { key: 'password', label: 'Mot de passe (6 caractères minimum)', placeholder: '••••••', keyboard: 'default', auto: 'new-password', title: 'Choisissez un mot de passe' },
] as const;

export default function Account() {
  const { register } = useAuth();
  const [step, setStep] = useState(-1);
  const [v, setV] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (step === -1) {
    return (
      <Shell step={1} title="Créer votre compte parent" subtitle="C’est vous qui installez Tiloo et réglez tout. Votre enfant n’a pas besoin d’e-mail.">
        <View style={{ gap: 10, marginTop: 8 }}>
          <PButton icon="mail" label="Continuer avec mon e-mail" onPress={() => setStep(0)} />
          <PButton variant="secondary" label="Continuer avec Apple" onPress={() => notify('Bientôt disponible', 'La connexion Apple sera activée avec la publication sur l’App Store. Utilisez votre e-mail pour le moment.')} />
          <PButton variant="secondary" label="Continuer avec Google" onPress={() => notify('Bientôt disponible', 'La connexion Google sera activée avec la publication sur Google Play. Utilisez votre e-mail pour le moment.')} />
        </View>
        <Text style={[pt.muted, { marginTop: 8 }]}>Vos données sont hébergées en Europe. Aucune publicité, jamais.</Text>
      </Shell>
    );
  }
  const s = STEPS[step];
  const value = (v as any)[s.key];
  const valid = s.key === 'email' ? /\S+@\S+\.\S+/.test(value) : s.key === 'password' ? value.length >= 6 : value.trim().length > 0;
  const next = async () => {
    if (!valid) return;
    if (step < STEPS.length - 1) return setStep(step + 1);
    setBusy(true);
    setErr(null);
    try {
      await register(v.name.trim(), v.email.trim(), v.password);
      router.replace('/onboarding/verify');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell step={1} title={s.title} footer={<PButton label={step < 2 ? 'Continuer' : 'Créer mon compte'} onPress={next} disabled={!valid} loading={busy} />}>
      <Field
        label={s.label}
        placeholder={s.placeholder}
        value={value}
        autoFocus
        keyboardType={s.keyboard as any}
        autoCapitalize={s.key === 'name' ? 'words' : 'none'}
        autoComplete={s.auto as any}
        secureTextEntry={s.key === 'password'}
        onChangeText={(t) => setV({ ...v, [s.key]: t })}
        onSubmitEditing={next}
        returnKeyType="next"
      />
      <ErrorText text={err} />
      <Text style={[pt.muted, { color: C.muted }]}>Étape {step + 1} sur 3</Text>
    </Shell>
  );
}
