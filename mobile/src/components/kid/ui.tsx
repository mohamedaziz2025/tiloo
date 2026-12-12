import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { tap } from '@/lib/feedback';
import { C, darkOf, F, textOn } from '@/lib/theme';
import { speak } from '@/lib/voice';
import Icon from '../Icon';
import { StarShape } from '../Tiloo';

// Bouton enfant avec « socle » : ombre pleine dans la variante foncée, qui s'enfonce à l'appui.
export function KidButton({
  label, icon, color = C.mandarine, dark, onPress, disabled, small, style, textColor, loading, accessibilityLabel,
}: {
  label?: string; icon?: string; color?: string; dark?: string; onPress?: () => void; disabled?: boolean; small?: boolean;
  style?: StyleProp<ViewStyle>; textColor?: string; loading?: boolean; accessibilityLabel?: string;
}) {
  const base = dark || darkOf(color);
  const fg = textColor || textOn(color);
  const h = small ? 52 : 62;
  return (
    <View style={[{ borderRadius: h / 2, backgroundColor: disabled ? '#C9CCD8' : base, paddingBottom: 5 }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || label}
        disabled={disabled || loading}
        onPress={() => {
          tap();
          onPress?.();
        }}
        style={({ pressed }) => ({
          minHeight: h, borderRadius: h / 2, backgroundColor: disabled ? '#E3E5EE' : color,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 22,
          transform: [{ translateY: pressed ? 4 : 0 }],
        })}>
        {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={small ? 22 : 26} color={disabled ? C.mutedKid : fg} stroke={2.6} /> : null}
        {label ? <Text style={{ fontFamily: F.title, fontSize: small ? 19 : 21, color: disabled ? C.mutedKid : fg }}>{label}</Text> : null}
      </Pressable>
    </View>
  );
}

// Grande tuile d'univers (Défis, Discuter, Missions…).
export function UniverseTile({ label, icon, color, dark, badge, onPress, style }: { label: string; icon: string; color: string; dark: string; badge?: number; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const fg = textOn(color);
  return (
    <View style={[{ flex: 1, borderRadius: 24, backgroundColor: dark, paddingBottom: 5 }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={badge ? `${label}, ${badge} nouveau` : label}
        onPress={() => {
          tap();
          onPress();
        }}
        style={({ pressed }) => ({ minHeight: 112, borderRadius: 24, backgroundColor: color, alignItems: 'center', justifyContent: 'center', gap: 6, transform: [{ translateY: pressed ? 4 : 0 }] })}>
        <Icon name={icon} size={36} color={fg} stroke={2.4} />
        <Text style={{ fontFamily: F.title, fontSize: 19, color: fg }}>{label}</Text>
        {badge ? (
          <View style={{ position: 'absolute', top: 8, right: 10, minWidth: 26, height: 26, borderRadius: 13, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
            <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: dark }}>{badge}</Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

// Compteur d'étoiles cliquable : il ouvre la boutique.
export function StarPill({ count, onPress, size = 'md' }: { count: number; onPress?: () => void; size?: 'sm' | 'md' }) {
  const sm = size === 'sm';
  return (
    <Pressable onPress={onPress} accessibilityLabel={`${count} étoiles`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.citron, paddingVertical: sm ? 4 : 6, paddingHorizontal: sm ? 10 : 14, borderRadius: 20, borderBottomWidth: 3, borderBottomColor: C.citronDark }}>
      <Icon name="star" size={sm ? 16 : 20} color={C.nuit} stroke={2.2} />
      <Text style={{ fontFamily: F.logo, fontSize: sm ? 16 : 20, color: C.nuit }}>{count}</Text>
    </Pressable>
  );
}

// Trophées : monnaie des défis, séparée des étoiles (Nuit).
export function TrophyPill({ count, onPress, size = 'md' }: { count: number; onPress?: () => void; size?: 'sm' | 'md' }) {
  const sm = size === 'sm';
  return (
    <Pressable onPress={onPress} accessibilityLabel={`${count} trophées`} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.nuit, paddingVertical: sm ? 4 : 6, paddingHorizontal: sm ? 10 : 14, borderRadius: 20 }}>
      <Icon name="trophy" size={sm ? 14 : 18} color={C.citron} stroke={2.2} />
      <Text style={{ fontFamily: F.logo, fontSize: sm ? 15 : 19, color: '#fff' }}>{count}</Text>
    </Pressable>
  );
}

// Jauge (récompense visée, progrès par matière, étapes).
export function Gauge({ value, color = C.nuit, track = 'rgba(255,255,255,0.6)', height = 12 }: { value: number; color?: string; track?: string; height?: number }) {
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

const REWARD_ICON: Record<string, string> = { gift: 'gift', bike: 'bike', cake: 'cake', film: 'video', video: 'video', utensils: 'utensils', music: 'music', spark: 'spark', moon: 'moon', star: 'star', clock: 'clock', ticket: 'ticket' };
export const rewardIcon = (i?: string) => REWARD_ICON[i || 'gift'] || 'gift';

// « Ma prochaine récompense » : premier élément de l'accueil, avec la jauge des étoiles.
export function GoalCard({ goal, stars, onPress, big }: { goal: any; stars: number; onPress?: () => void; big?: boolean }) {
  if (!goal) return null;
  return (
    <Pressable onPress={onPress} accessibilityLabel={`Ma prochaine récompense : ${goal.title}`} style={({ pressed }) => ({ backgroundColor: C.citronDark, borderRadius: 26, paddingBottom: 5, transform: [{ translateY: pressed ? 3 : 0 }] })}>
      <View style={{ backgroundColor: C.citron, borderRadius: 26, padding: big ? 20 : 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: big ? 72 : 60, height: big ? 72 : 60, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={rewardIcon(goal.icon)} size={big ? 36 : 30} color={goal.color && goal.color !== C.citron ? goal.color : C.lavandeDark} stroke={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.nuit, letterSpacing: 0.6 }}>MA PROCHAINE RÉCOMPENSE</Text>
            <Text style={{ fontFamily: F.logo, fontSize: big ? 30 : 24, lineHeight: big ? 34 : 28, color: C.nuit }}>{goal.title}</Text>
          </View>
        </View>
        <Gauge value={Math.min(1, stars / goal.cost)} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.nuit }}>{Math.min(stars, goal.cost)} / {goal.cost}</Text>
          <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.nuit }}>{goal.cost > stars ? `Plus que ${goal.cost - stars} étoiles` : 'Tu peux l’avoir !'}</Text>
        </View>
      </View>
    </Pressable>
  );
}

// Chaque texte de l'espace enfant peut être lu à voix haute par un appui long.
export function SpeakText({ children, style, numberOfLines, say }: { children: React.ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number; say?: string }) {
  return (
    <Text style={style} numberOfLines={numberOfLines} onLongPress={() => { tap(); speak(say || String(Array.isArray(children) ? children.join('') : children)); }} suppressHighlighting>
      {children}
    </Text>
  );
}

// Gros bouton pilule « jouet » (boutique, missions, discussions) : ombre pleine de 4 à 5 px.
export function Pill({ label, onPress, color = C.citron, icon, small, style, disabled }: { label: string; onPress?: () => void; color?: string; icon?: string; small?: boolean; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const h = small ? 38 : 50;
  return (
    <View style={[{ borderRadius: h / 2, backgroundColor: disabled ? '#C9CCD8' : darkOf(color), paddingBottom: 4 }, style]}>
      <Pressable disabled={disabled} accessibilityRole="button" accessibilityLabel={label} onPress={() => { tap(); onPress?.(); }} style={({ pressed }) => ({ minHeight: h, borderRadius: h / 2, backgroundColor: disabled ? C.ligne : color, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: small ? 14 : 20, transform: [{ translateY: pressed ? 3 : 0 }] })}>
        {icon ? <Icon name={icon} size={small ? 16 : 20} color={textOn(color)} stroke={2.4} /> : null}
        <Text style={{ fontFamily: F.kidBold, fontSize: small ? 14 : 17, color: disabled ? C.mutedKid : textOn(color) }}>{label}</Text>
      </Pressable>
    </View>
  );
}

// En-tête d'un onglet : grand titre, et à droite le compteur d'étoiles.
export function TabTitle({ title, right, sub }: { title: string; right?: React.ReactNode; sub?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <SpeakText style={{ fontFamily: F.logo, fontSize: 30, lineHeight: 34, color: C.nuit, flexShrink: 1 }}>{title}</SpeakText>
        {right}
      </View>
      {sub ? <SpeakText style={{ fontFamily: F.kidBold, fontSize: 14, color: C.encre }}>{sub}</SpeakText> : null}
    </View>
  );
}

// Bouton haut-parleur : tout texte peut être lu à voix haute.
export function SpeakButton({ text, color = C.lagon, size = 44 }: { text: string; color?: string; size?: number }) {
  const [on, setOn] = useState(false);
  return (
    <Pressable
      accessibilityLabel="Écouter"
      onPress={() => {
        tap();
        setOn(true);
        speak(text, { onDone: () => setOn(false) });
      }}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: on ? C.lagonDark : color, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="speaker" size={size * 0.5} color={on ? '#fff' : C.nuit} stroke={2.4} />
    </Pressable>
  );
}

// Bulle de Tiloo avec bouton Écouter.
export function Bubble({ text, style, tail = 'left', size = 19 }: { text: string; style?: StyleProp<ViewStyle>; tail?: 'left' | 'none'; size?: number }) {
  return (
    <View style={[{ backgroundColor: '#fff', borderRadius: 22, borderBottomLeftRadius: tail === 'left' ? 6 : 22, padding: 14, paddingRight: 30 }, style]}>
      <Text style={{ fontFamily: F.kidBold, fontSize: size, lineHeight: size * 1.3, color: C.nuit }}>{text}</Text>
      <View style={{ position: 'absolute', right: -6, top: -14 }}>
        <SpeakButton text={text} />
      </View>
    </View>
  );
}

// Le soleil remplace l'horloge : il descend avec le temps restant.
export function SunMeter({ ratio, evening }: { ratio: number; evening?: boolean }) {
  const t = Math.max(0, Math.min(1, ratio));
  const x = 10 + (1 - t) * 100;
  const yPos = 30 - Math.sin(Math.PI * (0.08 + t * 0.84)) * 26;
  return (
    <Svg width={120} height={34} viewBox="0 0 120 34">
      <Path d="M4 30h112" stroke={C.ligne} strokeWidth={3} strokeLinecap="round" />
      <Path d="M10 30Q60 -6 110 30" stroke="#FFE7A3" strokeWidth={3} fill="none" strokeDasharray="4 6" strokeLinecap="round" />
      <Circle cx={x} cy={Math.min(yPos, 26)} r={9} fill={t < 0.15 || evening ? '#FF9F5A' : C.citron} stroke={C.citronDark} strokeWidth={1.5} />
    </Svg>
  );
}

export function sunText(state: any) {
  if (!state) return ['', ''];
  if (state.phase === 'paused') return ['C’est la pause', 'Tiloo t’attend'];
  if (state.phase === 'closed') return ['Tiloo se repose', 'On se retrouve bientôt'];
  if (state.phase === 'timeup') return ['Le soleil est couché', 'On termine tranquillement'];
  if (state.phase === 'two') return ['Le soleil se couche', 'C’est la dernière activité'];
  if (state.phase === 'five') return ['Le soleil descend', 'Encore un petit moment'];
  if (state.phase === 'ten') return ['Le soleil descend', 'Encore un jeu ou deux'];
  if (state.ratio > 0.5) return ['Le soleil est encore haut', 'Tu as du temps pour jouer'];
  return ['Le soleil descend doucement', 'Tu as encore du temps'];
}

// En-tête enfant : retour toujours visible en haut à gauche.
export function KidHeader({ title, right, color = C.nuit, onBack, light }: { title?: string; right?: React.ReactNode; color?: string; onBack?: () => void; light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 }}>
      <Pressable
        accessibilityLabel="Retour"
        onPress={() => {
          tap();
          if (onBack) onBack();
          else if (router.canGoBack()) router.back();
          else router.replace('/child');
        }}
        style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: light ? 'rgba(255,255,255,0.18)' : '#fff', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="chevronLeft" size={30} color={light ? '#fff' : C.nuit} stroke={3} />
      </Pressable>
      {title ? <Text style={{ flex: 1, fontFamily: F.logo, fontSize: 28, color: light ? '#fff' : color }} numberOfLines={1}>{title}</Text> : <View style={{ flex: 1 }} />}
      {right}
    </View>
  );
}

export function KidScreen({ children, bg = C.creme, scroll = true, header, footer, contentStyle, edges }: { children: React.ReactNode; bg?: string; scroll?: boolean; header?: React.ReactNode; footer?: React.ReactNode; contentStyle?: StyleProp<ViewStyle>; edges?: any }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={edges || ['top', 'left', 'right']}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={[{ paddingHorizontal: 20, paddingBottom: 120 }, contentStyle]} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}

export function KidCard({ children, style, onPress, color = '#fff' }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; color?: string }) {
  const content = <View style={[{ backgroundColor: color, borderRadius: 24, padding: 16 }, style]}>{children}</View>;
  if (!onPress) return content;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      {content}
    </Pressable>
  );
}

export const kt = {
  h1: { fontFamily: F.logo, fontSize: 32, color: C.nuit } as TextStyle,
  h2: { fontFamily: F.title, fontSize: 26, color: C.nuit } as TextStyle,
  h3: { fontFamily: F.title, fontSize: 21, color: C.nuit, lineHeight: 24 } as TextStyle,
  body: { fontFamily: F.kidBold, fontSize: 19, color: C.nuit, lineHeight: 25 } as TextStyle,
  small: { fontFamily: F.kid, fontSize: 16, color: C.encre } as TextStyle,
  label: { fontFamily: F.kidBold, fontSize: 15, color: C.encre, textTransform: 'uppercase', letterSpacing: 0.5 } as TextStyle,
};

// Rangée d'étoiles pour le quota de vidéos restant.
export function QuotaStars({ remaining, quota }: { remaining: number; quota: number }) {
  const shown = Math.min(quota, 15);
  const filled = Math.round((remaining / Math.max(quota, 1)) * shown);
  return (
    <View style={{ flexDirection: 'row', gap: 2, flexWrap: 'wrap', maxWidth: 170 }} accessibilityLabel={`Encore ${remaining} vidéos`}>
      {Array.from({ length: shown }).map((_, i) => (
        <StarShape key={i} size={11} fill={i < filled ? C.citron : 'rgba(255,255,255,0.35)'} stroke={i < filled ? C.citronDark : 'transparent'} />
      ))}
    </View>
  );
}

export function Loading({ color = C.mandarine }: { color?: string }) {
  return (
    <View style={{ padding: 40, alignItems: 'center' }}>
      <ActivityIndicator size="large" color={color} />
    </View>
  );
}

// Choix illustré (quiz, passions…).
export function ChoiceCard({ emoji, label, selected, onPress, color = C.lagon, correct, wrong }: { emoji?: string; label: string; selected?: boolean; onPress: () => void; color?: string; correct?: boolean; wrong?: boolean }) {
  const bg = correct ? C.menthe : wrong ? '#FFD9D9' : selected ? color : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ backgroundColor: bg, borderRadius: 22, padding: 14, minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 3, borderColor: selected || correct ? darkOf(correct ? C.menthe : color) : 'transparent', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      {emoji ? <Text style={{ fontSize: 30 }}>{emoji}</Text> : null}
      <Text style={{ flex: 1, fontFamily: F.title, fontSize: 20, color: C.nuit }}>{label}</Text>
      {correct ? <Icon name="check" color={C.nuit} stroke={3} /> : null}
    </Pressable>
  );
}
