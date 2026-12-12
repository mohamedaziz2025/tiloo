import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { KidButton, Loading } from '@/components/kid/ui';
import ReelPlayer from '@/components/ReelPlayer';
import Tiloo, { Reaction, WOLF_REACTIONS } from '@/components/Tiloo';
import VideoCard from '@/components/VideoCard';
import { kidCan } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { tap } from '@/lib/feedback';
import { mmss, PLATFORM_LABEL, useNoCapture } from '@/lib/kid';
import { useLayout } from '@/lib/layout';
import { C, F } from '@/lib/theme';

// 27 · Reels « Pour toi » et 28 · « Mes amis » : plein écran vertical, réactions et favoris, aucun bouton de partage.
export default function Reels() {
  const { kid, child, childToken } = useAuth();
  const insets = useSafeAreaInsets();
  const { height: H, width: W } = useWindowDimensions();
  const { tablet } = useLayout();
  const barH = (tablet ? 100 : 72) + insets.bottom;
  const [tab, setTab] = useState<'reels' | 'friends'>('reels');
  const [feed, setFeed] = useState<any>(null);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(true);
  const [paused, setPaused] = useState(false);
  const [reactFor, setReactFor] = useState<string | null>(null);
  const [moreFor, setMoreFor] = useState<string | null>(null);
  const [reactions, setReactions] = useState<Record<string, string>>({});
  const [favs, setFavs] = useState<Record<string, boolean>>({});
  const [remaining, setRemaining] = useState<number | null>(null);
  const viewed = useRef<Set<string>>(new Set());
  // Création ouverte : réglage du parent et formule de la famille.
  const canCreate = child?.settings?.creation !== false && kidCan(child, 'videoCreation');
  useNoCapture(focused && child?.settings?.blockScreenshots !== false, 'reels');

  const load = useCallback(async (t = tab) => {
    setFeed(null);
    setActive(0);
    const d = t === 'reels' ? await kid.get('/reels/feed').catch(() => null) : await kid.get('/videos/feed?tab=friends').catch(() => null);
    if (!d) return setFeed({ items: [], quota: 15, remaining: 0 });
    const items = t === 'reels' ? d.reels.map((r: any) => ({ ...r, kind: 'reel' })) : d.videos.map((v: any) => ({ ...v, kind: 'friend' }));
    setFeed({ ...d, items, disabled: d.disabled });
    setRemaining(d.remaining);
  }, [kid, tab]);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      load();
      return () => setFocused(false);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const items = feed ? [...feed.items, { id: '__end', end: true }] : [];
  const current = items[active];

  useEffect(() => {
    if (!current || current.end || viewed.current.has(current.id) || !focused) return;
    viewed.current.add(current.id);
    const path = current.kind === 'reel' ? `/reels/${current.id}/view` : `/videos/${current.id}/view`;
    kid.post(path).then((r) => setRemaining(r.remaining)).catch(() => {});
  }, [current, focused, kid]);

  const onViewable = useRef(({ viewableItems }: any) => {
    if (viewableItems[0]) {
      setActive(viewableItems[0].index);
      setPaused(false);
      setReactFor(null);
      setMoreFor(null);
    }
  }).current;

  const switchTab = (t: 'reels' | 'friends') => {
    tap();
    setTab(t);
    load(t);
  };
  const react = async (item: any, e: string) => {
    tap();
    setReactions({ ...reactions, [item.id]: e });
    setReactFor(null);
    await kid.post(item.kind === 'reel' ? `/reels/${item.id}/react` : `/videos/${item.id}/react`, { emoji: e }).catch(() => {});
  };
  const keep = async (item: any) => {
    tap();
    const r = await kid.post(item.kind === 'reel' ? `/reels/${item.id}/favorite` : `/videos/${item.id}/favorite`).catch(() => null);
    if (r) setFavs({ ...favs, [item.id]: r.favorite });
  };

  const quota = feed?.quota || 15;
  const left = remaining ?? feed?.remaining ?? quota;
  const dashes = Math.min(quota, 15);

  const endScreen = (
    <View style={{ height: H, width: W, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 16, backgroundColor: C.nuit }}>
      <Tiloo size={130} mood="proud" />
      <Text style={{ fontFamily: F.logo, fontSize: 28, color: '#fff', textAlign: 'center' }}>{left > 0 && feed?.items?.length ? 'C’est tout pour cet onglet !' : 'Tu as tout vu pour aujourd’hui'}</Text>
      <Text style={{ fontFamily: F.kidBold, fontSize: 16, color: 'rgba(255,255,255,0.8)', textAlign: 'center' }}>Et si tu gagnais quelques étoiles avec le jeu du jour ?</Text>
      <KidButton label="Jouer" icon="gamepad" color={C.menthe} onPress={() => router.push('/child/games')} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.nuit }}>
      {!feed ? (
        <View style={{ flex: 1, justifyContent: 'center' }}><Loading color="#fff" /></View>
      ) : feed.disabled ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 16 }}>
          <Tiloo size={130} mood="thinking" />
          <Text style={{ fontFamily: F.title, fontSize: 22, color: '#fff', textAlign: 'center' }}>Les vidéos de tes amis font une pause.</Text>
        </View>
      ) : feed.items.length === 0 ? (
        feed.ended || left === 0 ? endScreen : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 18 }}>
            <Tiloo size={130} mood="curious" />
            <Text style={{ fontFamily: F.title, fontSize: 22, color: '#fff', textAlign: 'center' }}>{tab === 'friends' ? (canCreate ? 'Pas encore de vidéo de tes amis. Et si tu en filmais une ?' : 'Pas encore de vidéo de tes amis.') : 'Tiloo prépare tes prochains reels !'}</Text>
            {tab === 'friends' && canCreate ? <KidButton label="Créer une vidéo" icon="camera" color={C.mandarine} onPress={() => router.push('/child/create')} /> : null}
          </View>
        )
      ) : (
        <FlatList
          data={items}
          keyExtractor={(v) => v.id}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          snapToInterval={H}
          decelerationRate="fast"
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          getItemLayout={(_, i) => ({ length: H, offset: H * i, index: i })}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
          removeClippedSubviews
          renderItem={({ item, index }) => {
            if (item.end) return endScreen;
            const on = index === active && focused;
            return (
              <View style={{ height: H, width: W, backgroundColor: item.color || C.nuit }}>
                {item.kind === 'reel' ? (
                  <ReelPlayer reel={item} active={on} paused={paused} />
                ) : (
                  <VideoCard video={item} active={on} paused={paused} token={childToken} viewerName={child?.firstName} onTogglePause={() => setPaused((p) => !p)} />
                )}
                {item.kind === 'reel' ? <Pressable accessibilityLabel={paused ? 'Lecture' : 'Pause'} onPress={() => setPaused((p) => !p)} style={{ position: 'absolute', left: 0, right: 90, top: 120, bottom: barH + 20 }} /> : null}
                {paused ? (
                  <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 78, height: 78, borderRadius: 39, backgroundColor: 'rgba(30,34,64,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="play" size={40} color="#fff" fill="#fff" />
                    </View>
                  </View>
                ) : null}
                {/* Colonne de droite : réagir, garder. Aucun partage, aucun lien vers la plateforme. */}
                <View style={{ position: 'absolute', right: tablet ? 30 : 12, bottom: barH + 24, gap: 12, alignItems: 'center' }}>
                  {[
                    { key: 'react', icon: 'smile', label: 'Réagir', emoji: reactions[item.id] || item.myReaction, onPress: () => setReactFor(reactFor === item.id ? null : item.id) },
                    { key: 'fav', icon: 'bookmark', label: 'Garder', on: favs[item.id], onPress: () => keep(item) },
                    { key: 'more', icon: 'info', label: moreFor === item.id ? 'Masquer' : 'Infos', on: moreFor === item.id, onPress: () => setMoreFor(moreFor === item.id ? null : item.id) },
                  ].map((b: any) => (
                    <Pressable key={b.key} accessibilityLabel={b.label} onPress={b.onPress} style={{ alignItems: 'center', gap: 4 }}>
                      <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: b.on ? C.citron : 'rgba(30,34,64,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' }}>
                        {b.emoji ? <Reaction value={b.emoji} size={34} /> : <Icon name={b.icon} size={24} color={b.on ? C.nuit : '#fff'} stroke={2.2} fill={b.on ? C.nuit : 'none'} />}
                      </View>
                      <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: '#fff' }}>{b.label}</Text>
                    </Pressable>
                  ))}
                </View>
                {reactFor === item.id ? (
                  <View style={{ position: 'absolute', right: tablet ? 90 : 70, bottom: barH + 190, flexDirection: 'row', gap: 4, backgroundColor: '#fff', borderRadius: 30, padding: 6 }}>
                    {WOLF_REACTIONS.map((r) => (
                      <Pressable key={r.id} accessibilityLabel={`Réagir : ${r.label}`} onPress={() => react(item, r.id)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                        <Tiloo size={38} mood={r.mood} bounce={false} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                {/* Rien que la vidéo : pas de texte par défaut. Le bouton « i » (colonne de droite) affiche titre et description. */}
                {moreFor === item.id ? (
                  <View pointerEvents="none" style={{ position: 'absolute', left: tablet ? 40 : 18, right: tablet ? 120 : 84, bottom: barH + 12, gap: 6 }}>
                    <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: '#fff', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 }}>
                      {item.kind === 'reel'
                        ? `${item.author}${PLATFORM_LABEL[item.via] ? ` · ${PLATFORM_LABEL[item.via]}` : ''}${item.duration ? ` · ${mmss(item.duration)}` : ''}`
                        : item.author?.firstName}
                    </Text>
                    <Text style={{ fontFamily: F.logo, fontSize: tablet ? 26 : 20, lineHeight: tablet ? 30 : 23, color: '#fff', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6 }}>{item.title}</Text>
                    {item.caption ? (
                      <View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(14,16,36,0.78)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }}>
                        <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: '#fff' }}>{item.caption}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          }}
        />
      )}
      {/* Onglets centrés en haut, quota du jour, bouton « + » pour créer. */}
      <View style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, alignItems: 'center', gap: 8 }}>
        <View style={{ flexDirection: 'row', backgroundColor: 'rgba(14,16,36,0.55)', borderRadius: 22, padding: 4 }}>
          {(child?.settings?.friendVideos === false ? (['reels'] as const) : (['reels', 'friends'] as const)).map((t) => (
            <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: tab === t }} onPress={() => switchTab(t)} style={{ paddingHorizontal: 16, minHeight: 38, borderRadius: 19, justifyContent: 'center', backgroundColor: tab === t ? '#fff' : 'transparent' }}>
              <Text style={{ fontFamily: F.kidBold, fontSize: 15, color: tab === t ? C.nuit : '#fff' }}>{t === 'reels' ? 'Pour toi' : 'Mes amis'}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 3 }} accessibilityLabel={`Encore ${left} reels aujourd’hui`}>
          {Array.from({ length: dashes }).map((_, i) => (
            <View key={i} style={{ width: 9, height: 3, borderRadius: 2, backgroundColor: i < Math.round(((quota - left) / quota) * dashes) ? 'rgba(255,255,255,0.35)' : '#fff' }} />
          ))}
        </View>
        {canCreate ? (
          <Pressable accessibilityLabel="Créer une vidéo" onPress={() => router.push('/child/create')} style={{ position: 'absolute', right: 0, top: 2, width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(14,16,36,0.55)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="plus" size={22} color="#fff" stroke={2.6} />
          </Pressable>
        ) : null}
        <Pressable accessibilityLabel="Mes favoris" onPress={() => router.push('/child/favorites')} style={{ position: 'absolute', left: 0, top: 2, width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(14,16,36,0.55)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="bookmark" size={20} color="#fff" stroke={2.4} />
        </Pressable>
      </View>
    </View>
  );
}
