import React from 'react';
import { Image, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

// Illustration à plat d'un reel (aperçu, cartes de tri, raccourcis de l'accueil).
export default function ReelArt({ shape, color = '#2A2F55', accent = '#FF7A45', width = 100, height = 160, transparent }: { shape?: string; color?: string; accent?: string; width?: number | string; height?: number | string; transparent?: boolean }) {
  const s = shape || 'default';
  return (
    <Svg width={width as any} height={height as any} viewBox="0 0 100 160" preserveAspectRatio="xMidYMid slice">
      {transparent ? null : <Rect x="0" y="0" width="100" height="160" fill={color} />}
      {s === 'volcano' ? (
        <>
          <Circle cx="44" cy="44" r="8" fill="#E9B949" />
          <Circle cx="64" cy="30" r="5" fill={accent} />
          <Path d="M12 160 L36 92 L64 92 L88 160 Z" fill="#8B4A2B" />
          <Path d="M36 92 L50 62 L64 92 Z" fill={accent} />
        </>
      ) : s === 'planet' ? (
        <>
          <Circle cx="50" cy="72" r="30" fill={accent} />
          <Ellipse cx="50" cy="72" rx="46" ry="11" fill="none" stroke="#FFC933" strokeWidth="2.5" transform="rotate(-14 50 72)" />
          <Circle cx="20" cy="30" r="1" fill="#fff" />
          <Circle cx="78" cy="120" r="1" fill="#fff" />
        </>
      ) : s === 'ball' ? (
        <>
          <Rect x="0" y="80" width="100" height="80" fill="rgba(0,0,0,0.12)" />
          <Circle cx="50" cy="90" r="34" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.2" />
          <Circle cx="34" cy="62" r="8" fill={accent} />
        </>
      ) : s === 'moon' ? (
        <>
          <Circle cx="52" cy="70" r="26" fill={accent} />
          <Circle cx="64" cy="62" r="24" fill={color} />
          <Circle cx="22" cy="40" r="1.4" fill="#fff" />
          <Circle cx="80" cy="110" r="1.4" fill="#fff" />
        </>
      ) : s === 'bolt' ? (
        <>
          <Ellipse cx="50" cy="40" rx="36" ry="14" fill="rgba(255,255,255,0.25)" />
          <Path d="M54 48 L36 92 L50 92 L42 128 L68 80 L54 80 L62 48 Z" fill={accent} />
        </>
      ) : s === 'pizza' || s === 'cookie' || s === 'pan' ? (
        <>
          <Circle cx="50" cy="70" r="30" fill="#fff" />
          <Circle cx="50" cy="70" r="22" fill={accent} />
          <Circle cx="36" cy="50" r="6" fill="#2FCB8B" />
          <Circle cx="66" cy="54" r="6" fill="#FFC933" />
          <Circle cx="46" cy="88" r="5" fill="#C2410C" />
        </>
      ) : s === 'glass' || s === 'lamp' ? (
        <>
          <Path d="M34 40 L66 40 L60 120 L40 120 Z" fill="rgba(255,255,255,0.8)" />
          <Path d="M37 70 L63 70 L61 95 L39 95 Z" fill={accent} />
          <Path d="M39 95 L61 95 L60 118 L40 118 Z" fill="#FFC933" />
        </>
      ) : s === 'egg' || s === 'balloon' ? (
        <>
          <Rect x="22" y="40" width="56" height="86" rx="8" fill="rgba(255,255,255,0.7)" />
          <Ellipse cx="50" cy="74" rx="15" ry="19" fill={accent} />
          <Path d="M24 100 L76 100" stroke="rgba(30,34,64,0.25)" strokeWidth="1.5" />
        </>
      ) : s === 'rocket' ? (
        <>
          <Path d="M50 30 C62 46 64 74 60 100 L40 100 C36 74 38 46 50 30 Z" fill="#fff" />
          <Circle cx="50" cy="64" r="6" fill="#1FB5C9" />
          <Path d="M42 100 L50 124 L58 100 Z" fill={accent} />
        </>
      ) : (
        <>
          <Circle cx="50" cy="70" r="26" fill={accent} />
          <Circle cx="72" cy="40" r="7" fill="#FFC933" />
          <Rect x="22" y="104" width="56" height="10" rx="5" fill="rgba(255,255,255,0.5)" />
        </>
      )}
    </Svg>
  );
}

// Miniature d'un reel : l'image de la plateforme quand elle existe, sinon l'illustration.
export function ReelThumb({ reel, width = '100%', height = '100%' }: { reel: any; width?: number | string; height?: number | string }) {
  if (reel?.thumbUrl && reel.platform !== 'demo') {
    return (
      <View style={{ width: width as any, height: height as any, backgroundColor: reel.color || '#1E2240', overflow: 'hidden' }}>
        <Image source={{ uri: reel.thumbUrl }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      </View>
    );
  }
  return <ReelArt shape={reel?.shape} color={reel?.color} accent={reel?.accent} width={width} height={height} />;
}
