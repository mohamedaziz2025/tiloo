import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, F } from '@/lib/theme';
import Icon from './Icon';

// Clavier de 4 chiffres (code parent).
export default function PinPad({ value, onChange, length = 4, onBiometric, dark }: { value: string; onChange: (v: string) => void; length?: number; onBiometric?: () => void; dark?: boolean }) {
  const fg = dark ? '#fff' : C.nuit;
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', onBiometric ? 'bio' : '', '0', 'del'];
  return (
    <View style={{ alignItems: 'center', gap: 28 }}>
      <View style={{ flexDirection: 'row', gap: 18 }} accessibilityLabel={`${value.length} chiffres sur ${length}`}>
        {Array.from({ length }).map((_, i) => (
          <View key={i} style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: i < value.length ? fg : 'transparent', borderWidth: 2, borderColor: fg }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 270, gap: 15, justifyContent: 'center' }}>
        {keys.map((k, i) => (
          <Pressable
            key={i}
            disabled={!k}
            accessibilityLabel={k === 'del' ? 'Effacer' : k === 'bio' ? 'Biométrie' : k}
            onPress={() => {
              if (k === 'del') onChange(value.slice(0, -1));
              else if (k === 'bio') onBiometric?.();
              else if (value.length < length) onChange(value + k);
            }}
            style={({ pressed }) => ({ width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: !k ? 'transparent' : pressed ? (dark ? 'rgba(255,255,255,0.2)' : C.ligne) : dark ? 'rgba(255,255,255,0.08)' : '#fff' })}>
            {k === 'del' ? <Icon name="chevronLeft" color={fg} /> : k === 'bio' ? <Icon name="fingerprint" color={fg} /> : <Text style={{ fontFamily: F.pSemi, fontSize: 28, color: fg }}>{k}</Text>}
          </Pressable>
        ))}
      </View>
    </View>
  );
}
