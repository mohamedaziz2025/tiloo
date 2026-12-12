import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C } from '@/lib/theme';
import { PHeader, pt } from './ui';

// Gabarit des écrans d'installation : une étape, une action principale en bas.
export default function Shell({ step, total = 11, title, subtitle, children, footer, back = true, bg = C.brume }: { step?: number; total?: number; title: string; subtitle?: string; children?: React.ReactNode; footer?: React.ReactNode; back?: boolean; bg?: string }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {back ? <PHeader title="" back /> : <View style={{ height: 56 }} />}
          {step ? (
            <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: C.ligne, marginRight: 24, marginLeft: back ? -8 : 24 }}>
              <View style={{ width: `${(step / total) * 100}%`, height: 6, borderRadius: 3, backgroundColor: C.mandarine }} />
            </View>
          ) : null}
        </View>
        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8, gap: 16 }} keyboardShouldPersistTaps="handled">
          <Text style={[pt.h1, { fontSize: 26 }]}>{title}</Text>
          {subtitle ? <Text style={[pt.body, { color: C.muted }]}>{subtitle}</Text> : null}
          {children}
        </ScrollView>
        {footer ? <View style={{ padding: 24, paddingTop: 8, gap: 10 }}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
