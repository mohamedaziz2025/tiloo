import { useAudioPlayer } from 'expo-audio';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { mediaUri } from '@/lib/api';
import { ORIGIN } from '@/lib/config';
import { C, F } from '@/lib/theme';
import Icon from './Icon';

export const FILTERS: Record<string, { label: string; color: string; opacity: number }> = {
  none: { label: 'Aucun', color: 'transparent', opacity: 0 },
  soleil: { label: 'Soleil', color: '#FFC933', opacity: 0.18 },
  ocean: { label: 'Océan', color: '#1FB5C9', opacity: 0.18 },
  foret: { label: 'Forêt', color: '#2FCB8B', opacity: 0.16 },
  reve: { label: 'Rêve', color: '#8C7BF7', opacity: 0.2 },
  nuit: { label: 'Nuit', color: '#1E2240', opacity: 0.25 },
};

// Décor posé par l'enfant : stickers, texte, filtre de couleur (jamais de filtre visage).
export function DecorOverlay({ decor }: { decor?: any }) {
  if (!decor) return null;
  const f = FILTERS[decor.filter || 'none'];
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      {f && f.opacity ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: f.color, opacity: f.opacity }} /> : null}
      {(decor.stickers || []).map((s: any, i: number) => (
        <Text key={i} style={{ position: 'absolute', left: `${(s.x || 0.5) * 100 - 6}%`, top: `${(s.y || 0.5) * 100 - 4}%`, fontSize: 52 }}>{s.emoji}</Text>
      ))}
      {decor.text ? (
        <View style={{ position: 'absolute', left: 20, right: 20, top: '58%', alignItems: 'center' }}>
          <Text style={{ fontFamily: F.logo, fontSize: 30, color: decor.textColor || '#fff', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 6 }}>{decor.text}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function VideoCard({
  video, active, token, viewerName, onEnd, paused, onTogglePause,
}: { video: any; active: boolean; token?: string | null; viewerName?: string; onEnd?: () => void; paused?: boolean; onTogglePause?: () => void }) {
  const uri = mediaUri(video.url, token);
  const player = useVideoPlayer(uri ? { uri } : null, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.5;
  });
  const music = useAudioPlayer(video.decor?.music ? `${ORIGIN}/static/music/${video.decor.music}.m4a` : null);
  const voice = useAudioPlayer(video.decor?.voiceUrl ? mediaUri(video.decor.voiceUrl, token) : null);
  const [time, setTime] = useState(0);
  const trimEnd = video.decor?.trimEnd;

  useEffect(() => {
    if (active && !paused) {
      if (video.decor?.trimStart && player.currentTime < video.decor.trimStart) player.currentTime = video.decor.trimStart;
      player.play();
      if (video.decor?.voiceUrl) voice.play();
      if (video.decor?.music) {
        music.volume = 0.35;
        music.loop = true;
        music.play();
      }
    } else {
      player.pause();
      if (video.decor?.music) music.pause();
      if (video.decor?.voiceUrl) voice.pause();
    }
  }, [active, paused, player, music, voice, video.decor?.music, video.decor?.voiceUrl, video.decor?.trimStart]);

  useEventListener(player, 'timeUpdate', (e: any) => {
    setTime(e.currentTime);
    // Découpe simple : la vidéo s'arrête à la fin choisie par l'enfant.
    if (trimEnd && e.currentTime >= trimEnd) {
      player.pause();
      if (video.decor?.music) music.pause();
      onEnd?.();
    }
  });
  useEventListener(player, 'playToEnd', () => {
    if (video.decor?.music) music.pause();
    onEnd?.();
  });

  // Sous-titres toujours actifs.
  const caption = (video.captions || []).filter((c: any) => c.t <= time + 0.2).pop();

  return (
    <View style={{ flex: 1, backgroundColor: video.thumbColor || C.nuit }}>
      {uri ? <VideoView player={player} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} contentFit="cover" nativeControls={false} /> : null}
      {!uri || !active ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 96 }}>{video.emoji || '🎬'}</Text>
        </View>
      ) : null}
      <DecorOverlay decor={video.decor} />
      {viewerName && video.source === 'child' ? (
        // Filigrane discret avec le prénom du spectateur.
        <Text pointerEvents="none" style={{ position: 'absolute', right: 16, top: '45%', fontFamily: F.kidBold, fontSize: 13, color: 'rgba(255,255,255,0.35)', transform: [{ rotate: '-90deg' }] }}>{viewerName} · Tiloo</Text>
      ) : null}
      <Pressable accessibilityLabel={paused ? 'Lecture' : 'Pause'} onPress={onTogglePause} style={{ position: 'absolute', left: 0, right: 90, top: 120, bottom: 220 }}>
        {paused ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(30,34,64,0.55)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="play" size={44} color="#fff" fill="#fff" />
            </View>
          </View>
        ) : null}
      </Pressable>
      {caption ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 96, bottom: 250, alignItems: 'flex-start' }}>
          <Text style={{ backgroundColor: 'rgba(30,34,64,0.78)', color: '#fff', fontFamily: F.kidBold, fontSize: 17, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, overflow: 'hidden' }}>{caption.text}</Text>
        </View>
      ) : null}
    </View>
  );
}

// Petit lecteur (validation parent, Mes vidéos).
export function SimplePlayer({ url, token, decor, height = 420, autoPlay = true, color = C.nuit }: { url: string; token?: string | null; decor?: any; height?: number; autoPlay?: boolean; color?: string }) {
  const uri = mediaUri(url, token);
  const player = useVideoPlayer(uri ? { uri } : null, (p) => {
    p.loop = true;
    p.timeUpdateEventInterval = 0.5;
    if (autoPlay) p.play();
  });
  const music = useAudioPlayer(decor?.music ? `${ORIGIN}/static/music/${decor.music}.m4a` : null);
  const voice = useAudioPlayer(decor?.voiceUrl ? mediaUri(decor.voiceUrl, token) : decor?.voiceUri || null);
  const [playing, setPlaying] = useState(autoPlay);
  useEffect(() => {
    if (playing) {
      if (decor?.music) { music.loop = true; music.volume = 0.35; music.play(); }
      if (decor?.voiceUrl || decor?.voiceUri) { voice.seekTo(0); voice.play(); }
    } else {
      if (decor?.music) music.pause();
      if (decor?.voiceUrl || decor?.voiceUri) voice.pause();
    }
    return () => { try { music.pause(); voice.pause(); } catch {} };
  }, [playing, decor?.music, decor?.voiceUrl, decor?.voiceUri, music, voice]);
  useEventListener(player, 'timeUpdate', (e: any) => {
    if (decor?.trimEnd && e.currentTime >= decor.trimEnd) player.currentTime = decor?.trimStart || 0;
  });
  return (
    <Pressable
      onPress={() => {
        if (playing) player.pause();
        else player.play();
        setPlaying(!playing);
      }}
      style={{ height, flex: height ? undefined : 1, borderRadius: 16, overflow: 'hidden', backgroundColor: color }}>
      {uri ? <VideoView player={player} style={{ flex: 1 }} contentFit="cover" nativeControls={false} /> : null}
      <DecorOverlay decor={decor} />
      {!playing ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(30,34,64,0.6)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="play" size={32} color="#fff" fill="#fff" />
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}
