import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Celebrate from '@/components/Celebrate';
import Icon from '@/components/Icon';
import { KidButton, Loading, SpeakButton, SpeakText } from '@/components/kid/ui';
import SchoolQuiz from '@/components/SchoolQuiz';
import Tiloo from '@/components/Tiloo';
import { HoldToRecord } from '@/components/Voice';
import { mediaUri } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { success, tap } from '@/lib/feedback';
import { MISSION_ICON } from '@/lib/kid';
import { useLayout } from '@/lib/layout';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const SUBJECT: Record<string, string> = { maths: 'MATHS', francais: 'FRANÇAIS', anglais: 'ANGLAIS', hg: 'HISTOIRE-GÉO', sciences: 'SCIENCES', logique: 'LOGIQUE' };

// 75 · Détail de la mission : étoiles à gagner et reste pour la récompense visée, étapes à cocher, échéance, preuve.
// 22 · Preuve de mission : photo, audio, vidéo, quiz de Tiloo ou « C'est fait », puis statut « Tiloo vérifie ».
export default function Mission() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { kid, childToken } = useAuth();
  const { gutter } = useLayout();
  const { data: m, reload } = useApi<any>(kid, `/missions/${id}/detail`);
  const [quiz, setQuiz] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [lesson, setLesson] = useState(false);
  if (!m) return <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}><Loading /></SafeAreaView>;
  const lecon = m.kind === 'lecon';
  const head = lecon ? C.lavande : C.mandarine;
  const open = m.status === 'todo';

  const toggle = async (i: number) => {
    if (!open) return;
    tap();
    const done = m.stepsDone.includes(i);
    await kid.post(`/missions/${id}/steps`, { index: i, done: !done }).catch(() => {});
    reload();
  };
  const submit = async (file?: any) => {
    setBusy(true);
    setErr(null);
    try {
      const r = file ? await kid.upload(`/missions/${id}/submit`, 'file', file) : await kid.post(`/missions/${id}/submit`, { done: true });
      success();
      setSent(r.message);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const photo = async (video = false) => {
    const perm = await ImagePicker.requestCameraPermissionsAsync().catch(() => ({ granted: false }));
    const opts: any = { mediaTypes: [video ? 'videos' : 'images'], quality: 0.6, videoMaxDuration: 60 };
    const r = perm.granted ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets?.[0]) return;
    await submit({ uri: r.assets[0].uri, name: video ? 'preuve.mp4' : 'preuve.jpg', type: video ? 'video/mp4' : 'image/jpeg' });
  };

  if (quiz) {
    return (
      <SchoolQuiz
        questions={m.quiz}
        label={`Quiz de Tiloo · ${m.lesson?.title || m.title}`}
        onClose={() => setQuiz(false)}
        onFinish={async (r) => {
          const res = await kid.post(`/missions/${id}/quiz`, { answers: r.answers }).catch((e: any) => ({ message: e.message, passed: false }));
          setQuiz(false);
          if (res.passed) setSent(res.message);
          else setErr(res.message);
          reload();
        }}
      />
    );
  }

  if (sent) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.creme, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Celebrate />
        <Tiloo size={160} mood="proud" />
        <Text style={{ fontFamily: F.logo, fontSize: 30, color: C.nuit, textAlign: 'center' }}>Bravo !</Text>
        <SpeakText style={{ fontFamily: F.kidBold, fontSize: 18, color: C.encre, textAlign: 'center' }}>{sent}</SpeakText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.tintCitron, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 }}>
          <Icon name="clock" size={16} color={C.citronDark} stroke={2.4} />
          <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.citronDark }}>Tiloo vérifie</Text>
        </View>
        <KidButton style={{ alignSelf: 'stretch', marginTop: 14 }} label="Mes missions" color={C.nuit} onPress={() => router.replace('/child/missions')} />
      </SafeAreaView>
    );
  }

  const proofButton = !open ? null : m.proofRequired === 'quiz' ? (
    <KidButton label="Commencer le quiz" icon="spark" color={C.nuit} onPress={() => setQuiz(true)} disabled={!m.quiz?.length} />
  ) : m.proofRequired === 'photo' ? (
    <KidButton label="Je prends ma photo" icon="camera" color={C.nuit} onPress={() => photo(false)} loading={busy} />
  ) : m.proofRequired === 'video' ? (
    <KidButton label="Je me filme" icon="video" color={C.nuit} onPress={() => photo(true)} loading={busy} />
  ) : m.proofRequired === 'audio' ? (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <HoldToRecord size={78} color={C.lavande} max={60} onDone={(r) => submit({ uri: r.uri, name: 'preuve.m4a', type: 'audio/m4a' })} onError={setErr} />
      <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.encre }}>Maintiens le micro pour t’enregistrer</Text>
    </View>
  ) : (
    <KidButton label="C’est fait !" icon="check" color={C.mandarine} onPress={() => submit()} loading={busy} />
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }} edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        <View style={{ backgroundColor: head, paddingHorizontal: gutter, paddingTop: 56, paddingBottom: 50, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable accessibilityLabel="Retour" onPress={() => router.back()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="chevronLeft" size={26} stroke={2.6} />
            </Pressable>
            {m.due ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 }}>
                <Icon name="clock" size={14} stroke={2.4} />
                <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.nuit }}>{m.due.charAt(0).toUpperCase() + m.due.slice(1)}</Text>
              </View>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={MISSION_ICON[m.template] || 'star'} size={32} color={lecon ? C.lavandeDark : C.mandarineDark} stroke={2.2} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.nuit, letterSpacing: 0.6 }}>MISSION{lecon && m.subject ? ` · ${SUBJECT[m.subject] || ''}` : ''}</Text>
              <SpeakText style={{ fontFamily: F.logo, fontSize: 28, lineHeight: 31, color: C.nuit }}>{m.title}</SpeakText>
            </View>
          </View>
        </View>
        <View style={{ marginHorizontal: gutter, marginTop: -32, backgroundColor: C.citronDark, borderRadius: 22, paddingBottom: 4 }}>
          <View style={{ backgroundColor: C.citron, borderRadius: 22, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name="star" size={30} stroke={2.2} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.logo, fontSize: 22, color: C.nuit }}>+{m.stars} étoiles</Text>
              {m.goalPhrase ? <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.nuit }}>{m.goalAfter?.left ? `Plus que ${m.goalAfter.left} pour ${m.goalPhrase.replace(/^plus que \d+ pour /, '')}` : m.goalPhrase.charAt(0).toUpperCase() + m.goalPhrase.slice(1)}</Text> : null}
            </View>
          </View>
        </View>

        <View style={{ padding: gutter, gap: 14 }}>
          {m.status === 'submitted' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.tintCitron, borderRadius: 16, padding: 12 }}>
              <Icon name="clock" size={18} color={C.citronDark} stroke={2.4} />
              <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 15, color: C.nuit }}>Tiloo vérifie ta mission. Les étoiles arrivent bientôt !</Text>
            </View>
          ) : m.status === 'done' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.tintMenthe, borderRadius: 16, padding: 12 }}>
              <Icon name="check" size={18} color={C.ok} stroke={2.6} />
              <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 15, color: C.nuit }}>{m.encouragement || 'Mission réussie !'}</Text>
            </View>
          ) : m.encouragement ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 16, padding: 12 }}>
              <Tiloo size={34} mood="encouraging" bounce={false} />
              <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 15, color: C.nuit }}>{m.encouragement}</Text>
            </View>
          ) : null}

          {lecon && m.lesson ? (
            <Pressable onPress={() => setLesson(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 22, padding: 12 }}>
              <View style={{ width: 62, height: 70, borderRadius: 10, backgroundColor: C.brume, borderWidth: 1, borderColor: C.ligne, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                {m.lesson.photos?.[0] ? <Image source={{ uri: mediaUri(m.lesson.photos[0], childToken) }} style={{ width: 62, height: 70 }} /> : <Icon name="book" size={30} color={C.lavandeDark} stroke={2} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.title, fontSize: 18, color: C.nuit }}>Ta leçon</Text>
                <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.encre }}>{m.lesson.title}</Text>
              </View>
              <SpeakButton text={`Ta leçon : ${m.lesson.title}. ${m.steps.join('. ')}`} />
            </Pressable>
          ) : null}

          {m.steps.length ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 22, padding: 14, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontFamily: F.title, fontSize: 18, color: C.nuit }}>Étapes</Text>
                <SpeakButton text={`Les étapes : ${m.steps.map((s: string, i: number) => `${i + 1}, ${s}`).join('. ')}`} size={40} />
              </View>
              {m.steps.map((s: string, i: number) => {
                const done = m.stepsDone.includes(i);
                return (
                  <Pressable key={i} accessibilityRole="checkbox" accessibilityState={{ checked: done }} onPress={() => toggle(i)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
                    <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: done ? C.menthe : C.ligne, backgroundColor: done ? C.menthe : '#fff', alignItems: 'center', justifyContent: 'center' }}>
                      {done ? <Icon name="check" size={18} stroke={3} /> : <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>{i + 1}</Text>}
                    </View>
                    <SpeakText style={{ flex: 1, fontFamily: F.kidBold, fontSize: 16, color: done ? C.mutedKid : C.nuit, textDecorationLine: done ? 'line-through' : 'none' }}>{s}</SpeakText>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {m.examplePhotoUrl ? (
            <View style={{ gap: 6 }}>
              <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.encre }}>Exemple</Text>
              <Image source={{ uri: mediaUri(m.examplePhotoUrl, childToken) }} style={{ height: 180, borderRadius: 18 }} resizeMode="cover" />
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name={m.proofRequired === 'quiz' ? 'spark' : m.proofRequired === 'audio' ? 'mic' : m.proofRequired === 'video' ? 'video' : m.proofRequired === 'photo' ? 'camera' : 'check'} size={16} color={C.encre} stroke={2.2} />
            <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.encre }}>Preuve : {m.proofText}</Text>
          </View>
          {err ? <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.urgentText, textAlign: 'center' }}>{err}</Text> : null}
          {proofButton}
          {open ? (
            <Pressable onPress={() => router.back()} style={{ alignItems: 'center', padding: 8 }}>
              <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: C.encre }}>Plus tard</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      <Modal visible={lesson} animationType="slide" onRequestClose={() => setLesson(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: gutter }}>
            <Pressable accessibilityLabel="Fermer" onPress={() => setLesson(false)} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="x" size={22} stroke={2.6} />
            </Pressable>
            <Text style={{ flex: 1, fontFamily: F.logo, fontSize: 24, color: C.nuit }}>{m.lesson?.title}</Text>
            <SpeakButton text={m.lesson?.title || ''} />
          </View>
          <ScrollView contentContainerStyle={{ padding: gutter, gap: 14 }}>
            {(m.lesson?.photos || []).map((p: string) => <Image key={p} source={{ uri: mediaUri(p, childToken) }} style={{ width: '100%', aspectRatio: 0.75, borderRadius: 16 }} resizeMode="contain" />)}
            {m.lesson?.pdfUrl ? <KidButton small icon="file" label="Ouvrir le PDF de la leçon" color="#fff" onPress={() => WebBrowser.openBrowserAsync(mediaUri(m.lesson.pdfUrl, childToken)!)} /> : null}
            {m.lesson?.link ? <KidButton small icon="link" label="Ouvrir la leçon" color="#fff" onPress={() => WebBrowser.openBrowserAsync(m.lesson.link)} /> : null}
            {!m.lesson?.photos?.length && !m.lesson?.pdfUrl && !m.lesson?.link ? <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: C.encre }}>Ta leçon est dans ton cahier. Relis-la, puis lance le quiz de Tiloo !</Text> : null}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
