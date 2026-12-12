import { Redirect, router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { Bubble, KidButton, KidHeader, kt } from '@/components/kid/ui';
import { ErrorText } from '@/components/parent/ui';
import Tiloo from '@/components/Tiloo';
import { SimplePlayer } from '@/components/VideoCard';
import { useAuth } from '@/lib/auth';
import { draft } from '@/lib/draft';
import { tap } from '@/lib/feedback';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const RULES = [
  { key: 'name', label: 'Pas de nom de famille' },
  { key: 'school', label: 'Pas le nom de mon école' },
  { key: 'address', label: 'Pas mon adresse' },
];

// 28 · Avant d'envoyer : aperçu, Tiloo rappelle 3 règles, choix de l'audience. Un seul bouton « Envoyer ».
export default function BeforeSend() {
  const { kid, childToken, child } = useAuth();
  const d = draft.get();
  const { data: friends } = useApi<any>(kid, '/friends');
  const [checked, setChecked] = useState<string[]>([]);
  const [kind, setKind] = useState<'friends' | 'family' | 'some'>(d?.audience?.kind || 'friends');
  const [some, setSome] = useState<string[]>(d?.audience?.children || []);
  const [title, setTitle] = useState(d?.title || 'Ma vidéo');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!d) return <Redirect href="/child/create" />;
  const allOk = checked.length === RULES.length && (kind !== 'some' || some.length > 0);
  const friendNames = (friends?.friends || []).map((f: any) => f.firstName);
  const familyNames = (friends?.family || []).map((f: any) => f.name);
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      const fields: any = { meta: { id: d.id, title: title.trim() || 'Ma vidéo', idea: d.idea, duration: d.duration, decor: d.decor, audience: { kind, children: kind === 'some' ? some : [] } } };
      // La voix off part avec la vidéo, dans le même envoi.
      await kid.upload('/videos', 'file', d.uri && !d.uri.startsWith('/api') ? { uri: d.uri, name: 'video.mp4', type: 'video/mp4' } : null, fields, 'POST', {
        voice: d.voiceUri ? { uri: d.voiceUri, name: 'voix.m4a', type: 'audio/m4a' } : undefined,
      });
      draft.clear();
      router.replace('/child/sent');
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };
  const audiences = [
    { key: 'friends', title: 'Tous mes amis', sub: friendNames.length ? `${friendNames.slice(0, 3).join(', ')}${friendNames.length > 3 ? ` et ${friendNames.length - 3} autres` : ''}` : 'Tes amis validés', icon: 'users', color: C.lavande },
    { key: 'family', title: 'Ma famille', sub: familyNames.slice(0, 3).join(', ') || 'Ta famille', icon: 'heart', color: C.mandarine },
    { key: 'some', title: 'Certains amis', sub: 'Je choisis', icon: 'hand', color: C.lagon },
  ] as const;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}>
      <KidHeader title="Prête à envoyer ?" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 14, paddingBottom: 30 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ width: 120 }}>
            <SimplePlayer url={d.uri!} token={childToken} decor={d.decor} height={190} autoPlay={false} />
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Tiloo size={56} mood="encouraging" bounce={false} />
              <Text style={[kt.h3, { flex: 1 }]}>Super vidéo ! On vérifie :</Text>
            </View>
            {RULES.map((r) => {
              const on = checked.includes(r.key);
              return (
                <Pressable key={r.key} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => { tap(); setChecked(on ? checked.filter((x) => x !== r.key) : [...checked, r.key]); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: on ? C.menthe : '#fff', borderRadius: 16, padding: 10 }}>
                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: on ? C.mentheDark : C.ligne, alignItems: 'center', justifyContent: 'center' }}>
                    {on ? <Icon name="check" size={18} color="#fff" stroke={3} /> : null}
                  </View>
                  <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 15, color: C.nuit }}>{r.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        {child?.settings?.keyboard ? (
          <TextInput value={title} onChangeText={setTitle} maxLength={50} placeholder="Le titre de ma vidéo" style={{ backgroundColor: '#fff', borderRadius: 18, padding: 14, fontFamily: F.title, fontSize: 19, color: C.nuit }} />
        ) : (
          <Text style={kt.h3}>« {title} »</Text>
        )}
        <Text style={kt.h2}>Qui peut la voir ?</Text>
        {audiences.map((a) => (
          <Pressable key={a.key} onPress={() => { tap(); setKind(a.key); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 22, padding: 12, borderWidth: 4, borderColor: kind === a.key ? C.mandarine : 'transparent' }}>
            <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: a.color, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={a.icon} size={26} stroke={2.4} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={kt.h3}>{a.title}</Text>
              <Text style={kt.small} numberOfLines={1}>{a.sub}</Text>
            </View>
            <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 3, borderColor: kind === a.key ? C.mandarine : C.ligne, alignItems: 'center', justifyContent: 'center' }}>
              {kind === a.key ? <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: C.mandarine }} /> : null}
            </View>
          </Pressable>
        ))}
        {kind === 'some' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {(friends?.friends || []).map((f: any) => {
              const on = some.includes(String(f.id));
              return (
                <Pressable key={f.id} onPress={() => { tap(); setSome(on ? some.filter((x) => x !== String(f.id)) : [...some, String(f.id)]); }} style={{ alignItems: 'center', gap: 4, opacity: on ? 1 : 0.6 }}>
                  <Avatar avatar={f.avatar} size={64} ring={on ? C.mandarine : undefined} />
                  <Text style={{ fontFamily: F.kidBold, color: C.nuit }}>{f.firstName}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        <Bubble text="Tiloo l’emmène bientôt chez tes amis." size={16} />
        <ErrorText text={err} />
      </ScrollView>
      <View style={{ padding: 20, paddingTop: 0 }}>
        <KidButton label="Envoyer" icon="paperPlane" disabled={!allOk} onPress={send} loading={busy} />
      </View>
    </SafeAreaView>
  );
}
