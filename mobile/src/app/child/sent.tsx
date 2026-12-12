import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KidButton } from '@/components/kid/ui';
import Tiloo from '@/components/Tiloo';
import { success } from '@/lib/feedback';
import { C, F } from '@/lib/theme';

// 29 · Vidéo envoyée : un avion en papier s'envole avec Tiloo. Statut « En route ».
export default function Sent() {
  const fly = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    success();
    Animated.timing(fly, { toValue: 1, duration: 1800, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [fly]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.lagon, padding: 24, justifyContent: 'space-between' }}>
      <View />
      <View style={{ alignItems: 'center', gap: 18 }}>
        <Animated.Text style={{ fontSize: 80, transform: [{ translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [-120, 120] }) }, { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [60, -80] }) }, { rotate: '-15deg' }] }}>
          📨
        </Animated.Text>
        <Tiloo size={170} mood="proud" />
        <Text style={{ fontFamily: F.logo, fontSize: 32, color: C.nuit, textAlign: 'center' }}>Ta vidéo est en route !</Text>
        <Text style={{ fontFamily: F.kidBold, fontSize: 19, color: C.nuit, textAlign: 'center' }}>Tiloo la regarde, puis l’emmène chez tes amis. Je te dis quand elle est en ligne !</Text>
      </View>
      <View style={{ gap: 12 }}>
        <KidButton label="Voir mes vidéos" color="#fff" onPress={() => router.replace('/child/my-videos')} />
        <KidButton label="Retour à l’accueil" color={C.nuit} onPress={() => router.replace('/child')} />
      </View>
    </SafeAreaView>
  );
}
