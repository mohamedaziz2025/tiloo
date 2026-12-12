import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '@/components/Avatar';
import Celebrate from '@/components/Celebrate';
import { DrawingCanvas, DrawingView, Stroke } from '@/components/Drawing';
import Icon from '@/components/Icon';
import { KidButton, KidHeader, Loading, SpeakButton, SpeakText } from '@/components/kid/ui';
import SchoolQuiz from '@/components/SchoolQuiz';
import Tiloo from '@/components/Tiloo';
import { SimplePlayer } from '@/components/VideoCard';
import { HoldToRecord, VoicePlayer } from '@/components/Voice';
import { mediaUri } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { success, tap, warn } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { C, F } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const STATUS: Record<string, string> = { received: 'Pas encore joué', submitted: 'Preuve envoyée', done: 'Réussi', redo: 'À refaire', declined: 'Passe son tour' };

// 39 · Défi reçu : écouter, jouer ou envoyer la preuve. Le lanceur valide les preuves de ses amis.
export default function Challenge() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { kid, childToken } = useAuth();
  const { gutter } = useLayout();
  const { data: ch, reload } = useApi<any>(kid, `/play/challenges/${id}`);
  const [playing, setPlaying] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!ch) return <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}><Loading /></SafeAreaView>;
  const me = ch.me;
  const canPlay = me && ['received', 'redo'].includes(me.status);
  const riddle = !!ch.audio?.options?.length;

  const respond = async (fields: any, file?: any) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = file ? await kid.upload(`/play/challenges/${id}/respond`, 'file', file, fields) : await kid.post(`/play/challenges/${id}/respond`, fields);
      if (r.correct === false) {
        warn();
        setMsg(`Pas tout à fait ! Indice : ${String(r.hint || '').charAt(0).toLowerCase()}${String(r.hint || '').slice(1)}`);
      } else {
        success();
        setMsg(file || fields.answer && ch.proof === 'drawing' ? 'Preuve envoyée ! Elle sera validée bientôt.' : null);
      }
      reload();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };
  const media = async (video: boolean) => {
    const perm = await ImagePicker.requestCameraPermissionsAsync().catch(() => ({ granted: false }));
    const opts: any = { mediaTypes: [video ? 'videos' : 'images'], quality: 0.6, videoMaxDuration: 60 };
    const r = perm.granted ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets?.[0]) return;
    respond({ proofKind: video ? 'video' : 'photo' }, { uri: r.assets[0].uri, name: video ? 'defi.mp4' : 'defi.jpg', type: video ? 'video/mp4' : 'image/jpeg' });
  };
  const review = async (p: any, ok: boolean) => {
    tap();
    await kid.post(`/play/challenges/${id}/review`, { child: p.id, success: ok, note: ok ? undefined : 'Essaie encore !' }).catch((e: any) => setMsg(e.message));
    reload();
  };

  if (playing && ch.quiz) {
    return (
      <SchoolQuiz
        questions={ch.quiz}
        label={`Défi · ${ch.title}`}
        rewardLabel="trophées"
        onClose={() => setPlaying(false)}
        onFinish={async (r) => {
          await kid.post(`/play/challenges/${id}/respond`, { score: r.score, total: r.total }).catch(() => {});
          setPlaying(false);
          setResult(r);
          reload();
        }}
      />
    );
  }

  if (result) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.nuit, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        {result.score / result.total >= 0.8 ? <Celebrate /> : null}
        <Tiloo size={140} mood={result.score / result.total >= 0.6 ? 'proud' : 'encouraging'} />
        <Text style={{ fontFamily: F.logo, fontSize: 48, color: '#fff' }}>{result.score}/{result.total}</Text>
        <SpeakText style={{ fontFamily: F.kidBold, fontSize: 17, color: '#fff', textAlign: 'center' }}>{ch.players > 1 ? `Ton score s’affiche dans la conversation. Le meilleur score prend les ${ch.trophies} trophées !` : `Le résultat arrive dans la conversation.`}</SpeakText>
        <KidButton style={{ alignSelf: 'stretch', marginTop: 10 }} label="Retour à la conversation" color={C.citron} onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const proofOf = (p: any) => {
    if (!p.proofUrl && !(ch.proof === 'drawing' && p.answer)) return null;
    if (ch.proof === 'drawing') {
      let s: Stroke[] = [];
      try { s = JSON.parse(p.answer); } catch { s = []; }
      return <DrawingView strokes={s} size={200} />;
    }
    const uri = mediaUri(p.proofUrl, childToken)!;
    if (p.proofKind === 'audio' || ch.proof === 'audio') return <VoicePlayer uri={uri} />;
    if (p.proofKind === 'video' || ch.proof === 'video') return <SimplePlayer url={p.proofUrl} token={childToken} height={260} autoPlay={false} />;
    return <Image source={{ uri }} style={{ width: '100%', height: 220, borderRadius: 16 }} resizeMode="cover" />;
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}>
      <KidHeader title="Défi" />
      <ScrollView contentContainerStyle={{ padding: gutter, paddingTop: 4, gap: 14, paddingBottom: 40 }}>
        <View style={{ backgroundColor: C.nuit, borderRadius: 26, padding: 18, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="trophy" size={24} color={C.citron} stroke={2.2} />
            <SpeakText style={{ flex: 1, fontFamily: F.logo, fontSize: 24, lineHeight: 28, color: '#fff' }}>{ch.title}</SpeakText>
            <SpeakButton text={`${ch.title}. ${ch.instruction || ''}. ${ch.trophies} trophées en jeu.`} />
          </View>
          <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: 'rgba(255,255,255,0.85)' }}>{ch.from?.name} {ch.mine ? '(toi)' : ''} · {ch.label}{ch.kind === 'quiz' ? ` · ${ch.questions} questions` : ''}</Text>
          {ch.instruction ? <SpeakText style={{ fontFamily: F.kidBold, fontSize: 17, color: '#fff' }}>{ch.instruction}</SpeakText> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.citron, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Icon name="trophy" size={14} stroke={2.4} />
              <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.nuit }}>{ch.trophies} trophées</Text>
            </View>
            {ch.surprise ? <View style={{ backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.nuit }}>+ surprise : {ch.surprise.toLowerCase()}</Text></View> : null}
          </View>
        </View>

        {msg ? <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.nuit, textAlign: 'center' }}>{msg}</Text> : null}

        {me?.status === 'done' ? (
          <View style={{ backgroundColor: C.tintMenthe, borderRadius: 20, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="check" color={C.ok} stroke={2.6} />
            <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 16, color: C.nuit }}>{ch.kind === 'quiz' ? `Ton score : ${me.score}/${me.total}` : 'Défi réussi !'}{ch.settled && ch.winners?.length ? ` · ${ch.winners.join(' et ')} ${ch.winners.length > 1 ? 'gagnent' : 'gagne'}` : ''}</Text>
          </View>
        ) : me?.status === 'submitted' ? (
          <View style={{ backgroundColor: C.tintCitron, borderRadius: 20, padding: 14 }}>
            <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: C.nuit }}>Preuve envoyée · en attente de validation</Text>
          </View>
        ) : me?.status === 'redo' ? (
          <View style={{ backgroundColor: C.tintMandarine, borderRadius: 20, padding: 14 }}>
            <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: C.nuit }}>À refaire{me.note ? ` : ${me.note}` : ''}</Text>
          </View>
        ) : null}

        {canPlay ? (
          ch.kind === 'quiz' ? (
            <KidButton label="Jouer" icon="play" color={C.nuit} onPress={() => setPlaying(true)} />
          ) : riddle ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 22, padding: 14, gap: 10 }}>
              {ch.audio.soundUrl ? <VoicePlayer uri={mediaUri(ch.audio.soundUrl)!} color={C.lagon} /> : <SpeakButton text={ch.audio.riddle || ch.instruction} />}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {ch.audio.options.map((o: string) => (
                  <Pressable key={o} onPress={() => respond({ answer: o })} style={{ width: '47%', minHeight: 54, borderRadius: 16, backgroundColor: C.creme, borderBottomWidth: 4, borderBottomColor: '#EAD7BE', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: F.title, fontSize: 17, color: C.nuit }}>{o}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : ch.proof === 'drawing' ? (
            <View style={{ alignItems: 'center', gap: 10 }}>
              <DrawingCanvas size={280} onChange={setStrokes} />
              <KidButton label="Envoyer mon dessin" icon="send" color={C.lavande} disabled={!strokes.length} loading={busy} onPress={() => respond({ answer: JSON.stringify(strokes), proofKind: 'drawing' })} />
            </View>
          ) : ch.proof === 'audio' ? (
            <View style={{ alignItems: 'center', gap: 6 }}>
              <HoldToRecord size={80} color={C.lavande} max={60} onDone={(r) => respond({ proofKind: 'audio' }, { uri: r.uri, name: 'defi.m4a', type: 'audio/m4a' })} onError={setMsg} />
              <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.encre }}>Maintiens le micro pour t’enregistrer</Text>
            </View>
          ) : ch.proof === 'video' ? (
            <KidButton label="Je me filme" icon="video" color={C.nuit} loading={busy} onPress={() => media(true)} />
          ) : (
            <KidButton label="Je prends ma photo" icon="camera" color={C.nuit} loading={busy} onPress={() => media(false)} />
          )
        ) : null}

        <Text style={{ fontFamily: F.title, fontSize: 19, color: C.nuit, marginTop: 6 }}>Les joueurs</Text>
        {ch.participants.filter((p: any) => p.kind === 'child').map((p: any) => (
          <View key={String(p.id)} style={{ backgroundColor: '#fff', borderRadius: 20, padding: 12, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Avatar avatar={p.avatar} size={40} />
              <Text style={{ flex: 1, fontFamily: F.title, fontSize: 17, color: C.nuit }}>{p.name}</Text>
              <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: p.status === 'done' ? C.ok : C.encre }}>{ch.kind === 'quiz' && p.status === 'done' ? `${p.score}/${p.total}` : STATUS[p.status]}</Text>
            </View>
            {ch.mine && p.status === 'submitted' ? (
              <>
                {proofOf(p)}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <KidButton small style={{ flex: 1 }} label="À refaire" color="#fff" onPress={() => review(p, false)} />
                  <KidButton small style={{ flex: 1 }} label="Réussi !" icon="check" color={C.menthe} onPress={() => review(p, true)} />
                </View>
              </>
            ) : p.status === 'done' && p.proofUrl ? proofOf(p) : null}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
