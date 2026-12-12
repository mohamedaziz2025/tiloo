import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { KidHeader, Pill, SpeakText } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { success, tap } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { C, F, textOn } from '@/lib/theme';

const TYPES = [
  { kind: 'quiz', label: 'Quiz', icon: 'help', color: C.lagon, proof: 'Le score s’affiche dans la conversation' },
  { kind: 'drawing', label: 'Dessin', icon: 'drawing', color: C.lavande, proof: 'Preuve : un dessin dans Tiloo' },
  { kind: 'riddle', label: 'Devinette sonore', icon: 'ear', color: C.mandarine, proof: 'Écouter le son et trouver la réponse' },
  { kind: 'photo', label: 'Défi photo', icon: 'camera', color: C.menthe, proof: 'Preuve : une photo' },
  { kind: 'audio', label: 'Défi audio', icon: 'mic', color: C.citron, proof: 'Preuve : un enregistrement' },
  { kind: 'video', label: 'Défi vidéo', icon: 'video', color: C.mandarine, proof: 'Preuve : une courte vidéo' },
];
const SUBJECTS = [
  { key: 'hg', label: 'Capitales', topic: 'capitales', title: 'Quiz des capitales' },
  { key: 'sciences', label: 'Planètes', topic: 'planetes', title: 'Quiz des planètes' },
  { key: 'maths', label: 'Calcul', topic: 'multiplication', title: 'Duel de calcul' },
  { key: 'francais', label: 'Français', topic: 'conjugaison', title: 'Quiz de conjugaison' },
  { key: 'anglais', label: 'Anglais', topic: 'vocabulaire', title: 'Quiz d’anglais' },
];
const TROPHIES = [10, 20, 30, 50];

// 38 · Lancer un défi (depuis une conversation) : type, trophées en jeu, preuve demandée.
export default function ChallengeNew() {
  const { conversation } = useLocalSearchParams<{ conversation: string }>();
  const { kid } = useAuth();
  const { gutter } = useLayout();
  const [kind, setKind] = useState('quiz');
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [trophies, setTrophies] = useState(30);
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const type = TYPES.find((t) => t.kind === kind)!;
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await kid.post('/play/challenges', {
        conversation, kind, trophies, instruction: instruction.trim() || undefined,
        subject: kind === 'quiz' ? subject.key : undefined, topic: kind === 'quiz' ? subject.topic : undefined,
        title: kind === 'quiz' ? subject.title : instruction.trim() ? instruction.trim().slice(0, 40) : undefined,
      });
      success();
      router.back();
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}>
      <KidHeader title="Lancer un défi" />
      <ScrollView contentContainerStyle={{ padding: gutter, paddingTop: 4, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Tiloo size={48} mood="curious" bounce={false} />
          <SpeakText style={{ flex: 1, fontFamily: F.kidBold, fontSize: 15, color: C.nuit }}>Choisis ton défi et les trophées en jeu. Le gagnant monte au classement de la semaine !</SpeakText>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {TYPES.map((t) => (
            <Pressable key={t.kind} onPress={() => { tap(); setKind(t.kind); }} style={{ width: '31%', minHeight: 96, borderRadius: 20, backgroundColor: kind === t.kind ? t.color : '#fff', borderWidth: 3, borderColor: kind === t.kind ? C.nuit : 'transparent', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 6 }}>
              <Icon name={t.icon} size={26} color={kind === t.kind ? textOn(t.color) : C.nuit} stroke={2.2} />
              <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: kind === t.kind ? textOn(t.color) : C.nuit, textAlign: 'center' }}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
        {kind === 'quiz' ? (
          <>
            <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>Sur quel thème ? (5 questions)</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SUBJECTS.map((s) => (
                <Pressable key={s.key} onPress={() => { tap(); setSubject(s); }} style={{ paddingHorizontal: 14, minHeight: 40, borderRadius: 20, backgroundColor: subject.key === s.key ? C.nuit : '#fff', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: subject.key === s.key ? '#fff' : C.nuit }}>{s.label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : kind !== 'riddle' ? (
          <>
            <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>Ta consigne</Text>
            <TextInput value={instruction} onChangeText={setInstruction} maxLength={200} multiline placeholder={kind === 'drawing' ? 'Dessine un chat qui fait du skate' : kind === 'photo' ? 'Prends en photo un objet rond' : kind === 'audio' ? 'Chante le refrain de ta chanson préférée' : 'Fais 10 jongles sans faire tomber le ballon'} placeholderTextColor={C.mutedKid} style={{ minHeight: 80, borderRadius: 18, backgroundColor: '#fff', padding: 14, fontFamily: F.kidBold, fontSize: 16, color: C.nuit, textAlignVertical: 'top' }} />
          </>
        ) : null}
        <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>Trophées en jeu</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {TROPHIES.map((n) => (
            <Pressable key={n} onPress={() => { tap(); setTrophies(n); }} style={{ flex: 1, minHeight: 48, borderRadius: 16, backgroundColor: trophies === n ? C.nuit : '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <Icon name="trophy" size={14} color={trophies === n ? C.citron : C.nuit} stroke={2.4} />
              <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: trophies === n ? '#fff' : C.nuit }}>{n}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="info" size={16} color={C.encre} stroke={2} />
          <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>{type.proof}. Les trophées servent au classement ; les étoiles se gagnent avec les missions et les jeux.</Text>
        </View>
        {err ? <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.urgentText }}>{err}</Text> : null}
        <Pill label={busy ? 'Envoi…' : 'Envoyer le défi'} icon="trophy" color={C.nuit} disabled={busy || (!['quiz', 'riddle'].includes(kind) && !instruction.trim())} onPress={send} />
      </ScrollView>
    </SafeAreaView>
  );
}
