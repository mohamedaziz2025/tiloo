import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

// Avatar de l'enfant : peau, cheveux, foulard, lunettes, tenue, fauteuil — personnages variés.
export const AVATAR_OPTIONS = {
  skin: ['#F2C9A0', '#E0A878', '#C98B62', '#8D5A3B', '#5C3A21'],
  hair: ['short', 'long', 'curly', 'bun', 'none'],
  hairColor: ['#1B1B1B', '#3B2416', '#7A4B26', '#C97B2D', '#E8C468'],
  scarf: ['', '#4A90F5', '#2FCB8B', '#8C7BF7', '#D92D3A', '#1E2240'],
  outfit: ['#FF7A45', '#1FB5C9', '#2FCB8B', '#8C7BF7', '#FFC933', '#D92D3A'],
  bg: ['#8C7BF7', '#1FB5C9', '#2FCB8B', '#FFC933', '#FF7A45', '#E3E5EE'],
};

const OUTFITS: Record<string, { color: string; emoji: string }> = {
  'outfit-astro': { color: '#E3E5EE', emoji: '🧑‍🚀' },
  'outfit-hero': { color: '#D92D3A', emoji: '🦸' },
  'outfit-explorer': { color: '#B26B00', emoji: '🧭' },
  'outfit-sport': { color: '#2FCB8B', emoji: '🏃' },
  'outfit-artist': { color: '#8C7BF7', emoji: '🎨' },
};

export function randomAvatar() {
  const pick = (a: any[]) => a[Math.floor(Math.random() * a.length)];
  return {
    skin: pick(AVATAR_OPTIONS.skin), hair: pick(AVATAR_OPTIONS.hair), hairColor: pick(AVATAR_OPTIONS.hairColor),
    scarf: Math.random() < 0.25 ? pick(AVATAR_OPTIONS.scarf.slice(1)) : '', glasses: Math.random() < 0.3,
    outfit: pick(AVATAR_OPTIONS.outfit), bg: pick(AVATAR_OPTIONS.bg), wheelchair: false,
  };
}

let uid = 0;

export default function Avatar({ avatar, size = 52, equippedOutfit, ring }: { avatar?: any; size?: number; equippedOutfit?: string | null; ring?: string }) {
  const a = { skin: '#C98B62', hair: 'short', hairColor: '#3B2416', scarf: '', glasses: false, outfit: '#4A90F5', bg: '#8C7BF7', ...(avatar || {}) };
  const outfit = equippedOutfit && OUTFITS[equippedOutfit] ? OUTFITS[equippedOutfit] : null;
  const id = React.useMemo(() => `av${uid++}`, []);
  const hair = a.scarf ? null : (
    {
      short: <Path d="M12 16a8 8 0 0 1 16 0c-2-3-5-4-8-4s-6 1-8 4z" fill={a.hairColor} />,
      long: <Path d="M10 19a10 10 0 0 1 20 0v7c-1.5 1-3 1-4 0v-8c-2-2-10-2-12 0v8c-1 1-2.5 1-4 0z" fill={a.hairColor} />,
      curly: <G fill={a.hairColor}><Circle cx={14} cy={12} r={3.6} /><Circle cx={19} cy={9.5} r={3.8} /><Circle cx={24.5} cy={10.5} r={3.6} /><Circle cx={27.5} cy={14.5} r={3} /><Circle cx={12} cy={16} r={2.8} /></G>,
      bun: <G fill={a.hairColor}><Circle cx={20} cy={6.5} r={4} /><Path d="M12 16a8 8 0 0 1 16 0c-2-3-5-4-8-4s-6 1-8 4z" /></G>,
      none: null,
    } as any
  )[a.hair];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: ring ? 3 : 0, borderColor: ring }}>
      <Svg width={ring ? size - 6 : size} height={ring ? size - 6 : size} viewBox="0 0 40 40">
        <Defs>
          <ClipPath id={id}>
            <Circle cx={20} cy={20} r={20} />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${id})`}>
          <Circle cx={20} cy={20} r={20} fill={a.bg} />
          <Path d="M6 38c3-7 8-10 14-10s11 3 14 10v4H6z" fill={outfit ? outfit.color : a.outfit} />
          {a.scarf ? <Path d="M10 19a10 10 0 0 1 20 0v6c-1 4-4 6-10 6s-9-2-10-6z" fill={a.scarf} /> : null}
          <Circle cx={20} cy={18} r={a.scarf ? 6.5 : 7.5} fill={a.skin} />
          {hair}
          <Circle cx={17.4} cy={18.4} r={0.95} fill="#1E2240" />
          <Circle cx={22.6} cy={18.4} r={0.95} fill="#1E2240" />
          <Path d="M17.8 21.4q2.2 1.6 4.4 0" stroke="#1E2240" strokeWidth={0.8} strokeLinecap="round" fill="none" />
          {a.glasses ? (
            <G fill="none" stroke="#1E2240" strokeWidth={0.8}>
              <Circle cx={17.3} cy={18.4} r={2.3} />
              <Circle cx={22.7} cy={18.4} r={2.3} />
              <Path d="M19.6 18.4h0.8" />
            </G>
          ) : null}
          {a.wheelchair ? (
            <G>
              <Circle cx={30} cy={33} r={5} fill="none" stroke="#1E2240" strokeWidth={1.4} />
              <Rect x={24} y={29} width={6} height={1.4} fill="#1E2240" />
            </G>
          ) : null}
        </G>
      </Svg>
      {outfit ? (
        <View style={{ position: 'absolute', right: -2, bottom: -2 }}>
          <Text style={{ fontSize: size * 0.3 }}>{outfit.emoji}</Text>
        </View>
      ) : null}
    </View>
  );
}

// Pastille d'adulte (famille) : initiale sur fond coloré.
export function AdultBadge({ name, color = '#1E2240', size = 44 }: { name: string; color?: string; size?: number }) {
  const initial = (name || '?').replace(/^(Mamie|Papi|Tonton|Tata)\s*/i, (m) => m).trim().charAt(0).toUpperCase();
  const light = ['#FFC933', '#E3E5EE', '#2FCB8B', '#1FB5C9', '#FF7A45', '#8C7BF7'].includes(color);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: light ? '#1E2240' : '#fff', fontWeight: '800', fontSize: size * 0.42 }}>{initial}</Text>
    </View>
  );
}
