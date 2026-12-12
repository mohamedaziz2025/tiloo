import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleProp, Switch, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';
import { C, F, shadowParent } from '@/lib/theme';
import Icon from '../Icon';

export const pt = {
  h1: { fontFamily: F.pBold, fontSize: 24, color: C.nuit, letterSpacing: -0.3 } as TextStyle,
  h2: { fontFamily: F.pSemi, fontSize: 20, color: C.nuit } as TextStyle,
  h3: { fontFamily: F.pBold, fontSize: 16, color: C.nuit } as TextStyle,
  body: { fontFamily: F.p, fontSize: 15, color: C.nuit, lineHeight: 21 } as TextStyle,
  semi: { fontFamily: F.pSemi, fontSize: 15, color: C.nuit } as TextStyle,
  muted: { fontFamily: F.p, fontSize: 13, color: C.muted, lineHeight: 18 } as TextStyle,
  label: { fontFamily: F.pBold, fontSize: 12, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.4 } as TextStyle,
};

export function confirmAction(title: string, message: string, onYes: () => void, yesLabel = 'Confirmer', destructive = false) {
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    if (window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: yesLabel, style: destructive ? 'destructive' : 'default', onPress: onYes },
  ]);
}

export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    window.alert(message ? `${title}\n\n${message}` : title);
  } else Alert.alert(title, message);
}

export function PScreen({ children, header, scroll = true, footer, contentStyle, refreshControl }: { children: React.ReactNode; header?: React.ReactNode; scroll?: boolean; footer?: React.ReactNode; contentStyle?: StyleProp<ViewStyle>; refreshControl?: any }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.brume }} edges={['top', 'left', 'right']}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={[{ paddingHorizontal: 20, paddingBottom: 110 }, contentStyle]} refreshControl={refreshControl} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}

export function PHeader({ title, subtitle, right, back = true, onBack }: { title: string; subtitle?: string; right?: React.ReactNode; back?: boolean; onBack?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 6, paddingBottom: 12, gap: 8 }}>
      {back ? (
        <Pressable
          accessibilityLabel="Retour"
          onPress={() => (onBack ? onBack() : router.canGoBack() ? router.back() : router.replace('/parent'))}
          style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chevronLeft" size={26} stroke={2} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1, paddingLeft: back ? 0 : 4 }}>
        {subtitle ? <Text style={[pt.muted, { fontFamily: F.pMedium }]}>{subtitle}</Text> : null}
        <Text style={pt.h1} numberOfLines={1}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style, onPress, padded = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; padded?: boolean }) {
  const s = [{ backgroundColor: '#fff', borderRadius: 16, padding: padded ? 16 : 0, overflow: 'hidden' as const }, shadowParent, style];
  if (onPress) return <Pressable onPress={onPress} style={({ pressed }) => [...s, { opacity: pressed ? 0.85 : 1 }]}>{children}</Pressable>;
  return <View style={s}>{children}</View>;
}

type BtnVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'ghost' | 'warning';
export function PButton({ label, onPress, variant = 'primary', icon, disabled, loading, style, small }: { label: string; onPress?: () => void; variant?: BtnVariant; icon?: string; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>; small?: boolean }) {
  const v = {
    primary: { bg: C.nuit, fg: '#fff', border: C.nuit },
    secondary: { bg: '#fff', fg: C.nuit, border: C.ligne },
    danger: { bg: '#fff', fg: C.urgent, border: C.urgentBorder },
    success: { bg: C.ok, fg: '#fff', border: C.ok },
    warning: { bg: C.urgent, fg: '#fff', border: C.urgent },
    ghost: { bg: 'transparent', fg: C.info, border: 'transparent' },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [{ minHeight: small ? 40 : 48, borderRadius: 12, backgroundColor: v.bg, borderWidth: 1, borderColor: v.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}>
      {loading ? <ActivityIndicator color={v.fg} /> : icon ? <Icon name={icon} size={18} color={v.fg} stroke={1.8} /> : null}
      <Text style={{ fontFamily: F.pSemi, fontSize: small ? 14 : 16, color: v.fg }}>{label}</Text>
    </Pressable>
  );
}

export function Tag({ label, color = C.lagonDark, bg = C.tintLagon, icon }: { label: string; color?: string; bg?: string; icon?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: bg, alignSelf: 'flex-start' }}>
      {icon ? <Icon name={icon} size={13} color={color} stroke={2} /> : null}
      <Text style={{ fontFamily: F.pSemi, fontSize: 12, color }}>{label}</Text>
    </View>
  );
}

// Une information n'est jamais portée par la couleur seule : icône + mot.
export const LEVELS: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  urgent: { label: 'Urgent', color: C.urgent, bg: C.urgentBg, icon: 'alert' },
  watch: { label: 'À regarder', color: C.watch, bg: C.watchBg, icon: 'eye' },
  info: { label: 'Info', color: C.info, bg: C.infoBg, icon: 'info' },
};
export function LevelTag({ level }: { level: string }) {
  const l = LEVELS[level] || LEVELS.info;
  return <Tag label={l.label} color={l.color} bg={l.bg} icon={l.icon} />;
}

export function Chip({ label, selected, onPress, dot }: { label: string; selected?: boolean; onPress?: () => void; dot?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{ minHeight: 40, borderRadius: 20, backgroundColor: selected ? C.nuit : '#fff', borderWidth: 1, borderColor: selected ? C.nuit : C.ligne, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 }}>
      {dot ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot, borderWidth: selected ? 1 : 0, borderColor: '#fff' }} /> : null}
      <Text style={{ fontFamily: F.pSemi, fontSize: 14, color: selected ? '#fff' : C.nuit }}>{label}</Text>
    </Pressable>
  );
}

// Sélecteur d'enfant en haut des écrans, pastille de couleur par enfant.
export function ChildSelector({ items, value, onChange, all = true }: { items: any[]; value: string | null; onChange: (id: string | null) => void; all?: boolean }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingBottom: 12 }}>
      {all ? <Chip label="Tous" selected={!value} onPress={() => onChange(null)} dot={C.nuit} /> : null}
      {items.map((c) => (
        <Chip key={c._id || c.id} label={`${c.firstName}${c.age ? ` · ${c.age} ans` : ''}`} selected={value === (c._id || c.id)} dot={c.color} onPress={() => onChange(c._id || c.id)} />
      ))}
    </ScrollView>
  );
}

export function Row({ icon, iconColor = C.nuit, iconBg, title, subtitle, right, onPress, left, chevron = !!onPress, border = true }: { icon?: string; iconColor?: string; iconBg?: string; title: string; subtitle?: string; right?: React.ReactNode; onPress?: () => void; left?: React.ReactNode; chevron?: boolean; border?: boolean }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: border ? 1 : 0, borderTopColor: C.ligne, backgroundColor: pressed ? C.brume : 'transparent', minHeight: 56 })}>
      {left}
      {icon ? (
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: iconBg || C.brume, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={20} color={iconColor} stroke={1.8} />
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={pt.semi} numberOfLines={2}>{title}</Text>
        {subtitle ? <Text style={pt.muted} numberOfLines={3}>{subtitle}</Text> : null}
      </View>
      {right}
      {chevron ? <Icon name="chevronRight" size={18} color={C.muted} stroke={1.8} /> : null}
    </Pressable>
  );
}

// Chaque réglage est expliqué en une phrase.
export function ToggleRow({ title, subtitle, value, onChange, border = true, disabled }: { title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void; border?: boolean; disabled?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: border ? 1 : 0, borderTopColor: C.ligne, minHeight: 56 }}>
      <View style={{ flex: 1 }}>
        <Text style={pt.semi}>{title}</Text>
        {subtitle ? <Text style={pt.muted}>{subtitle}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: C.ok, false: C.ligne }} thumbColor="#fff" />
    </View>
  );
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 999, suffix = '' }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; suffix?: string }) {
  const btn = (icon: string, delta: number) => (
    <Pressable accessibilityLabel={delta > 0 ? 'Plus' : 'Moins'} onPress={() => onChange(Math.min(max, Math.max(min, value + delta)))} style={{ width: 40, height: 40, borderRadius: 10, borderWidth: 1, borderColor: C.ligne, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}>
      <Icon name={icon} size={18} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {btn('minus', -step)}
      <Text style={[pt.h3, { minWidth: 64, textAlign: 'center' }]}>{value}{suffix}</Text>
      {btn('plus', step)}
    </View>
  );
}

export function Segmented({ options, value, onChange }: { options: { value: any; label: string; icon?: string }[]; value: any; onChange: (v: any) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.brume, borderRadius: 12, padding: 4, borderWidth: 1, borderColor: C.ligne }}>
      {options.map((o) => (
        <Pressable key={String(o.value)} onPress={() => onChange(o.value)} style={{ flex: 1, minHeight: 40, borderRadius: 9, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: value === o.value ? '#fff' : 'transparent', ...(value === o.value ? shadowParent : {}) }}>
          {o.icon ? <Icon name={o.icon} size={14} color={C.muted} stroke={2} /> : null}
          <Text style={{ fontFamily: value === o.value ? F.pSemi : F.pMedium, fontSize: 14, color: C.nuit }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Field({ label, hint, ...props }: TextInputProps & { label?: string; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={[pt.semi, { fontSize: 14 }]}>{label}</Text> : null}
      <TextInput placeholderTextColor="#9AA0B4" {...props} style={[{ minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: C.ligne, backgroundColor: '#fff', paddingHorizontal: 14, fontFamily: F.p, fontSize: 16, color: C.nuit }, props.multiline ? { minHeight: 110, paddingTop: 12, textAlignVertical: 'top' } : null, props.style]} />
      {hint ? <Text style={pt.muted}>{hint}</Text> : null}
    </View>
  );
}

export function Section({ title, action, onAction, children, style }: { title: string; action?: string; onAction?: () => void; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginTop: 22 }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <Text style={pt.h3}>{title}</Text>
        {action ? (
          <Pressable onPress={onAction} hitSlop={10}>
            <Text style={{ fontFamily: F.pSemi, fontSize: 14, color: C.info }}>{action}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function Empty({ icon = 'check', title, text }: { icon?: string; title: string; text?: string }) {
  return (
    <View style={{ alignItems: 'center', padding: 28, gap: 8 }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.okBg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} color={C.ok} />
      </View>
      <Text style={[pt.h3, { textAlign: 'center' }]}>{title}</Text>
      {text ? <Text style={[pt.muted, { textAlign: 'center' }]}>{text}</Text> : null}
    </View>
  );
}

export function Ring({ value, max, size = 84, color = C.mandarine, label, sub }: { value: number; max: number; size?: number; color?: string; label?: string; sub?: string }) {
  const r = size * 0.4;
  const circ = 2 * Math.PI * r;
  const p = Math.min(1, max ? value / max : 0);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} accessibilityLabel={`${value} sur ${max}`}>
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={C.ligne} strokeWidth={size * 0.107} />
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={size * 0.107} strokeLinecap="round" strokeDasharray={`${circ * p} ${circ}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <SvgText x={size / 2} y={size / 2 - 2} textAnchor="middle" fontWeight="700" fontSize={size * 0.21} fill={C.nuit}>{label ?? value}</SvgText>
      {sub ? <SvgText x={size / 2} y={size / 2 + size * 0.17} textAnchor="middle" fontSize={size * 0.13} fill={C.muted}>{sub}</SvgText> : null}
    </Svg>
  );
}

export function Bars({ data, color = C.lagon, height = 90 }: { data: { label: string; value: number }[]; color?: string; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: height + 22 }}>
      {data.map((d, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <View style={{ width: '70%', height: Math.max(4, (d.value / max) * height), backgroundColor: i === data.length - 1 ? C.mandarine : color, borderRadius: 6 }} />
          <Text style={[pt.muted, { fontSize: 11 }]}>{d.label}</Text>
        </View>
      ))}
    </View>
  );
}

export function Loader() {
  return (
    <View style={{ padding: 40, alignItems: 'center' }}>
      <ActivityIndicator color={C.nuit} />
    </View>
  );
}

export function ErrorText({ text }: { text?: string | null }) {
  if (!text) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.urgentBg, padding: 12, borderRadius: 12, marginTop: 10 }}>
      <Icon name="alert" size={18} color={C.urgent} />
      <Text style={[pt.body, { color: C.urgentText, flex: 1 }]}>{text}</Text>
    </View>
  );
}
