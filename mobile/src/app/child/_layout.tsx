import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { Redirect, router, Stack, usePathname } from 'expo-router';
import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BlueLight from '@/components/BlueLight';
import { KidButton } from '@/components/kid/ui';
import Tiloo, { StarShape } from '@/components/Tiloo';
import { useAuth } from '@/lib/auth';
import { ChildSessionProvider, useSession } from '@/lib/childSession';
import { ORIGIN } from '@/lib/config';
import { warn } from '@/lib/feedback';
import { C, F } from '@/lib/theme';

// L'appareil sonne à la demande du parent (« Faire sonner l'appareil »).
function Ring({ onStop }: { onStop: () => void }) {
  const player = useAudioPlayer(`${ORIGIN}/static/music/ring.m4a`);
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    player.loop = true;
    player.volume = 1;
    player.play();
    const v = setInterval(warn, 1200);
    const stop = setTimeout(onStop, 60000);
    return () => {
      clearInterval(v);
      clearTimeout(stop);
      try { player.pause(); } catch {}
    };
  }, [player, onStop]);
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.nuit, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 20 }}>
      <Tiloo size={190} mood="surprised" />
      <Text style={{ fontFamily: F.logo, fontSize: 34, color: '#fff', textAlign: 'center' }}>Tiloo te cherche !</Text>
      <KidButton style={{ alignSelf: 'stretch' }} label="Je suis là !" icon="hand" color="#fff" onPress={onStop} />
    </View>
  );
}

function Overlays() {
  const { state, toasts, nudge, clearNudge, ringing, stopRing, warm } = useSession();
  const pathname = usePathname();
  // Pendant la fermeture, seules les missions et les messages de la famille restent ouverts.
  const allowedWhenClosed = ['/child/missions', '/child/mission', '/child/messages', '/child/chat', '/child/goodnight', '/child/exit'].some((p) => pathname.startsWith(p));
  const paused = state?.phase === 'paused';
  const closed = state?.phase === 'closed' && !allowedWhenClosed;
  return (
    <>
      <BlueLight level={warm} />
      {toasts.length ? (
        <SafeAreaView pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', gap: 8 }}>
          {toasts.map((t) => (
            <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.kind === 'stars' ? C.citron : '#fff', borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, marginHorizontal: 20, elevation: 6, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10 }}>
              {t.kind === 'stars' ? <StarShape size={24} fill="#fff" /> : <Tiloo size={34} bounce={false} />}
              <Text style={{ fontFamily: F.kidBold, fontSize: 17, color: C.nuit, flexShrink: 1 }}>{t.text}</Text>
            </View>
          ))}
        </SafeAreaView>
      ) : null}
      {nudge && !paused && !closed ? (
        // 44 · Bientôt la fin : petit bandeau de Tiloo à 10 et à 2 minutes.
        <SafeAreaView pointerEvents="box-none" edges={['top']} style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
          <Pressable onPress={clearNudge} style={{ margin: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.nuit, borderRadius: 20, padding: 10, paddingRight: 16 }}>
            <Tiloo size={40} mood={state?.phase === 'two' ? 'yawning' : 'happy'} bounce={false} />
            <Text style={{ flex: 1, fontFamily: F.kidBold, fontSize: 15, color: '#fff' }}>{nudge}</Text>
            <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.citron }}>OK</Text>
          </Pressable>
        </SafeAreaView>
      ) : null}
      {paused ? (
        // 53 · Pause repas, déclenchée à distance par le parent.
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.creme, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 20 }}>
          <View>
            <Tiloo size={200} mood="happy" />
            <Text style={{ position: 'absolute', right: -10, bottom: 0, fontSize: 64 }}>🍽️</Text>
          </View>
          <Text style={{ fontFamily: F.logo, fontSize: 34, color: C.nuit, textAlign: 'center' }}>C’est l’heure de manger !</Text>
          <Text style={{ fontFamily: F.kidBold, fontSize: 19, color: C.encre, textAlign: 'center' }}>Tiloo garde tout bien au chaud. On se retrouve après !</Text>
        </View>
      ) : null}
      {closed ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#2A2F55', alignItems: 'center', justifyContent: 'center', padding: 28, gap: 18 }}>
          <Tiloo size={190} mood="sleeping" bounce={false} />
          <Text style={{ fontFamily: F.logo, fontSize: 32, color: '#fff', textAlign: 'center' }}>Tiloo dort</Text>
          <Text style={{ fontFamily: F.kidBold, fontSize: 18, color: '#E3E5EE', textAlign: 'center' }}>
            {state?.closed === 'early' ? `Il se réveille à ${String(state?.opensAt).replace(':00', ' h')}.` : 'On se retrouve demain !'}
          </Text>
          <View style={{ alignSelf: 'stretch', gap: 12, marginTop: 10 }}>
            <KidButton label="Mes missions" icon="backpack" color={C.mandarine} onPress={() => router.push('/child/missions')} />
            <KidButton label="Messages de ma famille" icon="chat" color={C.lavande} onPress={() => router.push('/child/messages')} />
            <KidButton label="Changer de joueur" icon="lock" color="#fff" onPress={() => router.push('/child/exit')} />
          </View>
        </View>
      ) : null}
      {ringing ? <Ring onStop={stopRing} /> : null}
    </>
  );
}

export default function ChildLayout() {
  const { childToken, ready } = useAuth();
  if (ready && !childToken) return <Redirect href="/" />;
  return (
    <ChildSessionProvider>
      <View style={{ flex: 1 }}>
        <Stack id={undefined} screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
        <Overlays />
      </View>
    </ChildSessionProvider>
  );
}
