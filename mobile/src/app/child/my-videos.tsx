import { router } from 'expo-router';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { KidButton, KidHeader, KidScreen, kt, Loading } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { SimplePlayer } from '@/components/VideoCard';
import { kidCan } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { draft } from '@/lib/draft';
import { tap } from '@/lib/feedback';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const TABS = [
  { key: 'published', label: 'Publiées' },
  { key: 'pending', label: 'En route' },
  { key: 'draft', label: 'Brouillons' },
];
const STATUS: Record<string, { label: string; color: string }> = {
  published: { label: 'Publiée', color: C.menthe },
  pending: { label: 'En route', color: C.citron },
  blocked: { label: 'En route', color: C.citron },
  refused: { label: 'Pas cette fois', color: '#FFD9D9' },
  hidden: { label: 'Tiloo vérifie', color: C.citron },
  draft: { label: 'Brouillon', color: '#fff' },
};

// 30 · Mes vidéos : Publiées, En route, Brouillons ; pastilles de statut ; petit mot de Tiloo.
export default function MyVideos() {
  const { kid, childToken, child } = useAuth();
  const { data, reload } = useApi<any[]>(kid, '/videos/mine/all');
  // Filmer et continuer un brouillon : seulement si la création est ouverte.
  const canCreate = child?.settings?.creation !== false && kidCan(child, 'videoCreation');
  const friends = useApi<any>(kid, '/friends').data;
  const [tab, setTab] = useState('published');
  const [open, setOpen] = useState<any>(null);
  const [confirm, setConfirm] = useState(false);
  const list = (data || []).filter((v) => (tab === 'pending' ? ['pending', 'blocked', 'refused', 'hidden'].includes(v.status) : v.status === tab));
  const friendById = Object.fromEntries((friends?.friends || []).map((f: any) => [String(f.id), f]));
  const remove = async () => {
    await kid.del(`/videos/${open.id}`).catch(() => {});
    setOpen(null);
    setConfirm(false);
    reload();
  };
  return (
    <KidScreen header={<KidHeader title="Mes vidéos" right={canCreate ? <KidButton small icon="camera" color={C.mandarine} onPress={() => router.push('/child/camera')} accessibilityLabel="Filmer" /> : undefined} />}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        {TABS.map((t) => (
          <Pressable key={t.key} onPress={() => { tap(); setTab(t.key); }} style={{ flex: 1, minHeight: 48, borderRadius: 24, backgroundColor: tab === t.key ? C.nuit : '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.title, fontSize: 16, color: tab === t.key ? '#fff' : C.nuit }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      {!data ? <Loading /> : list.length === 0 ? (
        <View style={{ alignItems: 'center', gap: 12, padding: 20 }}>
          <Tiloo size={110} mood="curious" />
          <Text style={[kt.body, { textAlign: 'center' }]}>{tab === 'draft' ? 'Pas de brouillon.' : tab === 'pending' ? 'Aucune vidéo en route.' : canCreate ? 'Pas encore de vidéo publiée. On en filme une ?' : 'Pas encore de vidéo publiée.'}</Text>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' }}>
          {list.map((v) => (
            <Pressable key={v.id} onPress={() => { tap(); setOpen(v); }} style={{ width: '48%', borderRadius: 22, backgroundColor: v.thumbColor || C.lavande, overflow: 'hidden' }}>
              <View style={{ height: 160, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 48 }}>{v.decor?.stickers?.[0]?.emoji || '🎬'}</Text>
              </View>
              <View style={{ backgroundColor: '#fff', padding: 10, gap: 6 }}>
                <Text style={kt.h3} numberOfLines={2}>{v.title}</Text>
                <View style={{ alignSelf: 'flex-start', backgroundColor: STATUS[v.status]?.color, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, borderWidth: v.status === 'draft' ? 1 : 0, borderColor: C.ligne }}>
                  <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.nuit }}>{STATUS[v.status]?.label}</Text>
                </View>
                {v.reactedBy?.length ? (
                  <View style={{ flexDirection: 'row' }}>
                    {v.reactedBy.slice(0, 4).map((id: string, i: number) => friendById[id] ? <View key={id} style={{ marginLeft: i ? -10 : 0 }}><Avatar avatar={friendById[id].avatar} size={28} /></View> : null)}
                  </View>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      )}
      <Modal visible={!!open} animationType="slide" onRequestClose={() => { setOpen(null); setConfirm(false); }}>
        {open ? (
          <View style={{ flex: 1, backgroundColor: C.creme }}>
            <KidHeader title={open.title} onBack={() => { setOpen(null); setConfirm(false); }} />
            <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
              {open.url ? <SimplePlayer url={open.url} token={childToken} decor={open.decor} height={380} /> : null}
              {open.status === 'refused' ? (
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#fff', borderRadius: 22, padding: 12 }}>
                  <Tiloo size={56} mood="encouraging" bounce={false} />
                  <Text style={[kt.body, { flex: 1 }]}>{open.reviewNote || 'Pas cette fois ! Tiloo a une idée pour la refaire.'}</Text>
                </View>
              ) : null}
              {open.status === 'published' && open.reactedBy?.length ? (
                <View style={{ backgroundColor: '#fff', borderRadius: 22, padding: 14, gap: 10 }}>
                  <Text style={kt.h3}>Ils ont réagi</Text>
                  <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
                    {open.reactedBy.map((id: string) => friendById[id] ? (
                      <View key={id} style={{ alignItems: 'center' }}>
                        <Avatar avatar={friendById[id].avatar} size={52} />
                        <Text style={{ fontFamily: F.kidBold, color: C.nuit }}>{friendById[id].firstName}</Text>
                      </View>
                    ) : null)}
                  </View>
                </View>
              ) : null}
              {open.status === 'draft' && canCreate ? (
                <KidButton label="Continuer le montage" icon="pencil" onPress={() => { draft.start({ id: open.id, uri: open.url, duration: open.duration, title: open.title, decor: open.decor || { stickers: [] } }); setOpen(null); router.push('/child/edit'); }} />
              ) : null}
              {!confirm ? (
                <KidButton label="Supprimer" icon="trash" color="#fff" onPress={() => setConfirm(true)} />
              ) : (
                <View style={{ backgroundColor: '#fff', borderRadius: 22, padding: 14, gap: 10 }}>
                  <Text style={[kt.h3, { textAlign: 'center' }]}>Tu es sûr·e ? La vidéo partira pour toujours.</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <KidButton small style={{ flex: 1 }} color={C.ligne} label="Non" onPress={() => setConfirm(false)} />
                    <KidButton small style={{ flex: 1 }} color={C.urgent} label="Oui, supprimer" onPress={remove} />
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        ) : null}
      </Modal>
    </KidScreen>
  );
}
