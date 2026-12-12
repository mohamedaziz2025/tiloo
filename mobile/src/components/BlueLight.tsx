import React from 'react';
import { View } from 'react-native';
import { C } from '@/lib/theme';

// Filtre anti-lumière bleue : couche chaude #FFB060 à 8 % le soir, 14 % la nuit, par-dessus l'interface.
export default function BlueLight({ level }: { level?: number }) {
  if (!level) return null;
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.warm, opacity: level }} />;
}

// Niveau calculé sur l'appareil quand le serveur ne l'a pas encore donné.
export function localWarm(mode: string = 'evening', d = new Date()) {
  const m = d.getHours() * 60 + d.getMinutes();
  const night = m >= 21 * 60 || m < 7 * 60;
  if (mode === 'never') return 0;
  if (night) return 0.14;
  return m >= 19 * 60 || mode === 'always' ? 0.08 : 0;
}
