import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Modal, Pressable, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { Card, Chip, Empty, Loader, PButton, PHeader, PScreen, pt, Section, ToggleRow } from '@/components/parent/ui';
import { SimplePlayer } from '@/components/VideoCard';
import { useAuth } from '@/lib/auth';
import { sinceLabel } from '@/lib/format';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

// 84 · Vidéos des amis : interrupteur général, vidéos d'amis en attente, validation automatique ami par ami.
export default function FriendVideos() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adult, adultToken, profile } = useAuth();
  const { data, reload, setData } = useApi<any>(adult, `/videos/friends/${id}`);
  const [open, setOpen] = useState<any>(null);
  const kids = profile?.children || [];
  const child = kids.find((k: any) => k._id === id);
  if (!data) return <PScreen header={<PHeader title="Vidéos des amis" />}><Loader /></PScreen>;
  const toggle = async (enabled: boolean) => {
    setData({ ...data, enabled });
    await adult.put(`/videos/friends/${id}`, { enabled });
    reload();
  };
  const auto = async (f: any, value: boolean) => {
    setData({ ...data, friends: data.friends.map((x: any) => (x.id === f.id ? { ...x, auto: value } : x)) });
    await adult.post(`/videos/friends/${id}/auto`, { friend: f.id, auto: value });
    reload();
  };
  const decide = async (v: any, accept: boolean) => {
    await adult.post(`/videos/${v.id}/viewer`, { child: id, accept });
    setOpen(null);
    reload();
  };
  return (
    <PScreen header={<><PHeader title="Vidéos des amis" /><View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 12 }}>{kids.map((k: any) => <Chip key={k._id} label={k.firstName} dot={k.color} selected={k._id === id} onPress={() => router.replace({ pathname: '/parent/friend-videos/[id]', params: { id: k._id } })} />)}</View></>}>
      <Card padded={false}>
        <ToggleRow border={false} title={`${child?.firstName} peut voir les vidéos de ses amis`} subtitle={`Chaque vidéo passe par vous avant d’arriver chez ${child?.firstName}.`} value={data.enabled} onChange={toggle} />
      </Card>
      {data.enabled ? (
        <>
          <Section title={`À valider · ${data.pending.length}`}>
            {data.pending.length === 0 ? <Card><Empty title="Rien à valider" text="Les nouvelles vidéos des amis arriveront ici." /></Card> : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {data.pending.map((v: any) => (
                  <Card key={v.id} padded={false} style={{ width: '47%' }}>
                    <Pressable onPress={() => setOpen(v)} style={{ height: 140, backgroundColor: v.thumbColor || C.lavande, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 44 }}>{v.decor?.stickers?.[0]?.emoji || '🎬'}</Text>
                      <View style={{ position: 'absolute', bottom: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(30,34,64,0.6)', alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="play" size={16} color="#fff" fill="#fff" />
                      </View>
                    </Pressable>
                    <View style={{ padding: 10, gap: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Avatar avatar={v.author?.avatar} size={24} />
                        <Text style={pt.semi} numberOfLines={1}>{v.author?.firstName}</Text>
                      </View>
                      <Text style={pt.muted} numberOfLines={1}>« {v.title} »</Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <Pressable accessibilityLabel="Refuser" onPress={() => decide(v, false)} style={{ flex: 1, height: 40, borderRadius: 10, borderWidth: 1, borderColor: C.ligne, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={18} color={C.muted} /></Pressable>
                        <Pressable accessibilityLabel="Valider" onPress={() => decide(v, true)} style={{ flex: 1, height: 40, borderRadius: 10, backgroundColor: C.nuit, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={18} color="#fff" stroke={2.4} /></Pressable>
                      </View>
                    </View>
                  </Card>
                ))}
              </View>
            )}
          </Section>
          <Section title="Validation automatique">
            <Text style={[pt.muted, { marginBottom: 8 }]}>Les vidéos de ces amis arrivent directement chez {child?.firstName}. Les autres restent soumises à votre validation.</Text>
            <Card padded={false}>
              {data.friends.length === 0 ? <Text style={[pt.muted, { padding: 14 }]}>Pas encore d’amis validés.</Text> : data.friends.map((f: any, i: number) => (
                <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.ligne }}>
                  <Avatar avatar={f.avatar} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={pt.semi}>{f.firstName}</Text>
                    <Text style={pt.muted}>{f.label || `Ami ${sinceLabel(f.since)}`}</Text>
                  </View>
                  <Switch accessibilityLabel={`Validation automatique pour ${f.firstName}`} value={f.auto} onValueChange={(v) => auto(f, v)} trackColor={{ true: C.ok, false: C.ligne }} thumbColor="#fff" />
                </View>
              ))}
            </Card>
          </Section>
        </>
      ) : (
        <Card style={{ marginTop: 14 }}><Text style={pt.body}>L’onglet « Mes amis » est masqué chez {child?.firstName}. Seules les vidéos vérifiées de Tiloo sont visibles.</Text></Card>
      )}
      <Modal visible={!!open} animationType="slide" onRequestClose={() => setOpen(null)}>
        {open ? (
          <SafeAreaView style={{ flex: 1, backgroundColor: C.brume }}>
            <PHeader title={`Vidéo de ${open.author?.firstName}`} onBack={() => setOpen(null)} />
            <View style={{ paddingHorizontal: 20, gap: 12 }}>
              <SimplePlayer url={open.url} token={adultToken} decor={open.decor} height={420} color={open.thumbColor} />
              <Text style={pt.muted}>« {open.title} » · déjà validée par le parent de {open.author?.firstName}</Text>
              <PButton icon="check" label={`Laisser ${child?.firstName} la voir`} onPress={() => decide(open, true)} />
              <PButton variant="danger" label="Refuser" onPress={() => decide(open, false)} />
            </View>
          </SafeAreaView>
        ) : null}
      </Modal>
    </PScreen>
  );
}
