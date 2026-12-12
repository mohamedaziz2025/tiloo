import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar, { AdultBadge } from '@/components/Avatar';
import Icon from '@/components/Icon';
import { KidHeader, Loading, Pill } from '@/components/kid/ui';
import { kidCan } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { success, tap } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { C, F, textOn } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const ICONS = [
  { icon: 'trophy', color: C.menthe },
  { icon: 'heart', color: C.mandarine },
  { icon: 'music', color: C.lavande },
  { icon: 'spark', color: C.citron },
  { icon: 'book', color: C.lagon },
];

// 76 · Nouveau groupe : Famille ou Amis, nom, icône, membres parmi les contacts déjà validés.
export default function GroupNew() {
  const { kid, child } = useAuth();
  const { gutter } = useLayout();
  const { data } = useApi<any>(kid, '/chat/contacts');
  // Groupes d'amis fermés par la formule de la famille : seuls les groupes Famille restent proposés.
  const friendsOk = kidCan(child, 'friendGroups');
  const types = friendsOk ? (['famille', 'amis'] as const) : (['famille'] as const);
  const [picked, setType] = useState<'amis' | 'famille'>(friendsOk ? 'amis' : 'famille');
  const type = friendsOk ? picked : 'famille';
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState(ICONS[0]);
  const [sel, setSel] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const contacts = data ? (type === 'amis' ? data.friends : data.family) : [];
  const toggle = (id: string) => {
    tap();
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };
  const create = async () => {
    setBusy(true);
    setErr(null);
    try {
      const chosen = contacts.filter((c: any) => sel.includes(String(c.id)));
      const conv = await kid.post('/chat/groups', {
        groupType: type, title: title.trim(), icon: icon.icon, color: icon.color,
        children: chosen.filter((c: any) => c.kind === 'child').map((c: any) => c.id),
        users: chosen.filter((c: any) => c.kind === 'adult').map((c: any) => c.id),
      });
      success();
      router.replace({ pathname: '/child/chat/[id]', params: { id: conv.id } });
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}>
      <KidHeader title="Nouveau groupe" />
      <ScrollView contentContainerStyle={{ padding: gutter, paddingTop: 4, gap: 14 }}>
        {types.length > 1 ? (
          <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderRadius: 18, padding: 4 }}>
            {types.map((t) => (
              <Pressable key={t} onPress={() => { tap(); setType(t); setSel([]); }} style={{ flex: 1, minHeight: 44, borderRadius: 14, backgroundColor: type === t ? C.lavande : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: C.nuit }}>{t === 'famille' ? 'Famille' : 'Amis'}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>Nom du groupe</Text>
        <TextInput value={title} onChangeText={setTitle} maxLength={40} placeholder={type === 'amis' ? 'Les foot du samedi' : 'Ma famille'} placeholderTextColor={C.mutedKid} style={{ minHeight: 52, borderRadius: 18, borderWidth: 2, borderColor: C.nuit, backgroundColor: '#fff', paddingHorizontal: 16, fontFamily: F.kidBold, fontSize: 17, color: C.nuit }} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {ICONS.map((i) => (
            <Pressable key={i.icon} accessibilityLabel={`Icône ${i.icon}`} onPress={() => { tap(); setIcon(i); }} style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: i.color, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: icon.icon === i.icon ? C.nuit : 'transparent' }}>
              <Icon name={i.icon} size={22} color={textOn(i.color)} stroke={2.4} />
            </Pressable>
          ))}
        </View>
        <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>Qui invites-tu ?</Text>
        {!data ? <Loading color={C.lavande} /> : contacts.length === 0 ? (
          <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.encre }}>{type === 'amis' ? 'Ajoute d’abord des amis avec ton code.' : 'Personne à inviter pour le moment.'}</Text>
        ) : contacts.map((c: any) => {
          const on = sel.includes(String(c.id));
          return (
            <Pressable key={String(c.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => toggle(String(c.id))} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 20, padding: 10 }}>
              {c.kind === 'adult' ? <AdultBadge name={c.name} color={c.color} size={40} /> : <Avatar avatar={c.avatar} size={40} />}
              <Text style={{ flex: 1, fontFamily: F.title, fontSize: 17, color: C.nuit }}>{c.firstName || c.name}</Text>
              <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: on ? C.menthe : '#fff', borderWidth: 2, borderColor: on ? C.mentheDark : C.ligne, alignItems: 'center', justifyContent: 'center' }}>
                {on ? <Icon name="check" size={16} stroke={3} /> : null}
              </View>
            </Pressable>
          );
        })}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="shieldCheck" size={16} color={C.encre} stroke={2} />
          <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>Seuls tes amis déjà validés peuvent être invités.</Text>
        </View>
        {err ? <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.urgentText }}>{err}</Text> : null}
        <Pill label={busy ? 'Création…' : 'Créer le groupe'} icon="users" color={C.lavande} disabled={!sel.length || busy} onPress={create} />
      </ScrollView>
    </SafeAreaView>
  );
}
