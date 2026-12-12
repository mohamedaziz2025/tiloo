import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { PanResponder, Pressable, Text, View } from 'react-native';
import { KidButton, KidHeader, KidScreen, kt, Loading } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { tap } from '@/lib/feedback';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

function Draggable({ emoji, x, y, w, h, onMove }: { emoji: string; x: number; y: number; w: number; h: number; onMove: (x: number, y: number) => void }) {
  const pos = useRef({ x, y });
  const [p, setP] = useState({ x, y });
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => tap(),
      onPanResponderMove: (_, g) => setP({ x: Math.min(0.92, Math.max(0.02, pos.current.x + g.dx / w)), y: Math.min(0.9, Math.max(0.05, pos.current.y + g.dy / h)) }),
      onPanResponderRelease: (_, g) => {
        pos.current = { x: Math.min(0.92, Math.max(0.02, pos.current.x + g.dx / w)), y: Math.min(0.9, Math.max(0.05, pos.current.y + g.dy / h)) };
        setP(pos.current);
        onMove(pos.current.x, pos.current.y);
      },
    })
  ).current;
  return (
    <View {...responder.panHandlers} style={{ position: 'absolute', left: p.x * w - 24, top: p.y * h - 24 }}>
      <Text style={{ fontSize: 48 }}>{emoji}</Text>
    </View>
  );
}

// 49 · Maison de Tiloo : décor que l'enfant aménage avec ses objets gagnés. Espace calme, sans objectif.
export default function House() {
  const { kid } = useAuth();
  const { data, reload } = useApi<any>(kid, '/shop');
  const [size, setSize] = useState({ w: 340, h: 420 });
  const placements = useRef<any[]>([]);
  if (!data) return <KidScreen header={<KidHeader title="Maison de Tiloo" />}><Loading /></KidScreen>;
  placements.current = placements.current.length ? placements.current : data.house.map((p: any) => ({ item: p.item, x: p.x, y: p.y }));
  const emojiOf = (id: string) => data.items.find((i: any) => i.id === id)?.emoji || '❓';
  const owned = data.items.filter((i: any) => i.cat === 'decor' && i.owned);
  const placed = new Set(placements.current.map((p: any) => p.item));
  const save = () => kid.put('/shop/house', { house: placements.current }).catch(() => {});
  return (
    <KidScreen header={<KidHeader title="Maison de Tiloo" />}>
      <View onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: 420 })} style={{ height: 420, borderRadius: 32, overflow: 'hidden', backgroundColor: '#FFE9CF' }}>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 140, backgroundColor: '#E8C9A0' }} />
        <View style={{ position: 'absolute', left: 30, top: 40, width: 90, height: 90, borderRadius: 16, backgroundColor: '#BFE7F0', borderWidth: 6, borderColor: '#fff' }} />
        <View style={{ position: 'absolute', left: size.w / 2 - 60, top: 170 }}>
          <Tiloo size={120} equipped={data.equipped} mood="happy" />
        </View>
        {placements.current.map((p: any, i: number) => (
          <Draggable key={`${p.item}-${i}`} emoji={emojiOf(p.item)} x={p.x} y={p.y} w={size.w} h={size.h} onMove={(x, y) => { placements.current[i] = { ...p, x, y }; save(); }} />
        ))}
      </View>
      <Text style={[kt.small, { textAlign: 'center', marginTop: 10 }]}>Fais glisser les objets pour décorer la maison.</Text>
      {owned.filter((o: any) => !placed.has(o.id)).length ? (
        <>
          <Text style={[kt.h3, { marginTop: 14, marginBottom: 8 }]}>À placer</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {owned.filter((o: any) => !placed.has(o.id)).map((o: any) => (
              <Pressable key={o.id} onPress={() => { placements.current = [...placements.current, { item: o.id, x: 0.5, y: 0.75 }]; save().then(reload); }} style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 34 }}>{o.emoji}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
      {!owned.length ? (
        <View style={{ marginTop: 14 }}>
          <Text style={[kt.body, { textAlign: 'center' }]}>Gagne des étoiles pour acheter des objets dans la boutique !</Text>
        </View>
      ) : null}
      <KidButton style={{ marginTop: 16 }} label="La boutique" icon="bag" color={C.citron} onPress={() => router.push('/child/shop')} />
    </KidScreen>
  );
}
