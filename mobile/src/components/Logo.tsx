import React from 'react';
import { Text } from 'react-native';
import { F } from '@/lib/theme';

// Logo : « tiloo » en minuscules, en Baloo 2 gras. Le loup Tiloo l'accompagne en grand quand il y a de la place.
export default function Logo({ size = 40, color = '#1E2240' }: { size?: number; color?: string }) {
  return (
    <Text accessibilityRole="header" accessibilityLabel="tiloo" style={{ fontFamily: F.logo, fontSize: size, color, lineHeight: size * 1.15, includeFontPadding: false }}>
      tiloo
    </Text>
  );
}
