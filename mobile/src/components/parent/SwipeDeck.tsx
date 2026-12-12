import React, { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, Text, View } from 'react-native';
import Icon from '@/components/Icon';
import ReelPlayer from '@/components/ReelPlayer';
import { success, tap } from '@/lib/feedback';
import { mmss, PLATFORM_LABEL } from '@/lib/kid';
import { useLayout } from '@/lib/layout';
import { C, F } from '@/lib/theme';

// Tri des reels : glisser à droite pour garder, à gauche pour refuser ; ✕, Annuler et ✓ pour ceux qui ne swipent pas.
export default function SwipeDeck({ reels, onDecide, onUndo, dark = true, childAge }: { reels: any[]; onDecide: (reel: any, keep: boolean) => Promise<void> | void; onUndo: (reel: any) => Promise<void> | void; dark?: boolean; childAge?: number }) {
  const { width, tablet } = useLayout();
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState<{ reel: any; keep: boolean }[]>([]);
  const [stamp, setStamp] = useState<'keep' | 'refuse' | null>(null);
  const x = useRef(new Animated.Value(0)).current;
  const cardW = Math.min(tablet ? 440 : width - 64, 460);
  const cardH = cardW * 1.38;
  const current = reels[index];
  const nextReel = reels[index + 1];

  const decide = (keep: boolean) => {
    if (!current) return;
    tap();
    if (keep) success();
    const reel = current;
    Animated.timing(x, { toValue: keep ? width : -width, duration: 200, useNativeDriver: false }).start(() => {
      x.setValue(0);
      setStamp(null);
      setHistory((h) => [...h, { reel, keep }]);
      setIndex((i) => i + 1);
    });
    onDecide(reel, keep);
  };
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    tap();
    setHistory((h) => h.slice(0, -1));
    setIndex((i) => Math.max(0, i - 1));
    onUndo(last.reel);
  };
  const decideRef = useRef(decide);
  decideRef.current = decide;
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10,
        onPanResponderMove: (_, g) => {
          x.setValue(g.dx);
          setStamp(g.dx > 40 ? 'keep' : g.dx < -40 ? 'refuse' : null);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dx > 110) decideRef.current(true);
          else if (g.dx < -110) decideRef.current(false);
          else {
            setStamp(null);
            Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
          }
        },
      }),
    [x]
  );
  const kept = history.filter((h) => h.keep).length;
  const fg = dark ? '#fff' : C.nuit;
  const rotate = x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-12deg', '0deg', '12deg'] });

  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 14 }}>
      <Text style={{ fontFamily: F.pMedium, fontSize: 13, color: dark ? 'rgba(255,255,255,0.75)' : C.muted, alignSelf: 'stretch', textAlign: 'right' }}>
        {Math.min(index + 1, reels.length)} sur {reels.length} · {kept} gardé{kept > 1 ? 's' : ''}{history.length - kept ? `, ${history.length - kept} refusé${history.length - kept > 1 ? 's' : ''}` : ''}
      </Text>
      <View style={{ width: cardW, height: cardH }}>
        {nextReel ? (
          <View style={{ position: 'absolute', left: 14, right: -6, top: 12, bottom: -10, borderRadius: 22, backgroundColor: dark ? '#2A2F55' : C.ligne, transform: [{ rotate: '4deg' }] }} />
        ) : null}
        {current ? (
          <Animated.View {...responder.panHandlers} style={{ width: cardW, height: cardH, borderRadius: 22, overflow: 'hidden', backgroundColor: current.color || C.nuit, transform: [{ translateX: x }, { rotate }], shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 14, elevation: 8 }}>
            <ReelPlayer key={current.id} reel={current} active muted={false} />
            {/* Calque transparent : le geste de tri passe avant les lecteurs intégrés. */}
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, gap: 6, backgroundColor: 'rgba(14,16,36,0.62)' }}>
              <Text style={{ fontFamily: F.pMedium, fontSize: 12, color: 'rgba(255,255,255,0.85)' }}>{current.author}{PLATFORM_LABEL[current.via] ? ` · ${PLATFORM_LABEL[current.via]}` : ''}{current.duration ? ` · ${mmss(current.duration)}` : ''}</Text>
              <Text style={{ fontFamily: F.pBold, fontSize: 18, color: '#fff' }} numberOfLines={2}>{current.title}</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <View style={{ backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}>
                  <Text style={{ fontFamily: F.pSemi, fontSize: 11, color: '#fff' }}>Dès {current.minAge || childAge || 8} ans</Text>
                </View>
                {current.tags?.length ? current.tags.map((t: string) => (
                  <View key={t} style={{ backgroundColor: '#8A6100', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}>
                    <Text style={{ fontFamily: F.pSemi, fontSize: 11, color: '#fff' }}>{t}</Text>
                  </View>
                )) : (
                  <View style={{ backgroundColor: C.ok, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}>
                    <Text style={{ fontFamily: F.pSemi, fontSize: 11, color: '#fff' }}>Analyse : OK</Text>
                  </View>
                )}
              </View>
            </View>
            {stamp ? (
              <View pointerEvents="none" style={{ position: 'absolute', top: 18, [stamp === 'keep' ? 'left' : 'right']: 16, borderWidth: 3, borderColor: stamp === 'keep' ? C.ok : C.urgent, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2, backgroundColor: '#fff', transform: [{ rotate: stamp === 'keep' ? '-10deg' : '10deg' }] } as any}>
                <Text style={{ fontFamily: F.pBold, fontSize: 18, color: stamp === 'keep' ? C.ok : C.urgent, letterSpacing: 1 }}>{stamp === 'keep' ? 'GARDÉ' : 'REFUSÉ'}</Text>
              </View>
            ) : null}
          </Animated.View>
        ) : (
          <View style={{ width: cardW, height: cardH, borderRadius: 22, borderWidth: 2, borderStyle: 'dashed', borderColor: dark ? 'rgba(255,255,255,0.3)' : C.ligne, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 }}>
            <Icon name="check" size={40} color={dark ? '#fff' : C.ok} />
            <Text style={{ fontFamily: F.pBold, fontSize: 18, color: fg, textAlign: 'center' }}>Sélection triée</Text>
            <Text style={{ fontFamily: F.p, fontSize: 14, color: dark ? 'rgba(255,255,255,0.75)' : C.muted, textAlign: 'center' }}>{kept} reel{kept > 1 ? 's' : ''} arrive{kept > 1 ? 'nt' : ''} dans « Pour toi ».</Text>
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tablet ? 30 : 22, marginTop: 6 }}>
        <Pressable accessibilityLabel="Refuser" disabled={!current} onPress={() => decide(false)} style={{ width: tablet ? 76 : 64, height: tablet ? 76 : 64, borderRadius: 40, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: current ? 1 : 0.4, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, elevation: 4 }}>
          <Icon name="x" size={30} color={C.urgent} stroke={2.6} />
        </Pressable>
        <Pressable accessibilityLabel="Annuler le dernier choix" disabled={!history.length} onPress={undo} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: dark ? '#2A2F55' : '#fff', borderWidth: dark ? 0 : 1, borderColor: C.ligne, alignItems: 'center', justifyContent: 'center', opacity: history.length ? 1 : 0.4 }}>
          <Icon name="undo" size={20} color={fg} stroke={2} />
        </Pressable>
        <Pressable accessibilityLabel="Garder" disabled={!current} onPress={() => decide(true)} style={{ width: tablet ? 76 : 64, height: tablet ? 76 : 64, borderRadius: 40, backgroundColor: C.ok, alignItems: 'center', justifyContent: 'center', opacity: current ? 1 : 0.4, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, elevation: 4 }}>
          <Icon name="check" size={30} color="#fff" stroke={2.8} />
        </Pressable>
      </View>
      <Text style={{ fontFamily: F.p, fontSize: 12, color: dark ? 'rgba(255,255,255,0.6)' : C.muted }}>Glissez à droite pour garder, à gauche pour refuser</Text>
    </View>
  );
}
