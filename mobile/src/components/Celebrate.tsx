import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Dimensions, Easing, View } from 'react-native';
import { StarShape } from './Tiloo';

// Étoiles qui tombent : réservées aux vraies réussites.
export default function Celebrate({ count = 14 }: { count?: number }) {
  const { width, height } = Dimensions.get('window');
  const anims = useRef(Array.from({ length: count }, () => new Animated.Value(0))).current;
  const xs = useRef(Array.from({ length: count }, () => Math.random() * (width - 30))).current;
  const sizes = useRef(Array.from({ length: count }, () => 18 + Math.random() * 18)).current;
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      Animated.stagger(
        70,
        anims.map((a) => Animated.timing(a, { toValue: 1, duration: 1400 + Math.random() * 600, easing: Easing.in(Easing.quad), useNativeDriver: true }))
      ).start();
    });
  }, [anims]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      {anims.map((a, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: xs[i], top: -40,
            opacity: a.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.8] }) }, { rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${i % 2 ? 200 : -200}deg`] }) }],
          }}>
          <StarShape size={sizes[i]} />
        </Animated.View>
      ))}
    </View>
  );
}
