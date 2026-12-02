import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, StatusBar, Dimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { RootStackParamList } from '../../navigation/types';

const background = require('../../assets/login/backgroundimage.png');

// All sizes are measured in px on the 738px-wide design mockup and scaled to screen width.
const s = (px: number) => (px * Dimensions.get('window').width) / 738;

// Photo placement from the mockup: 1024x1536 source drawn 1075 wide, anchored to the bottom.
const IMG_W = s(1075);
const IMG_H = IMG_W * 1.5;
const IMG_LEFT = s(-171);
const IMG_BOTTOM = s(-72);

const FEATURES = [
  { icon: 'shield-checkmark-outline', label: 'Verified\nProfiles' },
  { icon: 'lock-closed-outline', label: 'Privacy\nFirst' },
  { icon: 'people-outline', label: 'Safe &\nRespectful' },
];

export const WelcomeScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const goLogin = () => navigation.navigate('PhoneInput');

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <Image source={background} style={styles.photo} />
      {/* Mirrored copy fills any space above the photo on taller screens, seamlessly. */}
      <Image source={background} style={[styles.photo, styles.photoMirror]} />

      <Text style={[styles.brand, { top: insets.top - s(10) }]}>Hemsely</Text>

      <View style={[styles.bottom, { paddingBottom: s(35) + insets.bottom }]}>
        <Text style={styles.title}>Meet</Text>
        <Text style={styles.title}>
          <Text style={styles.titleAccent}>Real</Text> People
        </Text>
        <Text style={styles.subtitle}>A dating app for meaningful{'\n'}connections.</Text>

        <View style={styles.features}>
          {FEATURES.map((f, i) => (
            <React.Fragment key={f.icon}>
              {i > 0 && <View style={styles.divider} />}
              <View style={styles.feature}>
                <Ionicons name={f.icon} size={s(46)} color="#FFFFFF" />
                <Text style={styles.featureText}>{f.label}</Text>
              </View>
            </React.Fragment>
          ))}
        </View>

        <TouchableOpacity style={styles.primaryButton} activeOpacity={0.85} onPress={goLogin}>
          <Text style={styles.buttonText}>Create Account</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.outlineButton} activeOpacity={0.85} onPress={goLogin}>
          <Text style={styles.buttonText}>Log In</Text>
        </TouchableOpacity>

        <Text style={styles.legal}>
          By continuing, you agree to our{' '}
          <Text style={styles.link} onPress={() => navigation.navigate('TermsOfService')}>Terms</Text>
          {' & '}
          <Text style={styles.link} onPress={() => navigation.navigate('PrivacyPolicy')}>Privacy Policy</Text>
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#2E0B6B', justifyContent: 'flex-end', overflow: 'hidden' },
  photo: { position: 'absolute', left: IMG_LEFT, bottom: IMG_BOTTOM, width: IMG_W, height: IMG_H },
  photoMirror: { bottom: IMG_BOTTOM + IMG_H, transform: [{ scaleY: -1 }] },
  brand: {
    position: 'absolute',
    alignSelf: 'center',
    fontSize: s(73),
    lineHeight: s(84),
    fontWeight: '700',
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  bottom: { paddingHorizontal: s(65) },
  title: {
    fontSize: s(87),
    lineHeight: s(84),
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    includeFontPadding: false,
  },
  titleAccent: { color: '#7B2FFF' },
  subtitle: {
    fontSize: s(34),
    lineHeight: s(40),
    color: '#FFFFFF',
    marginTop: s(8),
    includeFontPadding: false,
  },
  features: { flexDirection: 'row', alignItems: 'center', marginTop: s(35), marginHorizontal: s(-6) },
  feature: { flex: 1, alignItems: 'center' },
  featureText: {
    color: '#FFFFFF',
    fontSize: s(21.5),
    lineHeight: s(27),
    textAlign: 'center',
    marginTop: s(8),
    includeFontPadding: false,
  },
  divider: { width: 1, height: s(57), backgroundColor: 'rgba(255,255,255,0.4)' },
  primaryButton: {
    height: s(86),
    borderRadius: s(43),
    backgroundColor: '#7B2FFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: s(69),
    marginHorizontal: s(3),
  },
  outlineButton: {
    height: s(80),
    borderRadius: s(40),
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: s(15),
    marginHorizontal: s(3),
  },
  buttonText: { fontSize: s(34), fontWeight: '700', color: '#FFFFFF', includeFontPadding: false },
  legal: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: s(19.3),
    lineHeight: s(24),
    textAlign: 'center',
    marginTop: s(31),
    includeFontPadding: false,
  },
  link: { textDecorationLine: 'underline', color: '#FFFFFF' },
});
