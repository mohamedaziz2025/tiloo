import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DrawingView } from '@/components/Drawing';
import Icon from '@/components/Icon';
import { confirmAction, notify, PHeader, pt, Tag } from '@/components/parent/ui';
import Sticker from '@/components/Sticker';
import { HoldToRecord, VoicePlayer } from '@/components/Voice';
import { mediaUri } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { hour } from '@/lib/format';
import { useSocketEvents } from '@/lib/socket';
import { C, F } from '@/lib/theme';

const FLAG_LABEL: Record<string, string> = { address_request: 'Demande d’adresse', personal_info: 'Info personnelle', photo_request: 'Demande de photo', meeting: 'Rencontre', distress: 'Détresse', insult: 'Insulte', shocking: 'Choquant', phone: 'Téléphone', link: 'Lien', address: 'Adresse', email: 'E-mail' };

// 62 · Lire une conversation : fil en lecture seule, passages détectés surlignés ; bloquer ou contacter l'autre parent.
// (Dans ses propres conversations — famille, autres parents — le parent peut écrire.)
export default function Conversation() {
  const { id, highlight } = useLocalSearchParams<{ id: string; highlight?: string }>();
  const { adult, adultToken, profile } = useAuth();
  const [data, setData] = useState<any>(null);
  const [text, setText] = useState('');
  const list = useRef<FlatList>(null);
  const load = useCallback(async () => setData(await adult.get(`/chat/conversations/${id}/messages`).catch(() => null)), [adult, id]);
  useEffect(() => {
    load();
  }, [load]);
  useSocketEvents(adultToken, { message: (p) => String(p.conversation) === String(id) && load() });
  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: C.brume }}><PHeader title="Conversation" /></SafeAreaView>;
  const conv = data.conversation;
  const myKids = (profile?.children || []).map((c: any) => String(c._id));
  const send = async (body: any, file?: any) => {
    if (file) await adult.upload(`/chat/conversations/${id}/voice`, 'file', file, { duration: body.duration });
    else await adult.post(`/chat/conversations/${id}/messages`, body);
    setText('');
    load();
  };
  const block = () =>
    confirmAction('Bloquer ce contact ?', 'Votre enfant ne pourra plus lui écrire.', async () => {
      const r = await adult.post(`/chat/conversations/${id}/block`).catch((e) => ({ error: e.message }));
      notify(r.blocked ? `${r.blocked} est bloqué` : r.error || 'Fait');
    }, 'Bloquer', true);
  const other = conv.children.find((c: any) => !myKids.includes(String(c.id)));
  const contact = async () => {
    const r = await adult.post('/chat/parents', { otherChild: other.id }).catch(() => null);
    if (r) router.push({ pathname: '/parent/conversation/[id]', params: { id: r.id } });
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.brume }}>
      <PHeader title={conv.kind === 'family' ? 'Famille' : conv.title} subtitle={data.readOnly ? 'Lecture seule' : undefined} right={data.readOnly && other ? <Pressable onPress={block} style={{ padding: 8 }}><Icon name="lock" color={C.urgent} /></Pressable> : null} />
      {data.readOnly && other ? (
        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 10 }}>
          <Pressable onPress={contact} style={{ flex: 1, minHeight: 40, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: C.ligne, alignItems: 'center', justifyContent: 'center' }}><Text style={pt.semi}>Contacter le parent de {other.firstName}</Text></Pressable>
          <Pressable onPress={block} style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: C.urgentBorder, alignItems: 'center', justifyContent: 'center' }}><Text style={[pt.semi, { color: C.urgent }]}>Bloquer</Text></Pressable>
        </View>
      ) : null}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={list}
          data={data.messages}
          keyExtractor={(m) => m.id}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          renderItem={({ item: m }) => {
            const flagged = m.flags?.length || m.reported;
            const hl = flagged || m.id === highlight || m.status === 'blocked';
            const mineSide = data.readOnly ? myKids.includes(String(m.sender?.id)) : m.mine;
            return (
              <View style={{ alignSelf: mineSide ? 'flex-end' : 'flex-start', maxWidth: '82%', gap: 4 }}>
                <Text style={{ fontFamily: F.pMedium, fontSize: 12, color: C.muted, textAlign: mineSide ? 'right' : 'left' }}>{m.sender?.firstName || m.sender?.name} · {hour(m.createdAt)}</Text>
                <View style={{ backgroundColor: hl ? C.urgentBg : mineSide ? C.nuit : '#fff', borderWidth: hl ? 1 : 0, borderColor: C.urgentBorder, borderRadius: 14, padding: m.kind === 'sticker' ? 6 : 10 }}>
                  {m.kind === 'sticker' ? <Sticker id={m.sticker} size={60} /> : m.kind === 'voice' ? <VoicePlayer uri={mediaUri(m.mediaUrl, adultToken)!} duration={m.duration} dark={mineSide && !hl} /> : m.kind === 'drawing' ? <DrawingView strokes={m.drawing} size={140} /> : m.kind === 'photo' && m.mediaUrl ? <Image source={{ uri: mediaUri(m.mediaUrl, adultToken) }} style={{ width: 160, height: 160, borderRadius: 10 }} /> : (
                    <Text style={[pt.body, { color: hl ? C.urgentText : mineSide ? '#fff' : C.nuit }]}>{m.rawText || m.text || (m.kind === 'video' ? '🎬 Vidéo partagée' : m.kind === 'challenge' ? '🏆 Défi' : '')}</Text>
                  )}
                </View>
                {flagged ? (
                  <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap', justifyContent: mineSide ? 'flex-end' : 'flex-start' }}>
                    {m.status === 'blocked' ? <Tag label="Bloqué avant envoi" color={C.urgent} bg={C.urgentBg} icon="lock" /> : null}
                    {(m.flags || []).filter((f: any) => f.level !== 'block').map((f: any, i: number) => <Tag key={i} label={FLAG_LABEL[f.type] || f.type} color={f.level === 'urgent' ? C.urgent : C.watch} bg={f.level === 'urgent' ? C.urgentBg : C.watchBg} icon="alert" />)}
                    {m.reported ? <Tag label="Signalé par votre enfant" color={C.urgent} bg={C.urgentBg} icon="flag" /> : null}
                  </View>
                ) : null}
              </View>
            );
          }}
        />
        {!data.readOnly ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.ligne }}>
            <TextInput value={text} onChangeText={setText} placeholder="Écrire un message…" placeholderTextColor="#9AA0B4" style={{ flex: 1, minHeight: 46, borderRadius: 23, backgroundColor: C.brume, paddingHorizontal: 16, fontFamily: F.p, fontSize: 15, color: C.nuit }} />
            {text.trim() ? (
              <Pressable accessibilityLabel="Envoyer" onPress={() => send({ kind: 'text', text: text.trim() })} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.nuit, alignItems: 'center', justifyContent: 'center' }}><Icon name="send" color="#fff" size={20} /></Pressable>
            ) : (
              <HoldToRecord size={46} color={C.brume} onDone={(r) => send({ duration: r.duration }, { uri: r.uri, name: 'vocal.m4a', type: 'audio/m4a' })} />
            )}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
