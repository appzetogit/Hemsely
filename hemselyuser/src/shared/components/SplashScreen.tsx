import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, Animated, StatusBar, NativeModules } from 'react-native';

interface SplashScreenProps {
  onFinish: () => void;
}

const PURPLE = '#7410EE';

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    NativeModules.NavigationBarModule?.setColor?.('#FFFFFF', true);

    // Heartbeat: lub-dub, pause — twice
    const t = (toValue: number, duration: number) =>
      Animated.timing(scale, { toValue, duration, useNativeDriver: true });
    const beat = Animated.sequence([
      t(1.15, 140), t(1, 120), t(1.1, 140), t(1, 220), Animated.delay(380),
    ]);
    const anim = Animated.sequence([Animated.delay(200), beat, beat]);
    anim.start(({ finished }) => finished && onFinishRef.current());
    return () => anim.stop();
  }, [scale]);

  return (
    <View style={styles.container}>
      {/* translucent so the logo is centered on the full screen, not below the status bar */}
      <StatusBar backgroundColor="transparent" barStyle="dark-content" translucent />
      <Animated.View style={[styles.logo, { transform: [{ scale }] }]}>
        <View style={styles.bar} />
        <View style={styles.cross} />
        <View style={styles.bar} />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 99999,
  },
  // ~15% smaller than before (160x156)
  logo: {
    width: 136,
    height: 132,
    borderRadius: 32,
    backgroundColor: PURPLE,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bar: { width: 20, height: 80, backgroundColor: '#FFFFFF' },
  cross: { width: 38, height: 15, backgroundColor: '#FFFFFF' },
});
