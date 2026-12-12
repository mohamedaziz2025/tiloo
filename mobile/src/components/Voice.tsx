import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder } from 'expo-audio';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { tap } from '@/lib/feedback';
import { C, F } from '@/lib/theme';
import Icon from './Icon';

// Micro à maintenir : on relâche pour envoyer (messages vocaux courts).
export function HoldToRecord({ onDone, max = 30, color = C.lavande, size = 64, onError }: { onDone: (r: { uri: string; duration: number }) => void; max?: number; color?: string; size?: number; onError?: (m: string) => void }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const started = useRef(0);
  const timer = useRef<any>(null);
  // Doigt posé sur le micro : si on le relâche pendant la demande d'autorisation, on n'enregistre pas dans le vide.
  const holding = useRef(false);

  const start = async () => {
    holding.current = true;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) return onError?.('Tiloo a besoin du micro. Autorise-le dans les réglages du téléphone.');
      if (!holding.current) return onError?.('Autorisation donnée ! Maintiens le micro et parle.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      if (!holding.current) return;
      recorder.record();
      tap();
      started.current = Date.now();
      setRecording(true);
      setSecs(0);
      timer.current = setInterval(() => {
        const s = Math.floor((Date.now() - started.current) / 1000);
        setSecs(s);
        if (s >= max) stop();
      }, 250);
    } catch {
      onError?.('Le micro ne marche pas pour le moment.');
    }
  };
  const stop = async () => {
    holding.current = false;
    if (!started.current) return;
    clearInterval(timer.current);
    const duration = Math.round((Date.now() - started.current) / 1000);
    started.current = 0;
    setRecording(false);
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const uri = recorder.uri || recorder.getStatus?.().url;
      if (duration < 1) onError?.('Maintiens le micro appuyé pour parler, puis relâche pour envoyer.');
      else if (uri) onDone({ uri, duration });
      else onError?.('L’enregistrement n’a pas marché, réessaie.');
    } catch {
      onError?.('L’enregistrement n’a pas marché, réessaie.');
    }
  };
  useEffect(() => () => clearInterval(timer.current), []);

  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Pressable
        accessibilityLabel="Maintenir pour enregistrer"
        onPressIn={start}
        onPressOut={stop}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: recording ? C.urgent : color, alignItems: 'center', justifyContent: 'center', transform: [{ scale: recording ? 1.15 : 1 }] }}>
        <Icon name="mic" size={size * 0.45} color={recording ? '#fff' : C.nuit} stroke={2.4} />
      </Pressable>
      {recording ? <Text style={{ fontFamily: F.kidBold, color: C.urgent, fontSize: 15 }}>0:{String(secs).padStart(2, '0')}</Text> : null}
    </View>
  );
}

export function VoicePlayer({ uri, duration, color = C.lavande, dark }: { uri: string; duration?: number; color?: string; dark?: boolean }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  useEffect(() => {
    if (status.didJustFinish) player.seekTo(0);
  }, [status.didJustFinish, player]);
  const total = duration || Math.round(status.duration || 0);
  const pos = Math.round(status.currentTime || 0);
  return (
    <Pressable
      accessibilityLabel="Écouter le message vocal"
      onPress={() => {
        tap();
        if (status.playing) player.pause();
        else {
          setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
          player.play();
        }
      }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 160 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: dark ? '#fff' : color, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={status.playing ? 'pause' : 'play'} size={20} color={C.nuit} stroke={2.6} fill={status.playing ? 'none' : C.nuit} />
      </View>
      <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: dark ? 'rgba(255,255,255,0.35)' : C.ligne }}>
        <View style={{ width: `${total ? Math.min(100, (pos / total) * 100) : 0}%`, height: 6, borderRadius: 3, backgroundColor: dark ? '#fff' : C.nuit }} />
      </View>
      <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: dark ? '#fff' : C.nuit }}>0:{String(status.playing ? pos : total).padStart(2, '0')}</Text>
    </Pressable>
  );
}
