import React, { useRef, useState } from 'react';
import { PanResponder, Pressable, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { C, F } from '@/lib/theme';
import Icon from './Icon';

export type Stroke = { d: string; color: string; width: number };
export const PEN_COLORS = ['#1E2240', '#FF7A45', '#1FB5C9', '#2FCB8B', '#8C7BF7', '#FFC933', '#D92D3A'];

// Dessin au doigt (messagerie, défis dessin). Coordonnées normalisées sur 300×300.
export function DrawingCanvas({ size = 300, onChange }: { size?: number; onChange?: (strokes: Stroke[]) => void }) {
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [color, setColor] = useState(PEN_COLORS[1]);
  const [width, setWidth] = useState(6);
  const current = useRef<string>('');
  const live = useRef<Stroke | null>(null);
  const [, force] = useState(0);
  const scale = 300 / size;
  const update = (s: Stroke[]) => {
    setStrokes(s);
    onChange?.(s);
  };
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        current.current = `M${(x * scale).toFixed(1)} ${(y * scale).toFixed(1)}`;
        live.current = { d: current.current, color: colorRef.current, width: widthRef.current };
        force((n) => n + 1);
      },
      onPanResponderMove: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        current.current += ` L${(x * scale).toFixed(1)} ${(y * scale).toFixed(1)}`;
        if (live.current) live.current.d = current.current;
        force((n) => n + 1);
      },
      onPanResponderRelease: () => {
        if (live.current) {
          const done = live.current;
          live.current = null;
          setStrokes((s) => {
            const n = [...s, done];
            onChangeRef.current?.(n);
            return n;
          });
        }
      },
    })
  ).current;
  const colorRef = useRef(color);
  colorRef.current = color;
  const widthRef = useRef(width);
  widthRef.current = width;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  return (
    <View style={{ gap: 12, alignItems: 'center' }}>
      <View {...responder.panHandlers} style={{ width: size, height: size, borderRadius: 24, overflow: 'hidden', backgroundColor: '#fff' }}>
        <Svg width={size} height={size} viewBox="0 0 300 300">
          <Rect x={0} y={0} width={300} height={300} fill="#fff" />
          {[...strokes, ...(live.current ? [live.current] : [])].map((s, i) => (
            <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </Svg>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {PEN_COLORS.map((c) => (
          <Pressable key={c} accessibilityLabel={`Couleur ${c}`} onPress={() => setColor(c)} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c, borderWidth: color === c ? 4 : 0, borderColor: '#fff', elevation: color === c ? 4 : 0 }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[4, 8, 14].map((w) => (
          <Pressable key={w} onPress={() => setWidth(w)} style={{ width: 52, height: 44, borderRadius: 14, backgroundColor: width === w ? C.nuit : '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: w + 4, height: w + 4, borderRadius: 20, backgroundColor: width === w ? '#fff' : C.nuit }} />
          </Pressable>
        ))}
        <Pressable accessibilityLabel="Annuler le dernier trait" onPress={() => update(strokes.slice(0, -1))} style={{ height: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
          <Icon name="undo" size={20} stroke={2.4} />
          <Text style={{ fontFamily: F.title, fontSize: 16, color: C.nuit }}>Annuler</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function DrawingView({ strokes, size = 160 }: { strokes: Stroke[]; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: 16, overflow: 'hidden', backgroundColor: '#fff' }}>
      <Svg width={size} height={size} viewBox="0 0 300 300">
        {(strokes || []).map((s, i) => (
          <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}
