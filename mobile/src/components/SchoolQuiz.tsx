import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { Gauge, SpeakButton } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { success, tap, warn } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { C, F } from '@/lib/theme';
import { stopSpeaking } from '@/lib/voice';

export type SchoolQuestion = { q: string; options: string[]; answer: number; explain?: string; topic?: string; subject?: string };
export type QuizResult = { score: number; total: number; earned: number; answers: number[] };

// 24 · Question, 25 · Correction : consigne lisible et écoutable, 4 réponses en grandes cartes,
// bonne réponse = étoiles, erreur = explication courte. Sur tablette, réponses en grille 2 × 2.
export default function SchoolQuiz({
  questions, label, onAnswer, onFinish, onClose, rewardLabel = 'étoiles',
}: {
  questions: SchoolQuestion[];
  label?: string;
  onAnswer?: (correct: boolean, index: number) => Promise<number | void> | number | void;
  onFinish: (r: QuizResult) => void;
  onClose: () => void;
  rewardLabel?: 'étoiles' | 'trophées';
}) {
  const { tablet, gutter, k } = useLayout();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [gain, setGain] = useState(0);
  const score = useRef(0);
  const earned = useRef(0);
  const answers = useRef<number[]>([]);
  const q = questions[i];
  useEffect(() => () => {
    stopSpeaking();
  }, []);
  if (!q) return null;
  const right = picked !== null && picked === q.answer;
  const choose = async (n: number) => {
    if (picked !== null) return;
    setPicked(n);
    answers.current[i] = n;
    const ok = n === q.answer;
    if (ok) {
      success();
      score.current += 1;
    } else warn();
    const got = (await onAnswer?.(ok, i)) || 0;
    earned.current += got || 0;
    setGain(got || 0);
  };
  const next = () => {
    tap();
    if (i + 1 >= questions.length) return onFinish({ score: score.current, total: questions.length, earned: earned.current, answers: answers.current });
    setPicked(null);
    setGain(0);
    setI(i + 1);
  };
  const grid = tablet || q.options.every((o) => o.length <= 8);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.coton }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingTop: 8 }}>
        <Pressable accessibilityLabel="Quitter" onPress={() => { tap(); onClose(); }} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', borderWidth: 1, borderColor: C.ligne, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="x" size={22} stroke={2.4} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Gauge value={(i + (picked !== null ? 1 : 0)) / questions.length} color={C.menthe} track={C.ligne} height={10} />
        </View>
        <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.nuit }}>{i + 1}/{questions.length}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: gutter, gap: 12 * k }}>
        <View style={{ backgroundColor: '#fff', borderRadius: 22, padding: 18 * k, flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <View style={{ flex: 1, gap: 6 }}>
            {label ? <Text style={{ fontFamily: F.kidBold, fontSize: 12 * k, color: C.mentheDark, letterSpacing: 0.6 }}>{label.toUpperCase()}</Text> : null}
            <Text style={{ fontFamily: F.logo, fontSize: (q.q.length > 70 ? 21 : 26) * k, lineHeight: (q.q.length > 70 ? 26 : 31) * k, color: C.nuit }}>{q.q}</Text>
          </View>
          <SpeakButton text={`${q.q} ${q.options.join(', ')}`} />
        </View>
        <View style={grid ? { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' } : { gap: 10 }}>
          {q.options.map((o, n) => {
            const isRight = picked !== null && n === q.answer;
            const isWrong = picked === n && n !== q.answer;
            return (
              <Pressable
                key={n}
                accessibilityRole="button"
                accessibilityLabel={o}
                onPress={() => choose(n)}
                style={({ pressed }) => ({
                  width: grid ? '48.5%' : undefined, minHeight: grid ? (tablet ? 130 : 84) : 58, borderRadius: 18, backgroundColor: isRight ? C.tintMenthe : isWrong ? C.urgentBg : '#fff',
                  borderWidth: 2, borderColor: isRight ? C.ok : isWrong ? C.urgentBorder : C.ligne, flexDirection: 'row', alignItems: 'center', justifyContent: grid ? 'center' : 'space-between',
                  paddingHorizontal: 16, opacity: picked !== null && !isRight && !isWrong ? 0.6 : 1, transform: [{ scale: pressed ? 0.98 : 1 }],
                })}>
                <Text style={{ fontFamily: F.title, fontSize: (grid && tablet ? 30 : 20), color: C.nuit, textAlign: grid ? 'center' : 'left', flexShrink: 1 }}>{o}</Text>
                {isRight && !grid ? <Icon name="check" color={C.ok} stroke={3} /> : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      {picked !== null ? (
        <View style={{ backgroundColor: right ? C.tintMenthe : C.tintMandarine, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: gutter, paddingBottom: 26, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Tiloo size={52} mood={right ? 'proud' : 'encouraging'} bounce={false} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.logo, fontSize: 22, color: right ? C.mentheDark : C.mandarineDark }}>{right ? 'Bien joué !' : 'Presque !'}</Text>
              <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.nuit }}>
                {right && gain ? `⭐ +${gain} ${rewardLabel} · ` : ''}{right ? q.explain : `La bonne réponse : ${q.options[q.answer]}. ${q.explain || ''}`}
              </Text>
            </View>
          </View>
          <Pressable onPress={next} accessibilityRole="button" style={({ pressed }) => ({ minHeight: 50, borderRadius: 16, backgroundColor: right ? C.menthe : C.mandarine, borderBottomWidth: 4, borderBottomColor: right ? C.mentheDark : C.mandarineDark, alignItems: 'center', justifyContent: 'center', transform: [{ translateY: pressed ? 2 : 0 }] })}>
            <Text style={{ fontFamily: F.title, fontSize: 18, color: C.nuit }}>{i + 1 >= questions.length ? 'Voir mon score' : 'Question suivante'}</Text>
          </Pressable>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
