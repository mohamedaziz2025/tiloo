import React from 'react';
import { Text, View } from 'react-native';
import Tiloo, { Mood } from './Tiloo';

const TILOO: Record<string, { mood: Mood; emoji?: string }> = {
  'tiloo-hello': { mood: 'happy', emoji: '👋' },
  'tiloo-love': { mood: 'proud', emoji: '❤️' },
  'tiloo-wow': { mood: 'surprised', emoji: '✨' },
  'tiloo-lol': { mood: 'proud', emoji: '😂' },
  'tiloo-bravo': { mood: 'encouraging', emoji: '👏' },
  'tiloo-sleep': { mood: 'sleeping' },
  'tiloo-hum': { mood: 'thinking', emoji: '💭' },
  'tiloo-cool': { mood: 'curious', emoji: '😎' },
  'tiloo-yawn': { mood: 'yawning', emoji: '🌙' },
};
const EMOJI: Record<string, string> = { star: '⭐', rocket: '🚀', heart: '💖', rainbow: '🌈', pizza: '🍕', cat: '🐺' };

export const STICKERS = [...Object.keys(TILOO), ...Object.keys(EMOJI)];

export default function Sticker({ id, size = 80 }: { id: string; size?: number }) {
  const t = TILOO[id];
  if (t) {
    return (
      <View style={{ width: size, height: size }}>
        <Tiloo size={size} mood={t.mood} bounce={false} />
        {t.emoji ? <Text style={{ position: 'absolute', right: -4, bottom: -2, fontSize: size * 0.32 }}>{t.emoji}</Text> : null}
      </View>
    );
  }
  return <Text style={{ fontSize: size * 0.7, lineHeight: size * 0.9 }}>{EMOJI[id] || id}</Text>;
}
