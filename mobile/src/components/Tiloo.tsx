import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';

// Tiloo : petit loup épuré, tout à plat, d'une seule couleur Mandarine ; seul détail, le triangle intérieur des oreilles
// en Mandarine foncée. Traits Nuit : deux yeux pilule, une truffe, une petite bouche.
// Huit expressions ; jamais triste ni déçu à cause de l'enfant.
export type Mood = 'happy' | 'curious' | 'proud' | 'surprised' | 'encouraging' | 'thinking' | 'yawning' | 'sleeping';

const STAR = '0,-9 2.4,-3.3 8.6,-2.8 3.9,1.3 5.3,7.3 0,4 -5.3,7.3 -3.9,1.3 -8.6,-2.8 -2.4,-3.3';
const NUIT = '#1E2240';
// Tête du loup : deux oreilles pointues et deux petites mèches de chaque côté des joues.
export const WOLF_HEAD = 'M24 10 52 31Q60 29 68 31L96 10 98 54Q99 66 113 80Q95 80 88 88Q77 106 60 106Q43 106 32 88Q25 80 7 80Q21 66 22 54Z';

function Eyes({ mood }: { mood: Mood }) {
  if (mood === 'sleeping' || mood === 'yawning') {
    return (
      <G stroke={NUIT} strokeWidth={4} strokeLinecap="round" fill="none">
        <Path d="M37 62h14M69 62h14" />
      </G>
    );
  }
  if (mood === 'proud') {
    return (
      <G stroke={NUIT} strokeWidth={4} strokeLinecap="round" fill="none">
        <Path d="M37 64q7-9 14 0M69 64q7-9 14 0" />
      </G>
    );
  }
  if (mood === 'surprised') {
    return (
      <G fill={NUIT}>
        <Circle cx={44} cy={61} r={6} />
        <Circle cx={76} cy={61} r={6} />
      </G>
    );
  }
  const look = mood === 'thinking' ? [-3, -4] : mood === 'curious' ? [2, 0] : [0, 0];
  return (
    <G fill={NUIT}>
      {mood === 'encouraging' ? (
        <Path d="M37 64q7-9 14 0" stroke={NUIT} strokeWidth={4} strokeLinecap="round" fill="none" />
      ) : (
        <Ellipse cx={44 + look[0]} cy={62 + look[1]} rx={4.6} ry={7} />
      )}
      <Ellipse cx={76 + look[0]} cy={62 + look[1]} rx={4.6} ry={mood === 'curious' ? 8.5 : 7} />
    </G>
  );
}

function Mouth({ mood }: { mood: Mood }) {
  switch (mood) {
    case 'surprised':
      return <Ellipse cx={60} cy={87} rx={4.5} ry={5.5} fill={NUIT} />;
    case 'yawning':
      return <Ellipse cx={60} cy={88} rx={6} ry={8.5} fill={NUIT} />;
    case 'sleeping':
      return <Path d="M55 83q5 3 10 0" stroke={NUIT} strokeWidth={3} strokeLinecap="round" fill="none" />;
    case 'thinking':
      return <Path d="M54 84h12" stroke={NUIT} strokeWidth={3.5} strokeLinecap="round" />;
    case 'curious':
      return <Circle cx={60} cy={84} r={3.6} fill={NUIT} />;
    case 'proud':
      return <Path d="M51 82q9 11 18 0z" fill={NUIT} />;
    default:
      return <Path d="M52 82q8 8 16 0" stroke={NUIT} strokeWidth={3.5} strokeLinecap="round" fill="none" />;
  }
}

function Hat({ id }: { id?: string | null }) {
  if (!id) return null;
  if (id === 'hat-crown') return <Polygon points="40,30 46,14 53,26 60,10 67,26 74,14 80,30" fill="#FFC933" stroke="#8A6100" strokeWidth={2} strokeLinejoin="round" />;
  if (id === 'hat-cap') return <G><Path d="M36 32a24 18 0 0 1 48 0z" fill="#1FB5C9" /><Path d="M80 31h18q-2 5-18 5z" fill="#0B7285" /></G>;
  if (id === 'hat-pirate') return <G><Path d="M30 32q30-30 60 0q-30-8-60 0z" fill={NUIT} /><Circle cx={60} cy={22} r={4} fill="#fff" /></G>;
  if (id === 'hat-party') return <G><Polygon points="48,32 60,2 72,32" fill="#8C7BF7" stroke="#5B47D6" strokeWidth={2} strokeLinejoin="round" /><Circle cx={60} cy={3} r={4} fill="#FFC933" /><Path d="M52 24h16M55 16h10" stroke="#fff" strokeWidth={2.5} /></G>;
  return null;
}

function Scarf({ id }: { id?: string | null }) {
  if (!id) return null;
  const color = id === 'scarf-lagon' ? '#1FB5C9' : '#D92D3A';
  return <G><Path d="M22 92q38 16 76 0l-2 9q-36 14-72 0z" fill={color} /><Rect x={74} y={96} width={10} height={18} rx={3} fill={color} /></G>;
}

function Glasses({ id }: { id?: string | null }) {
  if (!id) return null;
  if (id === 'glasses-sun') return <G><Ellipse cx={44} cy={62} rx={13} ry={11} fill={NUIT} opacity={0.92} /><Ellipse cx={76} cy={62} rx={13} ry={11} fill={NUIT} opacity={0.92} /><Path d="M57 61h6" stroke={NUIT} strokeWidth={3} /></G>;
  return <G fill="none" stroke={NUIT} strokeWidth={2.5}><Circle cx={44} cy={62} r={13} /><Circle cx={76} cy={62} r={13} /><Path d="M57 61h6" /></G>;
}

const BUDDIES: Record<string, string> = { 'buddy-star': '⭐', 'buddy-fish': '🐠', 'buddy-cat': '🐱' };

export default function Tiloo({
  size = 104, mood = 'happy', equipped, bounce = true, evening = false,
}: { size?: number; mood?: Mood; equipped?: any; bounce?: boolean; evening?: boolean }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || !bounce || mood === 'sleeping') return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(y, { toValue: -6, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(y, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ])
      );
      loop.start();
    });
    return () => loop?.stop();
  }, [bounce, mood, y]);

  const body = evening ? '#F2875A' : '#FF7A45';
  const buddy = equipped?.tilooBuddy ? BUDDIES[equipped.tilooBuddy] : null;
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY: y }] }} accessibilityRole="image" accessibilityLabel="Tiloo">
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Path d={WOLF_HEAD} fill={body} />
        <Polygon points="31,26 45,37 32,46" fill="#C2410C" />
        <Polygon points="89,26 75,37 88,46" fill="#C2410C" />
        <Ellipse cx={60} cy={75} rx={5.6} ry={4} fill={NUIT} />
        <Eyes mood={mood} />
        <Mouth mood={mood} />
        <Scarf id={equipped?.tilooScarf} />
        <Glasses id={equipped?.tilooGlasses} />
        <Hat id={equipped?.tilooHat} />
        {mood === 'sleeping' && (
          <G>
            <SvgText x={96} y={36} fontSize={16} fontWeight="bold" fill="#5B47D6">z</SvgText>
            <SvgText x={106} y={22} fontSize={12} fontWeight="bold" fill="#5B47D6">z</SvgText>
          </G>
        )}
      </Svg>
      {buddy ? (
        <View style={{ position: 'absolute', right: -size * 0.08, bottom: 0 }}>
          <Text style={{ fontSize: size * 0.26 }}>{buddy}</Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

export function StarShape({ size = 22, fill = '#FFC933', stroke = '#8A6100' }: { size?: number; fill?: string; stroke?: string }) {
  return (
    <Svg width={size} height={size} viewBox="-10 -10 20 20">
      <Polygon points={STAR} fill={fill} stroke={stroke} strokeWidth={1.2} strokeLinejoin="round" />
    </Svg>
  );
}

// Réactions sur les reels : les expressions du loup. La valeur enregistrée est « tiloo:<humeur> » ;
// les anciennes réactions en emoji s'affichent toujours.
export const WOLF_REACTIONS: { id: string; mood: Mood; label: string }[] = [
  { id: 'tiloo:happy', mood: 'happy', label: 'J’adore' },
  { id: 'tiloo:proud', mood: 'proud', label: 'Fier' },
  { id: 'tiloo:surprised', mood: 'surprised', label: 'Wow' },
  { id: 'tiloo:curious', mood: 'curious', label: 'Intéressant' },
  { id: 'tiloo:encouraging', mood: 'encouraging', label: 'Bravo' },
  { id: 'tiloo:thinking', mood: 'thinking', label: 'Hum' },
];

export function Reaction({ value, size = 30 }: { value: string; size?: number }) {
  const w = WOLF_REACTIONS.find((r) => r.id === value);
  if (w) return <Tiloo size={size} mood={w.mood} bounce={false} />;
  return <Text style={{ fontSize: size * 0.9 }}>{value}</Text>;
}
