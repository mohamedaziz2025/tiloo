import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '@/components/Icon';
import { Bubble, KidButton, kt } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { kidCan } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { useSession } from '@/lib/childSession';
import { tap } from '@/lib/feedback';
import { C, F } from '@/lib/theme';

const IDEAS = [
  { key: 'experience', title: 'Montre une expérience', emoji: '🧪', color: '#1FB5C9', fg: C.nuit },
  { key: 'dessin', title: 'Filme ton dessin', emoji: '🎨', color: '#8C7BF7', fg: C.nuit },
  { key: 'magie', title: 'Fais un tour de magie', emoji: '🎩', color: '#FF7A45', fg: C.nuit },
  { key: 'recette', title: 'Partage une recette', emoji: '🧁', color: '#2FCB8B', fg: C.nuit },
];

// 31 · Créer (bouton « + » des Reels) : idées de vidéos, ou « Filmer librement ».
export default function Create() {
  const { child } = useAuth();
  const session = useSession();
  // Fermée par le parent (pause) ou par la formule de la famille (pas encore ouverte).
  const paused = child?.settings?.creation === false;
  if (child && (paused || !kidCan(child, 'videoCreation'))) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: session.bg, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 16 }}>
        <Tiloo size={150} mood="thinking" />
        <Text style={[kt.h2, { textAlign: 'center' }]}>{paused ? 'La création de vidéos fait une pause pour le moment.' : 'La création de vidéos n’est pas encore ouverte pour toi. Demande à tes parents !'}</Text>
        <KidButton label="Aller jouer" icon="gamepad" color={C.menthe} onPress={() => router.replace('/child/games')} />
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: session.bg }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable accessibilityLabel="Retour" onPress={() => router.back()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="chevronLeft" size={26} stroke={2.6} />
          </Pressable>
          <Text style={[kt.h1, { flex: 1, marginLeft: 10 }]}>Créer</Text>
          <Pressable onPress={() => router.push('/child/my-videos')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 14, minHeight: 44 }}>
            <Icon name="film" size={22} stroke={2.4} />
            <Text style={{ fontFamily: F.title, fontSize: 17, color: C.nuit }}>Mes vidéos</Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
          <Tiloo size={84} mood="curious" />
           <Bubble text="Pas d’idée ? Choisis un thème, Tiloo t’aide !" style={{ flex: 1, marginBottom: 14 }} size={17} />
        </View>
        {IDEAS.map((idea) => (
          <Pressable
            key={idea.key}
            accessibilityRole="button"
            onPress={() => {
              tap();
              router.push({ pathname: '/child/camera', params: { idea: idea.title } });
            }}
            style={({ pressed }) => ({ backgroundColor: idea.color, borderRadius: 26, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <Text style={{ fontSize: 44 }}>{idea.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.logo, fontSize: 22, lineHeight: 25, color: idea.fg }}>{idea.title}</Text>
            </View>
            <Icon name="chevronRight" size={28} color={idea.fg} stroke={2.6} />
          </Pressable>
        ))}
        <KidButton label="Filmer librement" icon="camera" color="#fff" onPress={() => router.push('/child/camera')} />
      </ScrollView>
    </SafeAreaView>
  );
}
