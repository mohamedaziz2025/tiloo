import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { KidButton, KidHeader, SpeakText } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { tap } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { C, CHILD_COLORS, F } from '@/lib/theme';

const WORDS = ['comète', 'nova', 'pixel', 'volt', 'éclair', 'orbite', 'galaxie', 'turbo'];
const COLORS = [...CHILD_COLORS, '#1E2240', '#D92D3A'];

// 14 · Mon pseudo et ma couleur : pseudo proposé à partir du prénom, jamais de nom de famille.
export default function Pseudo() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { child, kid, setChild } = useAuth();
  const { gutter } = useLayout();
  const base = (child?.firstName || 'moi').toLowerCase();
  const ideas = useMemo(() => [...WORDS].sort(() => Math.random() - 0.5).slice(0, 4).map((w) => `${base}.${w}`), [base]);
  const [pseudo, setPseudo] = useState(child?.pseudo || ideas[0]);
  const [color, setColor] = useState(child?.color || CHILD_COLORS[0]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const me = await kid.patch('/child/me', { pseudo, color });
      setChild(me);
      if (edit) router.back();
      else router.replace('/kid-setup/rules');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.coton }}>
      <KidHeader title="Mon pseudo" />
      <ScrollView contentContainerStyle={{ padding: gutter, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Tiloo size={52} mood="curious" bounce={false} />
          <SpeakText style={{ flex: 1, fontFamily: F.kidBold, fontSize: 16, color: C.nuit }}>Choisis le nom que tes amis verront. Jamais ton nom de famille !</SpeakText>
        </View>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Avatar avatar={child?.avatar} size={110} ring={color} />
          <Text style={{ fontFamily: F.logo, fontSize: 26, color: C.nuit }}>{pseudo}</Text>
        </View>
        <TextInput value={pseudo} onChangeText={(t) => setPseudo(t.toLowerCase().replace(/\s/g, '.'))} maxLength={20} autoCapitalize="none" style={{ minHeight: 52, borderRadius: 18, borderWidth: 2, borderColor: C.nuit, backgroundColor: '#fff', paddingHorizontal: 16, fontFamily: F.kidBold, fontSize: 18, color: C.nuit }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ideas.map((p) => (
            <Pressable key={p} onPress={() => { tap(); setPseudo(p); }} style={{ paddingHorizontal: 14, minHeight: 40, borderRadius: 20, backgroundColor: pseudo === p ? C.nuit : '#fff', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: pseudo === p ? '#fff' : C.nuit }}>{p}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ fontFamily: F.title, fontSize: 19, color: C.nuit }}>Ma couleur</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {COLORS.map((c) => (
            <Pressable key={c} accessibilityLabel={`Couleur ${c}`} onPress={() => { tap(); setColor(c); }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c, borderWidth: 4, borderColor: color === c ? C.nuit : '#fff', alignItems: 'center', justifyContent: 'center' }}>
              {color === c ? <Icon name="check" size={20} color={c === '#1E2240' ? '#fff' : C.nuit} stroke={3} /> : null}
            </Pressable>
          ))}
        </View>
        {err ? <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.urgentText }}>{err}</Text> : null}
      </ScrollView>
      <View style={{ padding: gutter, paddingTop: 0 }}>
        <KidButton label={edit ? 'Enregistrer' : 'C’est mon pseudo !'} color={C.nuit} onPress={save} loading={busy} disabled={pseudo.length < 3} />
      </View>
    </SafeAreaView>
  );
}
