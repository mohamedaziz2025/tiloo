import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar, { AdultBadge } from '@/components/Avatar';
import { DrawingView } from '@/components/Drawing';
import Icon from '@/components/Icon';
import { KidButton, kt } from '@/components/kid/ui';
import Sticker, { STICKERS } from '@/components/Sticker';
import Tiloo from '@/components/Tiloo';
import { HoldToRecord, VoicePlayer } from '@/components/Voice';
import { mediaUri } from '@/lib/api';
import { kidCan } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { success, tap, warn } from '@/lib/feedback';
import { useNoCapture } from '@/lib/kid';
import { useLayout } from '@/lib/layout';
import { emitSocket, useSocketEvents } from '@/lib/socket';
import { C, F, textOn } from '@/lib/theme';
import { speak } from '@/lib/voice';

const EMOJIS = ['😀', '😂', '😍', '🥳', '😮', '👍', '❤️', '⭐', '🎉', '⚽', '🚀', '🌈'];

// 39 · Défi reçu : carte dans la conversation. Écouter, jouer ou envoyer la preuve ; trophées en jeu.
function ChallengeCard({ card, me, onOpen, onAnswer, mine }: { card: any; me: any; onOpen: () => void; onAnswer: (a: string) => void; mine: boolean }) {
  if (!card) return null;
  const myStatus = card.me?.status;
  const riddle = !!card.audio?.options?.length;
  const who = card.from?.kind === 'tiloo' ? 'Tiloo' : mine ? 'Tu' : card.from?.name;
  const target = card.players > 1 ? 'le groupe' : mine ? '' : 'toi';
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 18, borderWidth: 2, borderColor: C.nuit, padding: 12, gap: 8, width: 260 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="trophy" size={18} stroke={2.4} />
        <Text style={{ flex: 1, fontFamily: F.title, fontSize: 17, color: C.nuit }}>{card.title}</Text>
      </View>
      <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>
        {card.from?.kind === 'tiloo' ? card.label : `${who} ${mine ? 'défies' : 'défie'} ${target || 'tes amis'}`}{card.kind === 'quiz' ? ` · ${card.questions} questions` : ` · ${card.label}`}
      </Text>
      {riddle && card.audio?.soundUrl ? <VoicePlayer uri={mediaUri(card.audio.soundUrl)!} duration={5} color={C.lagon} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.nuit, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Icon name="trophy" size={12} color={C.citron} stroke={2.4} />
          <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: '#fff' }}>{card.trophies} trophées</Text>
        </View>
        {card.surprise ? <View style={{ backgroundColor: C.tintCitron, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.citronDark }}>+ surprise : {card.surprise.toLowerCase()}</Text></View> : null}
      </View>
      {riddle && myStatus && myStatus !== 'done' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {card.audio.options.map((o: string) => (
            <Pressable key={o} onPress={() => onAnswer(o)} style={({ pressed }) => ({ width: '47%', minHeight: 42, borderRadius: 14, backgroundColor: C.creme, borderBottomWidth: 3, borderBottomColor: '#EAD7BE', alignItems: 'center', justifyContent: 'center', transform: [{ translateY: pressed ? 2 : 0 }] })}>
              <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.nuit }}>{o}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {card.settled && card.winners?.length ? <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.mentheDark }}>🏆 {card.winners.join(' et ')} {card.winners.length > 1 ? 'ont' : 'a'} gagné</Text> : null}
      {myStatus === 'done' ? (
        <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.mentheDark }}>{card.kind === 'quiz' ? `Ton score : ${card.me.score}/${card.me.total}` : riddle ? `Bravo, c’était ${String(card.participants.find((p: any) => p.answer)?.answer || '').toLowerCase()} !` : 'Défi réussi !'}{card.players > 1 ? ` · ${card.played - 1} ami${card.played - 1 > 1 ? 's ont' : ' a'} joué` : ''}</Text>
      ) : myStatus === 'submitted' ? (
        <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.citronDark }}>Preuve envoyée · en attente de validation</Text>
      ) : myStatus === 'redo' ? (
        <Pressable onPress={onOpen}><Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.mandarineDark }}>À refaire{card.me.note ? ` : ${card.me.note}` : ''} ›</Text></Pressable>
      ) : myStatus === 'received' && !riddle ? (
        <Pressable onPress={onOpen} style={{ minHeight: 40, borderRadius: 12, backgroundColor: C.nuit, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: '#fff' }}>{card.kind === 'quiz' ? 'Jouer' : card.kind === 'drawing' ? 'Dessiner' : 'Envoyer ma preuve'}</Text>
        </Pressable>
      ) : mine && card.participants.some((p: any) => p.status === 'submitted') ? (
        <Pressable onPress={onOpen}><Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.lavandeDark }}>Une preuve t’attend ›</Text></Pressable>
      ) : mine ? (
        <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.encre }}>{card.played}/{card.players} ont joué</Text>
      ) : null}
    </View>
  );
}

// 36 · Conversation (deux, groupe, famille) et 37 · Conversation avec Tiloo.
// Barre façon WhatsApp : Défier (trophée), émojis et stickers (Citron), champ Message, photo (Lagon), micro (Lavande) qui devient Envoyer (Menthe).
export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { kid, child, childToken } = useAuth();
  const { gutter } = useLayout();
  const [data, setData] = useState<any>(null);
  const [panel, setPanel] = useState(false);
  const [text, setText] = useState('');
  const [tiloo, setTiloo] = useState<string | null>(null);
  const [report, setReport] = useState<any>(null);
  const [reported, setReported] = useState<string | null>(null);
  const list = useRef<FlatList>(null);
  useNoCapture(child?.settings?.blockScreenshots !== false, 'chat');

  const load = useCallback(async () => {
    const d = await kid.get(`/chat/conversations/${id}/messages`).catch(() => null);
    if (d) setData(d);
  }, [kid, id]);
  useEffect(() => {
    load();
    emitSocket(childToken, 'join', { conversation: id });
    const t = setInterval(load, 15000);
    return () => {
      clearInterval(t);
      emitSocket(childToken, 'leave', { conversation: id });
    };
  }, [load, childToken, id]);
  useSocketEvents(childToken, { message: (p) => String(p.conversation) === String(id) && load(), challenge: () => load() });

  const send = async (body: any, file?: any, voice = false) => {
    tap();
    try {
      const r = voice
        ? await kid.upload(`/chat/conversations/${id}/voice`, 'file', file, { duration: body.duration })
        : file
          ? await kid.upload(`/chat/conversations/${id}/messages`, 'file', file, { meta: body })
          : await kid.post(`/chat/conversations/${id}/messages`, body);
      if (r?.tiloo) {
        setTiloo(r.tiloo);
        speak(r.tiloo);
        if (r.message?.status === 'blocked') warn();
      }
      setPanel(false);
      setText('');
      load();
      // La réponse de Tiloo arrive juste après.
      if (data?.conversation?.kind === 'tiloo') setTimeout(load, 1500);
    } catch (e: any) {
      setTiloo(e.message);
    }
  };
  const photo = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (!r.canceled && r.assets?.[0]) send({ kind: 'photo' }, { uri: r.assets[0].uri, name: 'photo.jpg', type: 'image/jpeg' });
  };
  const answerRiddle = async (card: any, a: string) => {
    tap();
    const r = await kid.post(`/play/challenges/${card.id}/respond`, { answer: a }).catch((e: any) => ({ error: e.message }));
    if (r.correct) {
      success();
      setTiloo(`Bravo ! +${card.trophies} trophées 🏆`);
    } else if (r.hint) {
      warn();
      setTiloo(`Pas tout à fait ! Indice : ${r.hint.charAt(0).toLowerCase()}${r.hint.slice(1)}`);
      speak(`Indice : ${r.hint}`);
    }
    load();
  };

  const conv = data?.conversation;
  const isTiloo = conv?.kind === 'tiloo';
  const friend = conv?.kind === 'direct' ? conv?.children?.find((c: any) => c.kind === 'child' && String(c.id) !== String(child?.id)) : null;
  const open = data?.messaging?.open !== false;
  const bg = isTiloo ? '#FFF0E8' : conv?.kind === 'group' ? '#F3F0FF' : C.creme;
  const subtitle = isTiloo ? 'Défis et devinettes' : conv?.kind === 'group' ? ['Toi', ...conv.children.filter((c: any) => String(c.id) !== String(child?.id)).map((c: any) => c.firstName), ...conv.users.map((u: any) => u.name)].join(', ') : conv?.kind === 'family' ? 'Ta famille' : null;

  const bubble = ({ item: m }: any) => {
    const mine = m.mine;
    if (m.fromTiloo && m.kind === 'text' && /a créé le groupe/.test(m.text || '')) {
      return <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.mutedKid, textAlign: 'center', marginVertical: 8 }}>{m.text}</Text>;
    }
    if (m.kind === 'challenge') {
      const card = data.challenges?.[String(m.ref)];
      return (
        <View style={{ flexDirection: 'row', justifyContent: mine ? 'flex-end' : 'flex-start', alignItems: 'flex-end', gap: 8, marginVertical: 6, paddingHorizontal: 14 }}>
          {!mine ? (m.fromTiloo ? <Tiloo size={28} bounce={false} /> : m.sender?.kind === 'adult' ? <AdultBadge name={m.sender.name} color={m.sender.color} size={30} /> : <Avatar avatar={m.sender?.avatar} size={30} />) : null}
          <ChallengeCard card={card} me={child} mine={!!card?.mine} onOpen={() => router.push({ pathname: '/child/challenge/[id]', params: { id: String(m.ref) } })} onAnswer={(a) => answerRiddle(card, a)} />
        </View>
      );
    }
    const content = m.status === 'blocked' ? (
      <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.encre }}>🔒 Tiloo a gardé ce message</Text>
    ) : m.kind === 'sticker' ? (
      <Sticker id={m.sticker} size={80} />
    ) : m.kind === 'voice' ? (
      <VoicePlayer uri={mediaUri(m.mediaUrl, childToken)!} duration={m.duration} color={mine ? '#fff' : C.lavande} />
    ) : m.kind === 'drawing' ? (
      <DrawingView strokes={m.drawing || []} size={170} />
    ) : m.kind === 'photo' ? (
      m.status === 'pending' ? <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.nuit }}>📷 Ta photo est en route…</Text> : m.status === 'refused' ? <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: C.encre }}>📷 Photo gardée par Tiloo</Text> : <Image source={{ uri: mediaUri(m.mediaUrl, childToken) }} style={{ width: 190, height: 190, borderRadius: 14 }} />
    ) : m.kind === 'video' ? (
      <Text style={{ fontFamily: F.title, fontSize: 16, color: C.nuit }}>🎬 {m.text}</Text>
    ) : (
      <Text style={{ fontFamily: F.kidBold, fontSize: m.kind === 'emoji' ? 34 : 16, color: C.nuit, lineHeight: m.kind === 'emoji' ? 40 : 22 }}>{m.text}</Text>
    );
    const bare = m.kind === 'sticker' && m.status !== 'blocked';
    return (
      <Pressable
        onLongPress={() => !mine && !m.fromTiloo && setReport(m)}
        delayLongPress={450}
        accessibilityHint={mine ? undefined : 'Appui long : quelque chose me gêne'}
        style={{ flexDirection: 'row', justifyContent: mine ? 'flex-end' : 'flex-start', alignItems: 'flex-end', gap: 8, marginVertical: 4, paddingHorizontal: 14 }}>
        {!mine ? (m.fromTiloo ? <Tiloo size={28} bounce={false} /> : m.sender?.kind === 'adult' ? <AdultBadge name={m.sender.name} color={m.sender.color} size={30} /> : <Avatar avatar={m.sender?.avatar} size={30} />) : null}
        <View style={{ maxWidth: '76%', backgroundColor: bare ? 'transparent' : mine ? C.lavande : '#fff', borderRadius: 18, borderBottomRightRadius: mine ? 6 : 18, borderBottomLeftRadius: mine ? 18 : 6, padding: bare ? 0 : 11, opacity: m.status === 'pending' ? 0.75 : 1 }}>
          {!mine && !m.fromTiloo && conv?.kind !== 'direct' && !bare ? <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.lavandeDark, marginBottom: 2 }}>{m.sender?.name || m.sender?.firstName}</Text> : null}
          {content}
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: gutter - 6, paddingVertical: 8, backgroundColor: '#fff', borderBottomLeftRadius: 20, borderBottomRightRadius: 20 }}>
        <Pressable accessibilityLabel="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/child/messages'))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.creme, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chevronLeft" size={24} stroke={2.6} />
        </Pressable>
        {conv ? (
          <>
            {isTiloo ? <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.tintMandarine, alignItems: 'center', justifyContent: 'center' }}><Tiloo size={36} bounce={false} /></View>
              : friend ? <Avatar avatar={friend.avatar} size={44} />
              : <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: conv.kind === 'family' ? C.lavande : conv.color || C.menthe, alignItems: 'center', justifyContent: 'center' }}><Icon name={conv.kind === 'family' ? 'heart' : conv.icon || 'users'} size={22} color={textOn(conv.kind === 'family' ? C.lavande : conv.color || C.menthe)} stroke={2.4} /></View>}
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.logo, fontSize: 20, color: C.nuit }} numberOfLines={1}>{conv.title}</Text>
              {subtitle ? <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: C.encre }} numberOfLines={1}>{subtitle}</Text> : null}
            </View>
          </>
        ) : <View style={{ flex: 1 }} />}
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={list}
          data={data?.messages || []}
          keyExtractor={(m) => m.id}
          renderItem={bubble}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          contentContainerStyle={{ paddingVertical: 10 }}
          ListFooterComponent={!isTiloo ? <Text style={{ fontFamily: F.kid, fontSize: 12, color: C.mutedKid, textAlign: 'center', marginTop: 8 }}>Appuie longtemps sur un message s’il te gêne</Text> : null}
        />
        {tiloo ? (
          <Pressable onPress={() => setTiloo(null)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginBottom: 8, backgroundColor: C.nuit, borderRadius: 18, padding: 10 }}>
            <Tiloo size={36} mood="encouraging" bounce={false} />
            <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 15, color: '#fff' }}>{tiloo}</Text>
            <Icon name="x" size={18} color="#fff" />
          </Pressable>
        ) : null}
        {!open ? (
          <View style={{ margin: 14, backgroundColor: '#2A2F55', borderRadius: 20, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Tiloo size={40} mood="sleeping" bounce={false} />
            <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 15, color: '#fff' }}>Tiloo dort. On rouvre à {String(data?.messaging?.start || '9:00').replace(':00', ' h')} !</Text>
          </View>
        ) : (
          <>
            {panel ? (
              <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 12, gap: 10 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
                  {STICKERS.map((s) => (
                    <Pressable key={s} accessibilityLabel={`Sticker ${s}`} onPress={() => send({ kind: 'sticker', sticker: s })} style={{ width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}>
                      <Sticker id={s} size={54} />
                    </Pressable>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2, justifyContent: 'center' }}>
                  {EMOJIS.map((e) => <Pressable key={e} onPress={() => send({ kind: 'emoji', text: e })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 28 }}>{e}</Text></Pressable>)}
                </View>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 10, backgroundColor: '#fff' }}>
              {!isTiloo && kidCan(child, 'challenges') ? (
                <Pressable accessibilityLabel="Défier" onPress={() => { tap(); router.push({ pathname: '/child/challenge-new', params: { conversation: String(id) } }); }} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.nuit, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="trophy" size={20} color={C.citron} stroke={2.4} />
                </Pressable>
              ) : null}
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.creme, borderRadius: 24, paddingLeft: 4, paddingRight: 4, minHeight: 48 }}>
                <Pressable accessibilityLabel="Émojis et stickers" onPress={() => { tap(); setPanel(!panel); }} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.citron, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="smile" size={22} stroke={2.4} />
                </Pressable>
                <TextInput value={text} onChangeText={setText} placeholder="Message" placeholderTextColor={C.mutedKid} maxLength={300} multiline style={{ flex: 1, fontFamily: F.kidBold, fontSize: 16, color: C.nuit, maxHeight: 100, paddingVertical: 8 }} />
                {!text.trim() && child?.settings?.photos !== false && !isTiloo ? (
                  <Pressable accessibilityLabel="Photo" onPress={() => { tap(); photo(); }} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.lagon, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="camera" size={20} stroke={2.4} />
                  </Pressable>
                ) : null}
              </View>
              {text.trim() ? (
                <Pressable accessibilityLabel="Envoyer" onPress={() => send({ kind: 'text', text: text.trim() })} style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: C.menthe, borderBottomWidth: 4, borderBottomColor: C.mentheDark, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="send" size={24} stroke={2.4} />
                </Pressable>
              ) : child?.settings?.voice === false ? null : (
                <HoldToRecord size={54} color={C.lavande} onDone={(r) => send({ duration: r.duration }, { uri: r.uri, name: 'vocal.m4a', type: 'audio/m4a' }, true)} onError={setTiloo} />
              )}
            </View>
          </>
        )}
      </KeyboardAvoidingView>

      {/* 41 · Quelque chose me gêne : 3 choix illustrés, Tiloo répond « Je m'en occupe ». */}
      <Modal visible={!!report} transparent animationType="slide" onRequestClose={() => { setReport(null); setReported(null); }}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(30,34,64,0.4)' }} onPress={() => { setReport(null); setReported(null); }} />
        <View style={{ backgroundColor: C.creme, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 22, paddingBottom: 36, gap: 14, alignItems: 'center' }}>
          <Tiloo size={96} mood={reported ? 'encouraging' : 'curious'} />
          {reported ? (
            <>
              <Text style={[kt.h2, { textAlign: 'center' }]}>{reported}</Text>
              <KidButton style={{ alignSelf: 'stretch' }} label="D’accord" onPress={() => { setReport(null); setReported(null); }} />
            </>
          ) : (
            <>
              <Text style={[kt.h2, { textAlign: 'center' }]}>Quelque chose te gêne ?</Text>
              <View style={{ flexDirection: 'row', gap: 12, alignSelf: 'stretch' }}>
                {[
                  { key: 'mean', label: 'Méchant', emoji: '😠', color: C.mandarine },
                  { key: 'weird', label: 'Bizarre', emoji: '🤨', color: C.lavande },
                  { key: 'sad', label: 'Triste', emoji: '😢', color: C.lagon },
                ].map((r) => (
                  <Pressable key={r.key} onPress={async () => {
                    tap();
                    const res = await kid.post(`/chat/messages/${report.id}/report`, { reason: r.key }).catch(() => ({ tiloo: 'Merci de m’avoir dit. Je m’en occupe.' }));
                    setReported(res.tiloo);
                    speak(res.tiloo);
                  }} style={{ flex: 1, minHeight: 116, borderRadius: 24, backgroundColor: r.color, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 42 }}>{r.emoji}</Text>
                    <Text style={{ fontFamily: F.title, fontSize: 17, color: C.nuit }}>{r.label}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}
