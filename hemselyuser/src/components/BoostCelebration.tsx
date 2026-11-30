import React, { useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, Modal, StyleSheet, Text, View } from 'react-native';

const { width: W, height: H } = Dimensions.get('window');
const COLORS = ['#FF6B4A', '#FBBF24', '#733FE0', '#22C55E', '#EC4899', '#38BDF8'];
const PARTICLES = 14;
// Cracker burst points (x, y as fraction of screen)
const BURSTS = [
  { x: 0.5, y: 0.22, delay: 900 },
  { x: 0.22, y: 0.35, delay: 1150 },
  { x: 0.78, y: 0.32, delay: 1350 },
];

const Burst: React.FC<{ x: number; y: number; delay: number }> = ({ x, y, delay }) => {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(p, {
      toValue: 1,
      duration: 900,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [p, delay]);

  return (
    <View style={{ position: 'absolute', left: x * W, top: y * H }}>
      {Array.from({ length: PARTICLES }).map((_, i) => {
        const a = (i / PARTICLES) * Math.PI * 2;
        const r = 70 + (i % 3) * 18;
        return (
          <Animated.View
            key={i}
            style={[
              styles.spark,
              {
                backgroundColor: COLORS[i % COLORS.length],
                opacity: p.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
                transform: [
                  { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * r] }) },
                  // slight gravity pull at the end
                  { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * r + 25] }) },
                  { scale: p.interpolate({ inputRange: [0, 1], outputRange: [1.4, 0.4] }) },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
};

/** Full-screen rocket launch + fireworks, auto-closes after ~2.6s. */
export const BoostCelebration: React.FC<{ visible: boolean; onDone: () => void }> = ({ visible, onDone }) => {
  const rocket = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    rocket.setValue(0);
    fade.setValue(0);
    Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.timing(rocket, {
        toValue: 1,
        duration: 1300,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.delay(900),
      Animated.timing(fade, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start(() => onDone());
  }, [visible, rocket, fade, onDone]);

  if (!visible) return null;

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent>
      <Animated.View style={[styles.backdrop, { opacity: fade }]}>
        {BURSTS.map((b, i) => (
          <Burst key={i} {...b} />
        ))}
        <Animated.View
          style={[
            styles.rocketWrap,
            {
              transform: [
                { translateY: rocket.interpolate({ inputRange: [0, 1], outputRange: [0, -H - 160] }) },
                { scale: rocket.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1.15, 0.8] }) },
              ],
            },
          ]}
        >
          <Text style={styles.rocket}>🚀</Text>
          <Text style={styles.flame}>🔥</Text>
        </Animated.View>
        <View style={styles.textWrap}>
          <Text style={styles.title}>Profile Boosted!</Text>
          <Text style={styles.sub}>You're at the top of discovery for 40 minutes</Text>
        </View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20, 8, 48, 0.82)' },
  rocketWrap: { position: 'absolute', bottom: -40, alignSelf: 'center', alignItems: 'center' },
  // 🚀 emoji points up-right; rotate so it flies straight up
  rocket: { fontSize: 72, transform: [{ rotate: '-45deg' }] },
  flame: { fontSize: 34, marginTop: -14, transform: [{ rotate: '180deg' }] },
  spark: { position: 'absolute', width: 8, height: 8, borderRadius: 4 },
  textWrap: { position: 'absolute', top: H * 0.55, width: '100%', alignItems: 'center', paddingHorizontal: 24 },
  title: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  sub: { color: '#E9D5FF', fontSize: 14, fontWeight: '600', marginTop: 6, textAlign: 'center' },
});
