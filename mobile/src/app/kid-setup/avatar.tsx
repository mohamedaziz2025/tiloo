import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar, { AVATAR_OPTIONS, randomAvatar } from '@/components/Avatar';
import Icon from '@/components/Icon';
import { KidButton } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { tap } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { C, F } from '@/lib/theme';

// 13 · Mon avatar : visage, peau, cheveux, foulard, lunettes, tenue ; aperçu en direct et « Au hasard ».
const TABS: { key: string; label: string; rows: { key: string; values: any[] }[] }[] = [
  { key: 'face', label: 'Visage', rows: [{ key: 'skin', values: AVATAR_OPTIONS.skin }, { key: 'bg', values: AVATAR_OPTIONS.bg }] },
  { key: 'hair', label: 'Cheveux', rows: [{ key: 'hair', values: AVATAR_OPTIONS.hair }, { key: 'hairColor', values: AVATAR_OPTIONS.hairColor }] },
  { key: 'scarf', label: 'Foulard', rows: [{ key: 'scarf', values: AVATAR_OPTIONS.scarf }] },
  { key: 'glasses', label: 'Lunettes', rows: [{ key: 'glasses', values: [false, true] }, { key: 'wheelchair', values: [false, true] }] },
  { key: 'outfit', label: 'Tenue', rows: [{ key: 'outfit', values: AVATAR_OPTIONS.outfit }] },
];
const COLOR_KEYS = ['skin', 'bg', 'hairColor', 'scarf', 'outfit'];

export default function AvatarScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { child, kid, setChild } = useAuth();
  const { gutter } = useLayout();
  const [a, setA] = useState<any>({ ...(child?.avatar || {}) });
  const [tab, setTab] = useState('hair');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const me = await kid.patch('/child/me', { avatar: a }).catch(() => null);
    if (me) setChild(me);
    setBusy(false);
    if (edit) router.back();
    else router.replace('/kid-setup/pseudo');
  };
  const current = TABS.find((t) => t.key === tab)!;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.coton }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter, paddingTop: 10 }}>
        <Text style={{ fontFamily: F.logo, fontSize: 28, color: C.nuit }}>Ton avatar</Text>
        <Pressable onPress={() => { tap(); setA(randomAvatar()); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: C.ligne, paddingHorizontal: 12, minHeight: 38 }}>
          <Icon name="spark" size={16} color={C.mandarineDark} stroke={2.4} />
          <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.nuit }}>Au hasard</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: gutter, gap: 14, paddingBottom: 20 }}>
        <View style={{ height: 210, borderRadius: 26, backgroundColor: a.bg || C.lavande, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
          <Avatar avatar={{ ...a, bg: 'transparent' }} size={190} />
          <View style={{ position: 'absolute', right: 12, bottom: 12 }}><Tiloo size={44} bounce={false} /></View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {TABS.map((t) => (
            <Pressable key={t.key} onPress={() => { tap(); setTab(t.key); }} style={{ paddingHorizontal: 14, minHeight: 38, borderRadius: 19, backgroundColor: tab === t.key ? C.nuit : '#fff', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: tab === t.key ? '#fff' : C.nuit }}>{t.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {current.rows.map((row) => (
          <View key={row.key} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {row.values.map((v, i) => {
              const selected = (a[row.key] ?? (row.key === 'scarf' ? '' : false)) === v;
              const preview = { ...a, [row.key]: v };
              const isColor = COLOR_KEYS.includes(row.key) && v;
              return (
                <Pressable key={i} accessibilityLabel={`${row.key} ${i + 1}`} onPress={() => { tap(); setA(preview); }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: isColor ? v : '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: selected ? C.nuit : C.ligne, overflow: 'hidden' }}>
                  {isColor ? null : ['glasses', 'wheelchair', 'scarf'].includes(row.key) && !v ? <Icon name="x" size={20} color={C.mutedKid} stroke={3} /> : <Avatar avatar={preview} size={44} />}
                </Pressable>
              );
            })}
          </View>
        ))}
        <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.encre }}>Tu pourras gagner d’autres tenues dans la boutique.</Text>
      </ScrollView>
      <View style={{ padding: gutter, paddingTop: 0 }}>
        <KidButton label="C’est moi !" color={C.nuit} onPress={save} loading={busy} />
      </View>
    </SafeAreaView>
  );
}
