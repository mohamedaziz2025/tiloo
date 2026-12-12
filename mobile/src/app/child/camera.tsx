import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import Icon from '@/components/Icon';
import { KidButton, KidHeader } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { draft } from '@/lib/draft';
import { tap } from '@/lib/feedback';
import { C, F } from '@/lib/theme';

// 25 · Caméra : plein écran, gros bouton rond Nuit avec anneau de progression, 15/30/60 s, compte à rebours 3-2-1.
export default function Camera() {
  const { idea } = useLocalSearchParams<{ idea?: string }>();
  const { child } = useAuth();
  const max = child?.settings?.maxDuration || 30;
  const durations = [15, 30, 60].filter((d) => d <= max);
  const [limit, setLimit] = useState(durations[durations.length - 1] || 15);
  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [count, setCount] = useState<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const cam = useRef<CameraView>(null);
  const timer = useRef<any>(null);
  const started = useRef(0);

  useEffect(() => () => clearInterval(timer.current), []);

  const finish = (uri: string, duration: number) => {
    draft.start({ uri, duration, idea, title: idea || 'Ma vidéo' });
    router.replace('/child/edit');
  };

  const record = async () => {
    tap();
    if (recording) {
      cam.current?.stopRecording();
      return;
    }
    for (const n of [3, 2, 1]) {
      setCount(n);
      await new Promise((r) => setTimeout(r, 800));
    }
    setCount(null);
    setRecording(true);
    started.current = Date.now();
    setElapsed(0);
    timer.current = setInterval(() => setElapsed((Date.now() - started.current) / 1000), 200);
    try {
      const res = await cam.current?.recordAsync({ maxDuration: limit });
      clearInterval(timer.current);
      setRecording(false);
      const duration = Math.round((Date.now() - started.current) / 1000);
      if (res?.uri) finish(res.uri, Math.min(duration, limit));
    } catch {
      clearInterval(timer.current);
      setRecording(false);
    }
  };

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], videoMaxDuration: limit, quality: 0.7 });
    if (!r.canceled && r.assets?.[0]) {
      const a = r.assets[0];
      finish(a.uri, Math.min(limit, Math.round((a.duration || 0) / 1000) || limit));
    }
  };

  const granted = camPerm?.granted && micPerm?.granted;
  if (Platform.OS === 'web' || !granted) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.creme }}>
        <KidHeader title="Filmer" />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 18 }}>
          <Tiloo size={140} mood="curious" />
          <Text style={{ fontFamily: F.title, fontSize: 22, color: C.nuit, textAlign: 'center' }}>
            {Platform.OS === 'web' ? 'Choisis une vidéo sur ton appareil.' : 'Tiloo a besoin de la caméra et du micro pour filmer.'}
          </Text>
          {Platform.OS !== 'web' ? <KidButton label="J’autorise" icon="camera" onPress={async () => { await requestCam(); await requestMic(); }} /> : null}
          <KidButton label="Choisir une vidéo" icon="image" color="#fff" onPress={pick} />
        </View>
      </SafeAreaView>
    );
  }

  const r = 40;
  const circ = 2 * Math.PI * r;
  const p = Math.min(1, elapsed / limit);
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView ref={cam} style={{ flex: 1 }} facing={facing} mode="video" mirror={facing === 'front'} videoQuality="720p" />
      <SafeAreaView style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <KidHeader light title="" right={
          <Pressable accessibilityLabel="Retourner la caméra" disabled={recording} onPress={() => setFacing(facing === 'front' ? 'back' : 'front')} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="flip" size={28} color="#fff" stroke={2.6} />
          </Pressable>
        } />
        {idea ? (
          <View style={{ marginHorizontal: 20, backgroundColor: 'rgba(30,34,64,0.6)', borderRadius: 18, padding: 12 }}>
            <Text style={{ fontFamily: F.title, fontSize: 18, color: '#fff' }}>💡 {idea}</Text>
          </View>
        ) : null}
      </SafeAreaView>
      {count ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.logo, fontSize: 160, color: '#fff' }}>{count}</Text>
        </View>
      ) : null}
      <SafeAreaView edges={['bottom']} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center', paddingBottom: 18, gap: 14 }}>
        {!recording ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {durations.map((d) => (
              <Pressable key={d} onPress={() => setLimit(d)} style={{ minWidth: 70, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: limit === d ? '#fff' : 'rgba(255,255,255,0.2)' }}>
                <Text style={{ fontFamily: F.title, fontSize: 18, color: limit === d ? C.nuit : '#fff' }}>{d} s</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={{ fontFamily: F.logo, fontSize: 22, color: '#fff' }}>0:{String(Math.floor(elapsed)).padStart(2, '0')} / 0:{String(limit).padStart(2, '0')}</Text>
        )}
        <Pressable accessibilityLabel={recording ? 'Arrêter' : 'Filmer'} onPress={record} disabled={count !== null} style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={96} height={96} style={{ position: 'absolute' }}>
            <Circle cx={48} cy={48} r={r} stroke="rgba(255,255,255,0.4)" strokeWidth={6} fill="none" />
            <Circle cx={48} cy={48} r={r} stroke={C.mandarine} strokeWidth={6} fill="none" strokeDasharray={`${circ * p} ${circ}`} strokeLinecap="round" transform="rotate(-90 48 48)" />
          </Svg>
          <View style={{ width: recording ? 36 : 66, height: recording ? 36 : 66, borderRadius: recording ? 10 : 33, backgroundColor: recording ? C.urgent : C.nuit, borderWidth: recording ? 0 : 4, borderColor: '#fff' }} />
        </Pressable>
        {!recording ? (
          <Pressable onPress={pick} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="image" size={20} color="#fff" />
            <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: '#fff' }}>Choisir une vidéo</Text>
          </Pressable>
        ) : null}
      </SafeAreaView>
    </View>
  );
}
