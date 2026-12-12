import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Celebrate from '@/components/Celebrate';
import { KidButton, Loading, SpeakText } from '@/components/kid/ui';
import SchoolQuiz, { QuizResult } from '@/components/SchoolQuiz';
import Tiloo from '@/components/Tiloo';
import { isPremiumError } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { useSession } from '@/lib/childSession';
import { C, F } from '@/lib/theme';

const LABEL: Record<string, string> = { maths: 'Maths', francais: 'Français', anglais: 'Anglais', hg: 'Histoire-géo', sciences: 'Sciences', logique: 'Logique' };
const TOPIC: Record<string, string> = { fractions: 'Fractions', capitales: 'Capitales', planetes: 'Planètes', conjugaison: 'Conjugaison', vocabulaire: 'Vocabulaire', suites: 'Suites logiques' };

// 24 · Question, 25 · Correction, 26 · Fin de partie : score, étoiles gagnées, « plus que 40 pour ta récompense ».
export default function SchoolGame() {
  const { subject, topic } = useLocalSearchParams<{ subject: string; topic?: string; daily?: string }>();
  const { kid, child, setChild } = useAuth();
  const session = useSession();
  const [qs, setQs] = useState<any>(null);
  const [end, setEnd] = useState<any>(null);
  // Matière fermée (402) ou souci réseau : on l'explique au lieu de tourner sans fin.
  const [fail, setFail] = useState<{ text: string; closed: boolean } | null>(null);
  const start = React.useRef(Date.now());
  const load = useCallback(async () => {
    setQs(null);
    setEnd(null);
    setFail(null);
    start.current = Date.now();
    const d = await kid.get(`/play/school/${subject}/questions?n=10${topic ? `&topic=${topic}` : ''}`).catch((e: any) => {
      setFail({ text: e.message, closed: isPremiumError(e) });
      return null;
    });
    setQs(d);
  }, [kid, subject, topic]);
  useEffect(() => {
    load();
  }, [load]);

  const answer = async (correct: boolean) => {
    const r = await kid.post('/play/school/answer', { subject, correct }).catch(() => null);
    if (r?.total !== undefined && child) setChild({ ...child, stars: r.total });
    return r?.stars || 0;
  };
  const finish = async (r: QuizResult) => {
    const f = await kid.post('/play/school/finish', { subject, score: r.score, total: r.total, earned: r.earned, durationSec: Math.round((Date.now() - start.current) / 1000) }).catch(() => ({}));
    setEnd({ ...r, ...f });
  };

  if (end) {
    const great = end.score / end.total >= 0.8;
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: great ? C.menthe : C.coton, padding: 24, justifyContent: 'center', alignItems: 'center', gap: 14 }}>
        {great ? <Celebrate /> : null}
        <Tiloo size={150} mood={great ? 'proud' : 'encouraging'} />
        <Text style={{ fontFamily: F.logo, fontSize: 52, color: C.nuit }}>{end.score}/{end.total}</Text>
        <SpeakText style={{ fontFamily: F.title, fontSize: 24, color: C.nuit, textAlign: 'center' }}>{great ? 'Bravo, quelle partie !' : end.score ? 'Bien joué, tu progresses !' : 'On réessaie ensemble ?'}</SpeakText>
        <View style={{ backgroundColor: '#fff', borderRadius: 22, padding: 16, alignSelf: 'stretch', gap: 4 }}>
          <Text style={{ fontFamily: F.logo, fontSize: 22, color: C.nuit, textAlign: 'center' }}>⭐ +{end.earned} étoiles</Text>
          {end.goalPhrase ? <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.encre, textAlign: 'center' }}>{end.goalPhrase.charAt(0).toUpperCase() + end.goalPhrase.slice(1)}</Text> : null}
          {end.today >= end.cap ? <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre, textAlign: 'center' }}>Tu as gagné toutes les étoiles de jeux du jour. Les missions en rapportent encore !</Text> : null}
        </View>
        <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 6 }}>
          <KidButton label="Rejouer" icon="refresh" color={C.nuit} onPress={() => { if (!session.activityDone()) load(); }} />
          <KidButton small label="Retour aux jeux" color="#fff" onPress={() => { if (!session.activityDone()) router.back(); }} />
        </View>
      </SafeAreaView>
    );
  }
  if (fail) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.coton, padding: 24, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
        <Tiloo size={140} mood="thinking" />
        <SpeakText style={{ fontFamily: F.title, fontSize: 22, color: C.nuit, textAlign: 'center' }}>{fail.closed ? 'Cette matière n’est pas encore ouverte pour toi.' : fail.text}</SpeakText>
        <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 6 }}>
          {!fail.closed ? <KidButton label="Réessayer" icon="refresh" color={C.nuit} onPress={load} /> : null}
          <KidButton small label="Retour aux jeux" color="#fff" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }
  if (!qs) return <SafeAreaView style={{ flex: 1, backgroundColor: C.coton, justifyContent: 'center' }}><Loading color={C.menthe} /></SafeAreaView>;
  return (
    <SchoolQuiz
      questions={qs.questions}
      label={`${LABEL[subject] || subject}${topic && TOPIC[topic] ? ` · ${TOPIC[topic]}` : ''} · ${qs.grade}`}
      onAnswer={answer}
      onFinish={finish}
      onClose={() => router.back()}
    />
  );
}
