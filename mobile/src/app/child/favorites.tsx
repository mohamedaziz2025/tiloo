import React, { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { KidHeader, KidScreen, kt, Loading } from '@/components/kid/ui';
import { ReelThumb } from '@/components/ReelArt';
import ReelPlayer from '@/components/ReelPlayer';
import Tiloo from '@/components/Tiloo';
import VideoCard from '@/components/VideoCard';
import { useNoCapture } from '@/lib/kid';
import { useAuth } from '@/lib/auth';
import { tap } from '@/lib/feedback';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const THEME_LABEL: Record<string, string> = { sciences: 'Sciences', 'expériences': 'Expériences', cuisine: 'Cuisine', dessin: 'Dessin', sport: 'Sport', animaux: 'Animaux', langues: 'Langues', amis: 'Mes amis', reels: 'Reels' };

// 30 · Favoris : reels gardés et vidéos d'amis, visibles par l'enfant seul. Ils comptent dans le quota.
export default function Favorites() {
  const { kid, childToken, child } = useAuth();
  const { data: reels } = useApi<any[]>(kid, '/reels/favorites/mine');
  const { data: videos } = useApi<any[]>(kid, '/videos/favorites');
  const [open, setOpen] = useState<any>(null);
  const [blocked, setBlocked] = useState(false);
  useNoCapture(!!open && child?.settings?.blockScreenshots !== false, 'favorites');
  const data = reels && videos ? [...reels.map((r) => ({ ...r, kind: 'reel', theme: r.theme || 'reels' })), ...videos.map((v) => ({ ...v, kind: 'friend', theme: 'amis' }))] : null;
  const groups: Record<string, any[]> = {};
  (data || []).forEach((v) => (groups[v.theme] ||= []).push(v));
  const play = async (v: any) => {
    tap();
    const r = await kid.post(v.kind === 'reel' ? `/reels/${v.id}/view` : `/videos/${v.id}/view`).catch(() => null);
    if (r?.ended && r.remaining === 0) return setBlocked(true);
    setOpen(v);
  };
  return (
    <KidScreen header={<KidHeader title="Mes favoris" />}>
      {!data ? <Loading /> : data.length === 0 ? (
        <View style={{ alignItems: 'center', gap: 12, padding: 20 }}>
          <Tiloo size={110} mood="curious" />
          <Text style={[kt.body, { textAlign: 'center' }]}>Appuie sur « Garder » sur un reel pour le retrouver ici.</Text>
        </View>
      ) : Object.entries(groups).map(([theme, vids]) => (
        <View key={theme} style={{ marginBottom: 18, gap: 10 }}>
          <Text style={kt.h2}>{THEME_LABEL[theme] || theme}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' }}>
            {vids.map((v) => (
              <Pressable key={v.id} onPress={() => play(v)} style={{ width: '48%', height: 200, borderRadius: 22, backgroundColor: v.color || v.thumbColor || C.nuit, overflow: 'hidden', justifyContent: 'flex-end' }}>
                {v.kind === 'reel' ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}><ReelThumb reel={v} /></View> : null}
                <View style={{ backgroundColor: 'rgba(14,16,36,0.55)', padding: 10 }}>
                  <Text style={{ fontFamily: F.title, fontSize: 15, color: '#fff' }} numberOfLines={3}>{v.title}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      {blocked ? <Text style={[kt.body, { textAlign: 'center', color: C.mandarineDark }]}>Tu as vu tous tes reels pour aujourd’hui. On se retrouve demain !</Text> : null}
      <Modal visible={!!open} animationType="slide" onRequestClose={() => setOpen(null)}>
        {open ? (
          <View style={{ flex: 1, backgroundColor: C.nuit }}>
            {open.kind === 'reel' ? <ReelPlayer reel={open} active /> : <VideoCard video={open} active token={childToken} viewerName={child?.firstName} />}
            <View style={{ position: 'absolute', top: 40, left: 0 }}>
              <KidHeader light onBack={() => setOpen(null)} />
            </View>
          </View>
        ) : null}
      </Modal>
    </KidScreen>
  );
}
