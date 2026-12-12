import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { API_URL } from '@/lib/config';
import { C, F } from '@/lib/theme';

// Petite carte en tuiles OpenStreetMap (servies par l'API Tiloo, avec jeton) : marqueurs et zones.
type Pt = { lat: number; lng: number };
const TILE = 256;

const worldPx = (p: Pt, z: number) => {
  const scale = TILE * 2 ** z;
  const lat = (p.lat * Math.PI) / 180;
  return { x: ((p.lng + 180) / 360) * scale, y: ((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * scale };
};

export default function MapTiles({
  center, zoom = 16, height = 300, token, zones = [], marker, markerNode,
}: { center: Pt; zoom?: number; height?: number; token?: string | null; zones?: { lat: number; lng: number; radius?: number; name: string }[]; marker?: Pt | null; markerNode?: React.ReactNode }) {
  const [w, setW] = useState(340);
  const c = worldPx(center, zoom);
  const left = c.x - w / 2;
  const top = c.y - height / 2;
  const tiles: { x: number; y: number }[] = [];
  for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + w) / TILE); tx++) {
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty++) tiles.push({ x: tx, y: ty });
  }
  const metersPerPx = (156543.03392 * Math.cos((center.lat * Math.PI) / 180)) / 2 ** zoom;
  const toScreen = (p: Pt) => {
    const q = worldPx(p, zoom);
    return { x: q.x - left, y: q.y - top };
  };
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height, overflow: 'hidden', backgroundColor: '#E8EAF0' }}>
      {tiles.map((t) => (
        <Image
          key={`${t.x}-${t.y}`}
          source={{ uri: `${API_URL}/location/tiles/${zoom}/${t.x}/${t.y}.png?token=${encodeURIComponent(token || '')}` }}
          style={{ position: 'absolute', left: t.x * TILE - left, top: t.y * TILE - top, width: TILE, height: TILE }}
        />
      ))}
      {zones.map((z) => {
        const p = toScreen(z);
        const r = Math.max(18, (z.radius || 150) / metersPerPx);
        return (
          <View key={z.name} pointerEvents="none" style={{ position: 'absolute', left: p.x - r, top: p.y - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 2, borderStyle: 'dashed', borderColor: C.mandarineDark, backgroundColor: 'rgba(255,122,69,0.12)', alignItems: 'center', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, marginBottom: -12 }}>
              <Text style={{ fontFamily: F.pSemi, fontSize: 11, color: C.nuit }}>{z.name}</Text>
            </View>
          </View>
        );
      })}
      {marker ? (() => {
        const p = toScreen(marker);
        return <View pointerEvents="none" style={{ position: 'absolute', left: p.x - 26, top: p.y - 58 }}>{markerNode}</View>;
      })() : null}
      <Text style={{ position: 'absolute', right: 6, bottom: 4, fontFamily: F.p, fontSize: 10, color: C.muted, backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 4 }}>© OpenStreetMap</Text>
    </View>
  );
}
