import { useAudioPlayer } from 'expo-audio';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { KidButton, kt } from '@/components/kid/ui';
import { confirmAction } from '@/components/parent/ui';
import { SimplePlayer, FILTERS } from '@/components/VideoCard';
import { HoldToRecord } from '@/components/Voice';
import { useAuth } from '@/lib/auth';
import { useSession } from '@/lib/childSession';
import { draft } from '@/lib/draft';
import { tap, warn } from '@/lib/feedback';
import { ORIGIN } from '@/lib/config';
import { C, F } from '@/lib/theme';

const STICKERS = ['⭐', '🚀', '🪐', '🌈', '🦄', '🐺', '🦊', '🦕', '🌸', '⚽', '🎨', '🎩', '✨', '❤️', '😂', '👏', '🍕', '🧁', '🌍', '🔥'];
const MUSIC = [
  { key: 'joyeux', label: 'Joyeux', emoji: '😄', color: '#FFC933' },
  { key: 'calme', label: 'Calme', emoji: '🌙', color: '#8C7BF7' },
  { key: 'aventure', label: 'Aventure', emoji: '🗺️', color: '#2FCB8B' },
  { key: 'drole', label: 'Drôle', emoji: '🤪', color: '#FF7A45' },
];
const TEXT_COLORS = ['#FFFFFF', '#FFC933', '#1E2240', '#FF7A45', '#1FB5C9'];

// 27 · Musiques : cartes par ambiance, écoute de 5 secondes à l'appui.
function MusicSheet({ value, onPick, onClose }: { value?: string; onPick: (k?: string) => void; onClose: () => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const player = useAudioPlayer(preview ? `${ORIGIN}/static/music/${preview}.m4a` : null);
  useEffect(() => {
    if (!preview) return;
    player.play();
    const t = setTimeout(() => player.pause(), 5000);
    return () => {
      clearTimeout(t);
      try { player.pause(); } catch {}
    };
  }, [preview, player]);
  return (
    <View style={{ gap: 12 }}>
      <Text style={kt.h2}>Musiques</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' }}>
        {MUSIC.map((m) => (
          <Pressable key={m.key} onPress={() => { tap(); setPreview(m.key); onPick(m.key); }} style={{ width: '48%', minHeight: 100, borderRadius: 24, backgroundColor: m.color, alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 4, borderColor: value === m.key ? C.nuit : 'transparent' }}>
            <Text style={{ fontSize: 36 }}>{m.emoji}</Text>
            <Text style={{ fontFamily: F.title, fontSize: 18, color: C.nuit }}>{m.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KidButton small style={{ flex: 1 }} color="#fff" label="Sans musique" onPress={() => { onPick(undefined); onClose(); }} />
        <KidButton small style={{ flex: 1 }} label="OK" onPress={onClose} />
      </View>
    </View>
  );
}

// 26 · Montage : stickers, texte, musique, couleurs, voix off, découpe simple. Annuler toujours visible.
export default function Edit() {
  const { kid, childToken } = useAuth();
  const session = useSession();
  const d = draft.get();
  const [decor, setDecor] = useState<any>(d?.decor || { stickers: [] });
  const [voiceUri, setVoiceUri] = useState<string | undefined>(d?.voiceUri);
  const [tool, setTool] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const duration = d?.duration || 15;

  useEffect(() => {
    draft.update({ decor, voiceUri });
  }, [decor, voiceUri]);

  if (!d?.uri && !d?.id) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.creme, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Text style={kt.h2}>Pas de vidéo en cours</Text>
        <KidButton label="Filmer" icon="camera" onPress={() => router.replace('/child/camera')} />
      </SafeAreaView>
    );
  }

  const saveDraft = async () => {
    setSaving(true);
    try {
      await kid.upload('/videos', 'file', d.uri && !d.uri.startsWith('/api') ? { uri: d.uri, name: 'video.mp4', type: 'video/mp4' } : null, { meta: { id: d.id, draft: true, title: d.title, idea: d.idea, duration, decor } });
      draft.clear();
      router.replace('/child/my-videos');
    } catch (e: any) {
      // Brouillon refusé (création fermée, réseau…) : Tiloo le dit au lieu de rester muet.
      warn();
      session.pushToast(e.message, 'tiloo');
      setSaving(false);
    }
  };

  const tools = [
    { key: 'stickers', icon: 'smile', label: 'Stickers' },
    { key: 'text', icon: 'type', label: 'Texte' },
    { key: 'music', icon: 'music', label: 'Musique' },
    { key: 'colors', icon: 'palette', label: 'Couleurs' },
    { key: 'voice', icon: 'mic', label: 'Voix off' },
    { key: 'cut', icon: 'scissors', label: 'Couper' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.nuit }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 }}>
        <Pressable accessibilityLabel="Annuler" onPress={() => confirmAction('Annuler la vidéo ?', 'Ta vidéo ne sera pas gardée.', () => { draft.clear(); router.replace('/child/reels'); }, 'Oui, annuler', true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 22, paddingHorizontal: 14, minHeight: 48 }}>
          <Icon name="x" size={22} color="#fff" stroke={2.6} />
          <Text style={{ fontFamily: F.title, fontSize: 17, color: '#fff' }}>Annuler</Text>
        </Pressable>
        <Pressable onPress={saveDraft} disabled={saving} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 22, paddingHorizontal: 14, minHeight: 48 }}>
          <Icon name="bookmark" size={20} color="#fff" stroke={2.4} />
          <Text style={{ fontFamily: F.title, fontSize: 17, color: '#fff' }}>{saving ? '…' : 'Brouillon'}</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1, flexDirection: 'row', paddingHorizontal: 12, gap: 10 }}>
        <View style={{ flex: 1 }}>
          <SimplePlayer url={d.uri!} token={childToken} decor={{ ...decor, voiceUri }} height={undefined as any} color={C.nuitDark} />
        </View>
        <View style={{ gap: 10, justifyContent: 'center' }}>
          {tools.map((t) => (
            <Pressable key={t.key} accessibilityLabel={t.label} onPress={() => { tap(); setTool(t.key); }} style={{ width: 70, minHeight: 66, borderRadius: 20, backgroundColor: tool === t.key ? C.mandarine : 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
              <Icon name={t.icon} size={26} color={tool === t.key ? C.nuit : '#fff'} stroke={2.4} />
              <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: tool === t.key ? C.nuit : '#fff' }}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ padding: 16 }}>
        <KidButton label="Suivant" icon="chevronRight" color={C.mandarine} onPress={() => router.push('/child/before-send')} />
      </View>

      <Modal visible={!!tool} transparent animationType="slide" onRequestClose={() => setTool(null)}>
        <Pressable style={{ flex: 1 }} onPress={() => setTool(null)} />
        <View style={{ backgroundColor: C.creme, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 20, paddingBottom: 34, gap: 14 }}>
          {tool === 'stickers' ? (
            <>
              <Text style={kt.h2}>Stickers</Text>
              <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} style={{ maxHeight: 220 }}>
                {STICKERS.map((s) => (
                  <Pressable key={s} onPress={() => { tap(); setDecor({ ...decor, stickers: [...(decor.stickers || []), { emoji: s, x: 0.15 + Math.random() * 0.6, y: 0.12 + Math.random() * 0.45 }] }); }} style={{ width: 58, height: 58, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 32 }}>{s}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <KidButton small style={{ flex: 1 }} color="#fff" label="Enlever le dernier" icon="undo" onPress={() => setDecor({ ...decor, stickers: (decor.stickers || []).slice(0, -1) })} />
                <KidButton small style={{ flex: 1 }} label="OK" onPress={() => setTool(null)} />
              </View>
            </>
          ) : tool === 'text' ? (
            <>
              <Text style={kt.h2}>Texte</Text>
              <TextInput value={decor.text || ''} onChangeText={(t) => setDecor({ ...decor, text: t.slice(0, 40) })} placeholder="Ma super vidéo !" style={{ backgroundColor: '#fff', borderRadius: 18, padding: 14, fontFamily: F.title, fontSize: 22, color: C.nuit }} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {TEXT_COLORS.map((c) => <Pressable key={c} onPress={() => setDecor({ ...decor, textColor: c })} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c, borderWidth: decor.textColor === c ? 4 : 1, borderColor: C.nuit }} />)}
              </View>
              <KidButton small label="OK" onPress={() => setTool(null)} />
            </>
          ) : tool === 'music' ? (
            <MusicSheet value={decor.music} onPick={(k) => setDecor({ ...decor, music: k })} onClose={() => setTool(null)} />
          ) : tool === 'colors' ? (
            <>
              <Text style={kt.h2}>Couleurs</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {Object.entries(FILTERS).map(([k, f]) => (
                  <Pressable key={k} onPress={() => { tap(); setDecor({ ...decor, filter: k }); }} style={{ minWidth: 96, minHeight: 56, borderRadius: 18, backgroundColor: k === 'none' ? '#fff' : f.color, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: (decor.filter || 'none') === k ? C.nuit : 'transparent' }}>
                    <Text style={{ fontFamily: F.title, fontSize: 17, color: k === 'nuit' ? '#fff' : C.nuit }}>{f.label}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={kt.small}>Les couleurs changent l’ambiance, jamais ton visage.</Text>
              <KidButton small label="OK" onPress={() => setTool(null)} />
            </>
          ) : tool === 'voice' ? (
            <View style={{ alignItems: 'center', gap: 14 }}>
              <Text style={kt.h2}>Voix off</Text>
              <Text style={[kt.small, { textAlign: 'center' }]}>Appuie longtemps sur le micro et raconte ta vidéo.</Text>
              <HoldToRecord max={duration} onDone={(r) => setVoiceUri(r.uri)} />
              {voiceUri ? <Text style={kt.body}>✅ Voix enregistrée</Text> : null}
              <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
                {voiceUri ? <KidButton small style={{ flex: 1 }} color="#fff" label="Effacer" onPress={() => setVoiceUri(undefined)} /> : null}
                <KidButton small style={{ flex: 1 }} label="OK" onPress={() => setTool(null)} />
              </View>
            </View>
          ) : tool === 'cut' ? (
            <>
              <Text style={kt.h2}>Couper</Text>
              {[
                { key: 'trimStart', label: 'Début', value: decor.trimStart || 0, min: 0, max: Math.max(0, (decor.trimEnd || duration) - 2) },
                { key: 'trimEnd', label: 'Fin', value: decor.trimEnd || duration, min: (decor.trimStart || 0) + 2, max: duration },
              ].map((s) => (
                <View key={s.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Text style={[kt.h3, { width: 70 }]}>{s.label}</Text>
                  <Pressable onPress={() => setDecor({ ...decor, [s.key]: Math.max(s.min, s.value - 1) })} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Icon name="minus" stroke={3} /></Pressable>
                  <Text style={[kt.h2, { minWidth: 60, textAlign: 'center' }]}>{s.value} s</Text>
                  <Pressable onPress={() => setDecor({ ...decor, [s.key]: Math.min(s.max, s.value + 1) })} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" stroke={3} /></Pressable>
                </View>
              ))}
              <KidButton small label="OK" onPress={() => setTool(null)} />
            </>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}
