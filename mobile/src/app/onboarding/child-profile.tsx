import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import Icon from '@/components/Icon';
import { handlePremium, showPlans } from '@/components/parent/Premium';
import Shell from '@/components/parent/Shell';
import { ErrorText, Field, PButton, pt } from '@/components/parent/ui';
import { limitLabel, useAccess } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { C, CHILD_COLORS, F } from '@/lib/theme';

const GRADES = ['CE2', 'CM1', 'CM2', '6e', '5e', '4e', '3e'];
const gradeFor = (age: number) => GRADES[Math.min(6, Math.max(0, age - 8))];

// 5 · Profil de l'enfant : prénom, date de naissance, classe du CE2 à la 3e (la classe règle le niveau des jeux).
export default function ChildProfile() {
  const { adult, refreshProfile, profile } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [dd, setDd] = useState('');
  const [mm, setMm] = useState('');
  const [yy, setYy] = useState('');
  const [grade, setGrade] = useState<string | null>(null);
  const [added, setAdded] = useState<any[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const date = dd && mm && yy.length === 4 ? new Date(Number(yy), Number(mm) - 1, Number(dd)) : null;
  const age = date && !Number.isNaN(date.getTime()) ? Math.floor((Date.now() - date.getTime()) / (365.25 * 86400000)) : null;
  const g = grade || (age ? gradeFor(age) : null);
  const valid = firstName.trim() && age !== null && age >= 7 && age <= 15 && g;
  // Place pour un enfant de plus après celui-ci ? (limite de la formule)
  const { limit, summary } = useAccess();
  const max = limit('maxChildren');
  const room = max === null || (profile?.children?.length || 0) + added.length + 1 < max;
  const save = async () => {
    const count = (profile?.children?.length || 0) + added.length;
    const child = await adult.post('/children', { firstName: firstName.trim(), birthDate: date!.toISOString(), grade: g, color: CHILD_COLORS[count % CHILD_COLORS.length] });
    return child;
  };
  const another = async () => {
    setBusy(true);
    setErr(null);
    try {
      const c = await save();
      setAdded([...added, c]);
      setFirstName('');
      setDd('');
      setMm('');
      setYy('');
      setGrade(null);
    } catch (e: any) {
      if (!handlePremium(e)) setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const first = valid ? await save() : added[0];
      await refreshProfile();
      router.replace({ pathname: '/onboarding/sources', params: { id: (added[0] || first)._id } });
    } catch (e: any) {
      if (!handlePremium(e)) setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const box = { minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: C.ligne, backgroundColor: '#fff', fontFamily: F.p, fontSize: 16, color: C.nuit, textAlign: 'center' as const };
  return (
    <Shell step={4} back={!!profile?.children?.length} title="Votre enfant" subtitle="Sa classe règle le niveau des jeux scolaires." footer={<PButton label="Continuer" onPress={submit} disabled={!valid && !added.length} loading={busy} />}>
      {added.length ? <Text style={[pt.muted, { color: C.ok }]}>✓ {added.map((c) => c.firstName).join(', ')} ajouté{added.length > 1 ? 's' : ''}</Text> : null}
      <Field label="Prénom" value={firstName} onChangeText={setFirstName} placeholder="Léa" autoCapitalize="words" />
      <Text style={[pt.semi, { fontSize: 14 }]}>Date de naissance</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="clock" size={18} color={C.muted} />
        <TextInput value={dd} onChangeText={(t) => setDd(t.replace(/\D/g, '').slice(0, 2))} placeholder="JJ" keyboardType="number-pad" style={[box, { width: 60 }]} placeholderTextColor="#9AA0B4" />
        <Text style={pt.muted}>/</Text>
        <TextInput value={mm} onChangeText={(t) => setMm(t.replace(/\D/g, '').slice(0, 2))} placeholder="MM" keyboardType="number-pad" style={[box, { width: 60 }]} placeholderTextColor="#9AA0B4" />
        <Text style={pt.muted}>/</Text>
        <TextInput value={yy} onChangeText={(t) => setYy(t.replace(/\D/g, '').slice(0, 4))} placeholder="AAAA" keyboardType="number-pad" style={[box, { width: 86 }]} placeholderTextColor="#9AA0B4" />
        {age !== null ? <Text style={pt.muted}>{age} ans</Text> : null}
      </View>
      {age !== null && (age < 7 || age > 15) ? <Text style={[pt.muted, { color: C.urgentText }]}>Tiloo est fait pour les 8-14 ans.</Text> : null}
      <Text style={[pt.semi, { fontSize: 14 }]}>Classe</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {GRADES.map((x) => (
          <Pressable key={x} onPress={() => setGrade(x)} style={{ minWidth: 62, minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderWidth: g === x ? 2 : 1, borderColor: g === x ? C.nuit : C.ligne }}>
            <Text style={{ fontFamily: F.pSemi, color: C.nuit }}>{x}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.tintCitron, borderRadius: 12, padding: 12 }}>
        <Icon name="shieldCheck" size={18} color={C.citronDark} />
        <Text style={[pt.body, { flex: 1, fontSize: 13 }]}>Seul le prénom est demandé. Jamais le nom de famille ni l’école.</Text>
      </View>
      {room ? (
        <Pressable disabled={!valid || busy} onPress={another} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, opacity: valid ? 1 : 0.5 }}>
          <Icon name="plus" size={16} color={C.info} />
          <Text style={{ fontFamily: F.pSemi, fontSize: 14, color: C.info }}>Ajouter un autre enfant</Text>
        </Pressable>
      ) : (
        <Pressable onPress={showPlans} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="lock" size={16} color={C.muted} />
          <Text style={[pt.muted, { flex: 1 }]}>Formule {summary?.plan.name} : {limitLabel(max, 'enfant(s)')} au maximum. <Text style={{ fontFamily: F.pSemi, color: C.info }}>Voir les formules</Text></Text>
        </Pressable>
      )}
      <ErrorText text={err} />
    </Shell>
  );
}
