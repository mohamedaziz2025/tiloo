import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { ErrorText } from '@/components/parent/ui';
import Tiloo from '@/components/Tiloo';
import { useAccess } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { tap } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { C, F } from '@/lib/theme';

// 74 · Qui utilise Tiloo ? Appareil partagé : profils des enfants en grands avatars, « Ajouter un enfant », « Espace parent » protégé par code.
export default function Who() {
  const { profile, enterChild } = useAuth();
  const { tablet } = useLayout();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const kids = profile?.children || [];
  // Écran vu par les enfants : pas de formule ici, l'ajout disparaît simplement quand la formule est pleine.
  const max = useAccess().limit('maxChildren');
  const canAdd = profile?.user?.role === 'parent' && (max === null || kids.length < max);
  const enter = async (c: any) => {
    tap();
    setBusy(c._id);
    try {
      const me = await enterChild(c._id);
      router.replace(!me.metTilooAt ? '/kid-setup/meet' : !me.rulesAcceptedAt ? '/kid-setup/rules' : '/child');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  };
  const size = tablet ? 130 : 100;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#2A2F55' }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 22, alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ alignItems: 'center', gap: 10, marginTop: 20 }}>
          <Tiloo size={70} mood="happy" />
          <Text style={{ fontFamily: F.logo, fontSize: 32, color: '#fff' }}>Qui utilise Tiloo ?</Text>
          <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: '#D6D8F0' }}>Touche ton profil pour entrer</Text>
        </View>
        <View style={{ alignSelf: 'stretch', maxWidth: 560, width: '100%', backgroundColor: C.creme, borderRadius: 26, padding: 20, gap: 18 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 24 }}>
            {kids.map((c: any) => (
              <Pressable key={c._id} accessibilityLabel={c.firstName} onPress={() => enter(c)} style={{ alignItems: 'center', gap: 6, opacity: busy && busy !== c._id ? 0.5 : 1 }}>
                <Avatar avatar={c.avatar} size={size} ring={c.color} />
                <Text style={{ fontFamily: F.title, fontSize: 20, color: C.nuit }}>{c.firstName}</Text>
                <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>{c.age} ans</Text>
              </Pressable>
            ))}
          </View>
          {canAdd ? (
            <Pressable onPress={() => router.push('/onboarding/child-profile')} style={{ minHeight: 48, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: '#E6CFAF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Icon name="plus" size={18} color={C.encre} />
              <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.encre }}>Ajouter un enfant</Text>
            </Pressable>
          ) : null}
        </View>
        <ErrorText text={err} />
        <Pressable accessibilityLabel="Espace parent" onPress={() => router.push('/parent/lock')} style={{ alignSelf: 'stretch', maxWidth: 560, width: '100%', minHeight: 56, borderRadius: 18, backgroundColor: '#fff', borderBottomWidth: 4, borderBottomColor: '#C9CCD8', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <Icon name="lock" size={22} stroke={2.2} />
          <Text style={{ fontFamily: F.title, fontSize: 19, color: C.nuit }}>Espace parent</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
