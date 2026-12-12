import { router } from 'expo-router';
import React, { useRef } from 'react';
import { Animated, Image, PanResponder, Pressable, Text, View } from 'react-native';
import { mediaUri } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { MISSION_ICON } from '@/lib/kid';
import { C, F } from '@/lib/theme';
import Avatar from '../Avatar';
import Icon from '../Icon';
import { notify, pt, Tag } from './ui';

const TYPE: Record<string, { label: string; color: string; bg: string }> = {
  video: { label: 'Vidéo', color: C.lagonDark, bg: C.tintLagon },
  friend: { label: 'Ami', color: C.lavandeDark, bg: C.tintLavande },
  mission: { label: 'Mission', color: C.mandarineDark, bg: C.tintMandarine },
  photo: { label: 'Photo', color: C.lagonDark, bg: C.tintLagon },
  reward: { label: 'Boutique', color: C.citronDark, bg: C.tintCitron },
  friendVideo: { label: 'Ami', color: C.lagonDark, bg: C.tintLagon },
  proof: { label: 'Défi', color: C.lavandeDark, bg: C.tintLavande },
  alert: { label: 'Alerte', color: C.watch, bg: C.watchBg },
};

// Chaque élément se traite en un geste (glisser à droite pour valider, à gauche pour refuser) ou en un appui.
export function useInboxActions(onDone: () => void) {
  const { adult } = useAuth();
  const act = async (item: any, accept: boolean) => {
    try {
      if (item.type === 'video') {
        if (accept) await adult.post(`/videos/${item.id}/review`, { decision: 'publish' });
        else return router.push({ pathname: '/parent/video/[id]', params: { id: item.id, refuse: '1' } });
      } else if (item.type === 'friend') await adult.post(`/friends/requests/${item.id}`, { accept });
      else if (item.type === 'friendVideo') await adult.post(`/videos/${item.id}/viewer`, { child: item.childId, accept });
      else if (item.type === 'proof') {
        if (accept) await adult.post(`/play/challenges/${item.id}/review`, { child: item.childId, success: true });
        else return router.push({ pathname: '/parent/proof/[id]', params: { id: item.id, child: item.childId, redo: '1' } });
      }
      else if (item.type === 'mission') {
        if (accept) await adult.post(`/missions/${item.id}/confirm`, { encouragement: 'Bravo, mission réussie !' });
        else await adult.post(`/missions/${item.id}/reject`, { note: 'Encore un petit effort, tu y es presque !' });
      } else if (item.type === 'photo') await adult.post(`/chat/messages/${item.id}/photo`, { accept });
      else if (item.type === 'reward') await adult.post(`/family/reward-requests/${item.id}`, { accept });
      else if (item.type === 'alert') return router.push({ pathname: '/parent/alert/[id]', params: { id: item.id } });
      onDone();
    } catch (e: any) {
      notify('Action impossible', e.message);
    }
  };
  const open = (item: any) => {
    const to: Record<string, any> = {
      video: { pathname: '/parent/video/[id]', params: { id: item.id } },
      friend: { pathname: '/parent/friend-request/[id]', params: { id: item.id } },
      mission: { pathname: '/parent/mission/[id]', params: { id: item.id } },
      alert: { pathname: '/parent/alert/[id]', params: { id: item.id } },
      reward: '/parent/rewards',
      friendVideo: { pathname: '/parent/friend-videos/[id]', params: { id: item.childId } },
      proof: { pathname: '/parent/proof/[id]', params: { id: item.id, child: item.childId } },
    };
    if (to[item.type]) router.push(to[item.type]);
  };
  return { act, open };
}

export default function InboxRow({ item, onAct, onOpen, border = true }: { item: any; onAct: (accept: boolean) => void; onOpen: () => void; border?: boolean }) {
  const { adultToken } = useAuth();
  const x = useRef(new Animated.Value(0)).current;
  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dy) < 12,
      onPanResponderMove: Animated.event([null, { dx: x }], { useNativeDriver: false }),
      onPanResponderRelease: (_, g) => {
        if (g.dx > 90) Animated.timing(x, { toValue: 400, duration: 180, useNativeDriver: false }).start(() => onAct(true));
        else if (g.dx < -90) Animated.timing(x, { toValue: -400, duration: 180, useNativeDriver: false }).start(() => { x.setValue(0); onAct(false); });
        else Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
      },
    })
  ).current;
  const t = TYPE[item.type] || TYPE.alert;
  const thumb =
    item.type === 'video' || item.type === 'friendVideo' ? (
      <View style={{ width: 44, height: 56, borderRadius: 8, backgroundColor: item.blocked ? C.urgent : item.type === 'friendVideo' ? C.lavandeDark : C.lagonDark, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={item.blocked ? 'alert' : 'playCircle'} size={20} color="#fff" />
      </View>
    ) : item.type === 'friend' ? (
      <Avatar avatar={item.other?.avatar} size={44} />
    ) : item.photoUrl ? (
      <Image source={{ uri: mediaUri(item.photoUrl, adultToken) }} style={{ width: 44, height: 44, borderRadius: 12 }} />
    ) : (
      <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={item.type === 'mission' ? MISSION_ICON[item.template] || 'backpack' : item.type === 'reward' ? 'gift' : item.type === 'proof' ? 'camera' : item.level === 'urgent' ? 'alert' : 'eye'} size={22} color={t.color} stroke={1.8} />
      </View>
    );
  return (
    <View style={{ borderTopWidth: border ? 1 : 0, borderTopColor: C.ligne, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="check" color={C.ok} /><Text style={{ fontFamily: F.pSemi, color: C.ok }}>{item.type === 'reward' ? 'Remis' : 'Valider'}</Text></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={{ fontFamily: F.pSemi, color: C.urgent }}>Refuser</Text><Icon name="x" color={C.urgent} /></View>
      </View>
      <Animated.View {...responder.panHandlers} style={{ transform: [{ translateX: x }], backgroundColor: '#fff' }}>
        <Pressable onPress={onOpen} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 }}>
          {thumb}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={pt.semi} numberOfLines={2}>{item.title}</Text>
            <Text style={pt.muted} numberOfLines={1}>{item.subtitle}</Text>
          </View>
          <Tag label={t.label} color={t.color} bg={t.bg} />
          {item.type !== 'alert' ? (
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable accessibilityLabel="Refuser" onPress={() => onAct(false)} style={{ width: 40, height: 40, borderRadius: 10, borderWidth: 1, borderColor: C.ligne, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="x" size={18} color="#5C6178" />
              </Pressable>
              <Pressable accessibilityLabel={item.type === 'reward' ? 'Remis' : 'Valider'} onPress={() => onAct(true)} style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: C.nuit, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="check" size={18} color="#fff" stroke={2.4} />
              </Pressable>
            </View>
          ) : null}
        </Pressable>
      </Animated.View>
    </View>
  );
}
