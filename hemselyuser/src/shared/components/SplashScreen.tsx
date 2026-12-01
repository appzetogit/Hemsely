import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, Animated, StatusBar, NativeModules } from 'react-native';

interface SplashScreenProps {
  onFinish: () => void;
}

const PURPLE = '#7410EE';

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    NativeModules.NavigationBarModule?.setColor?.('#FFFFFF', true);

    // Fade in → hold → fade out
    const anim = Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.delay(1300),
      Animated.timing(opacity, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]);
    anim.start(({ finished }) => finished && onFinishRef.current());
    return () => anim.stop();
  }, [opacity]);

  return (
    <View style={styles.container}>
      {/* translucent so the logo is centered on the full screen, not below the status bar */}
      <StatusBar backgroundColor="transparent" barStyle="dark-content" translucent />
      <Animated.View style={[styles.logo, { opacity }]}>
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
  logo: {
    width: 160,
    height: 156,
    borderRadius: 38,
    backgroundColor: PURPLE,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bar: { width: 24, height: 94, backgroundColor: '#FFFFFF' },
  cross: { width: 44, height: 18, backgroundColor: '#FFFFFF' },
});
