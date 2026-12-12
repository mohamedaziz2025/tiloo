import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { KidHeader, Loading, SpeakText } from '@/components/kid/ui';
import { useAuth } from '@/lib/auth';
import { tap } from '@/lib/feedback';
import { useLayout } from '@/lib/layout';
import { C, F, textOn } from '@/lib/theme';
import { useApi } from '@/lib/useApi';

const BADGES: Record<string, { icon: string; label: string; color: string }> = {
  'serie-3': { icon: 'flame', label: '3 jours de suite', color: C.mandarine },
  'serie-7': { icon: 'flame', label: '7 jours de suite', color: C.mandarine },
  'etoiles-100': { icon: 'star', label: '100 étoiles', color: C.citron },
  'etoiles-500': { icon: 'award', label: '500 étoiles', color: C.citron },
  'trophees-100': { icon: 'trophy', label: '100 trophées', color: C.nuit },
  'trophees-500': { icon: 'crown', label: '500 trophées', color: C.nuit },
};

// 43 · Mon profil : avatar, pseudo, couleur, badges, étoiles et trophées.
export default function Profile() {
  const { kid } = useAuth();
  const { gutter, col } = useLayout();
  const { data: me } = useApi<any>(kid, '/child/me');
  const links = [
    { label: 'Mon avatar', icon: 'smile', color: C.lavande, to: '/kid-setup/avatar?edit=1' },
    { label: 'Pseudo et couleur', icon: 'pencil', color: C.citron, to: '/kid-setup/pseudo?edit=1' },
    { label: 'Mes amis', icon: 'users', color: C.lagon, to: '/child/friends' },
    { label: 'Mes vidéos', icon: 'film', color: C.mandarine, to: '/child/my-videos' },
    { label: 'Mes favoris', icon: 'bookmark', color: C.menthe, to: '/child/favorites' },
    { label: 'Classement des défis', icon: 'trophy', color: C.nuit, to: '/child/leaderboard' },
  ];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.coton }}>
      <KidHeader
        title="Mon profil"
        right={
          <Pressable onPress={() => router.push('/child/exit')} accessibilityLabel="Changer de joueur" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 12, minHeight: 40 }}>
            <Icon name="lock" size={16} stroke={2.4} />
            <Text style={{ fontFamily: F.kidBold, fontSize: 13, color: C.nuit }}>Changer de joueur</Text>
          </Pressable>
        }
      />
      {!me ? <Loading /> : (
        <ScrollView contentContainerStyle={{ padding: gutter, paddingTop: 4, gap: 16, paddingBottom: 40 }}>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Avatar avatar={me.avatar} equippedOutfit={me.equipped?.outfit} size={130} ring={me.color} />
            <SpeakText style={{ fontFamily: F.logo, fontSize: 28, color: C.nuit }}>{me.pseudo || me.firstName}</SpeakText>
            <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.encre }}>{me.firstName} · {me.age} ans · {me.grade}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[
              { icon: 'star', value: me.stars, label: 'étoiles', bg: C.citron, fg: C.nuit },
              { icon: 'trophy', value: me.trophies, label: 'trophées', bg: C.nuit, fg: '#fff' },
              { icon: 'flame', value: me.streak?.count || 0, label: 'jours de suite', bg: '#fff', fg: C.nuit },
            ].map((s) => (
              <View key={s.label} style={{ flex: 1, backgroundColor: s.bg, borderRadius: 20, padding: 12, alignItems: 'center', gap: 2 }}>
                <Icon name={s.icon} size={22} color={s.bg === C.nuit ? C.citron : C.nuit} stroke={2.2} />
                <Text style={{ fontFamily: F.logo, fontSize: 24, color: s.fg }}>{s.value}</Text>
                <Text style={{ fontFamily: F.kidBold, fontSize: 12, color: s.fg, textAlign: 'center' }}>{s.label}</Text>
              </View>
            ))}
          </View>
          <Text style={{ fontFamily: F.title, fontSize: 20, color: C.nuit }}>Mes badges</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(me.badges || []).map((b: string) => {
              const d = BADGES[b] || { icon: 'award', label: b, color: C.citron };
              return (
                <View key={b} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: d.color, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 }}>
                  <Icon name={d.icon} size={16} color={textOn(d.color)} stroke={2.2} />
                  <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: textOn(d.color) }}>{d.label}</Text>
                </View>
              );
            })}
            {!me.badges?.length ? <Text style={{ fontFamily: F.kidBold, fontSize: 14, color: C.encre }}>Tes premiers badges arrivent vite !</Text> : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {links.map((l) => (
              <Pressable key={l.label} onPress={() => { tap(); router.push(l.to as any); }} style={({ pressed }) => ({ width: col(2), minHeight: 84, borderRadius: 22, backgroundColor: l.color, alignItems: 'center', justifyContent: 'center', gap: 6, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                <Icon name={l.icon} size={26} color={textOn(l.color)} stroke={2.2} />
                <Text style={{ fontFamily: F.title, fontSize: 15, color: textOn(l.color), textAlign: 'center' }}>{l.label}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
