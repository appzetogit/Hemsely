import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Animated,
  StatusBar,
  NativeModules,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface SplashScreenProps {
  onFinish: () => void;
}

const BRAND_NAME = 'Hemsely';

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const insets = useSafeAreaInsets();
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  // Typewriter text state
  const [typedText, setTypedText] = useState('');
  const [isTypingDone, setIsTypingDone] = useState(false);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;       // Fade in container
  const scaleAnim = useRef(new Animated.Value(0.9)).current;    // Scale up circle
  const pulseAnim = useRef(new Animated.Value(1)).current;      // Heartbeat pulse for radar rings
  const glowAnim = useRef(new Animated.Value(0.3)).current;      // Gentle glow breathing
  const cursorOpacity = useRef(new Animated.Value(1)).current;  // Blinking cursor
  const exitAnim = useRef(new Animated.Value(1)).current;        // Fade out on exit

  useEffect(() => {
    // Set Navigation bar to Brand Purple (#752dec)
    NativeModules.NavigationBarModule?.setColor?.('#752dec', false);

    // 1. Container entry fade & scale
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 700,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    // 2. Radar pulse & glow loop
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(pulseAnim, {
            toValue: 1.07,
            duration: 1100,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0.55,
            duration: 1100,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(pulseAnim, {
            toValue: 1.0,
            duration: 1100,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0.28,
            duration: 1100,
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    pulseLoop.start();

    // 3. Cursor blinking loop
    const cursorBlink = Animated.loop(
      Animated.sequence([
        Animated.timing(cursorOpacity, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }),
        Animated.timing(cursorOpacity, {
          toValue: 1,
          duration: 350,
          useNativeDriver: true,
        }),
      ])
    );
    cursorBlink.start();

    // 4. Typewriter effect: Type "Hemsely" character by character
    let charIndex = 0;
    let typeInterval: ReturnType<typeof setInterval> | null = null;

    const startTypingTimeout = setTimeout(() => {
      typeInterval = setInterval(() => {
        charIndex++;
        setTypedText(BRAND_NAME.slice(0, charIndex));

        if (charIndex >= BRAND_NAME.length) {
          if (typeInterval) {
            clearInterval(typeInterval);
          }
          setIsTypingDone(true);
          cursorBlink.stop();
        }
      }, 120);
    }, 280);

    // 5. Exit animation after 2.8 seconds
    const exitTimeout = setTimeout(() => {
      pulseLoop.stop();
      cursorBlink.stop();
      if (typeInterval) {
        clearInterval(typeInterval);
      }

      Animated.timing(exitAnim, {
        toValue: 0,
        duration: 450,
        useNativeDriver: true,
      }).start(() => {
        NativeModules.NavigationBarModule?.setColor?.('#FFFFFF', true);
        onFinishRef.current();
      });
    }, 2850);

    return () => {
      clearTimeout(startTypingTimeout);
      if (typeInterval) {
        clearInterval(typeInterval);
      }
      clearTimeout(exitTimeout);
      pulseLoop.stop();
      cursorBlink.stop();
    };
  }, [fadeAnim, scaleAnim, pulseAnim, glowAnim, cursorOpacity, exitAnim]);

  return (
    <Animated.View style={[styles.container, { opacity: exitAnim }]}>
      <StatusBar backgroundColor="#752dec" barStyle="light-content" translucent />

      {/* Decorative Atmosphere Glow Orbs */}
      <View style={styles.topOrb} pointerEvents="none" />
      <View style={styles.bottomOrb} pointerEvents="none" />

      {/* Center Main Content */}
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* Radar Pulse Circle with "Hemsely" inside */}
        <View style={styles.circleContainer}>
          {/* Outer Dashed Radar Ring */}
          <Animated.View
            style={[
              styles.outerRadarRing,
              {
                transform: [{ scale: pulseAnim }],
                opacity: glowAnim,
              },
            ]}
          />

          {/* Inner Solid Glow Ring */}
          <Animated.View
            style={[
              styles.innerRadarRing,
              {
                transform: [{ scale: pulseAnim }],
              },
            ]}
          />

          {/* Floating Romantic Sparks & Heart */}
          <Animated.Text style={[styles.sparkleTopLeft, { opacity: glowAnim }]}>
            ✨
          </Animated.Text>
          <Animated.Text style={[styles.heartTopRight, { opacity: glowAnim }]}>
            ❤️
          </Animated.Text>
          <Animated.Text style={[styles.sparkleBottomRight, { opacity: glowAnim }]}>
            ✨
          </Animated.Text>

          {/* "Hemsely" Text Centered Inside Circle with Typewriter Animation */}
          <View style={styles.centerTextContainer}>
            <View style={styles.textRow}>
              <Text style={styles.logoText}>{typedText}</Text>
              {!isTypingDone && (
                <Animated.Text style={[styles.cursor, { opacity: cursorOpacity }]}>
                  |
                </Animated.Text>
              )}
            </View>
          </View>
        </View>
      </Animated.View>

      {/* Footer Tagline */}
      <Animated.View
        style={[
          styles.footerContainer,
          {
            opacity: fadeAnim,
            paddingBottom: Math.max(insets.bottom, 24),
          },
        ]}
      >
        <Text style={styles.footerText}>Find Your Perfect Connection</Text>
      </Animated.View>

      {/* Navigation Bar Overlay */}
      <View style={styles.bottomOverlay} />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#752dec', // Brand Purple
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 99999,
  },
  topOrb: {
    position: 'absolute',
    top: -100,
    right: -100,
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: 'rgba(255, 64, 129, 0.22)', // Soft Rose Glow
  },
  bottomOrb: {
    position: 'absolute',
    bottom: -120,
    left: -120,
    width: 420,
    height: 420,
    borderRadius: 210,
    backgroundColor: 'rgba(101, 31, 255, 0.35)', // Deep Violet Glow
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -30,
  },
  circleContainer: {
    width: 280,
    height: 280,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  outerRadarRing: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderStyle: 'dashed',
  },
  innerRadarRing: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  sparkleTopLeft: {
    position: 'absolute',
    top: 26,
    left: 36,
    fontSize: 16,
  },
  heartTopRight: {
    position: 'absolute',
    top: 22,
    right: 36,
    fontSize: 15,
  },
  sparkleBottomRight: {
    position: 'absolute',
    bottom: 32,
    right: 32,
    fontSize: 14,
  },
  centerTextContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 44,
    fontWeight: '900',
    color: '#FFFFFF',
    fontStyle: 'italic',
    letterSpacing: -0.5,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 10,
  },
  cursor: {
    fontSize: 42,
    fontWeight: '300',
    color: '#FF4081',
    marginLeft: 2,
    marginTop: -4,
  },
  footerContainer: {
    position: 'absolute',
    bottom: 15,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.72)',
    letterSpacing: 1.2,
  },
  bottomOverlay: {
    position: 'absolute',
    bottom: -200,
    left: 0,
    right: 0,
    height: 400,
    backgroundColor: '#752dec',
  },
});
