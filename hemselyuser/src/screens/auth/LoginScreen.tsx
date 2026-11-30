import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Path } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';

const centerImage = require('../../assets/login_center_couple.png');
const avatarTopRed = require('../../assets/login_avatar_top.png');
const avatarRightBeard = require('../../assets/login_avatar_right.png');
const avatarBottomRightSmall = require('../../assets/login_avatar_bottom_right.png');
const avatarBottomDark = require('../../assets/login_avatar_bottom.png');
const avatarLeftDenim = require('../../assets/login_avatar_left.png');

const { width } = Dimensions.get('window');
const ORBIT_SIZE = Math.min(width * 0.75, 290);

export const LoginScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { isLoggedIn, isProfileComplete, loadStoredAuth } = useAuthStore();

  useEffect(() => {
    loadStoredAuth();
  }, [loadStoredAuth]);

  useEffect(() => {
    if (isLoggedIn) {
      if (isProfileComplete) {
        navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
      } else {
        navigation.reset({ index: 0, routes: [{ name: 'ProfileDetails' }] });
      }
    }
  }, [isLoggedIn, isProfileComplete, navigation]);

  const handlePhoneLogin = () => {
    navigation.navigate('PhoneInput');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Find your</Text>
        <Text style={styles.headerTitle}>best match</Text>
      </View>

      {/* Orbit Graphic Container */}
      <View style={styles.orbitContainer}>
        {/* Outer Orbit Circle (Dashed) */}
        <View style={[styles.outerOrbit, { width: ORBIT_SIZE, height: ORBIT_SIZE, borderRadius: ORBIT_SIZE / 2 }]} />

        {/* Inner Orbit Circle (Solid Glow) */}
        <View style={[styles.innerOrbit, { width: ORBIT_SIZE * 0.72, height: ORBIT_SIZE * 0.72, borderRadius: (ORBIT_SIZE * 0.72) / 2 }]} />

        {/* Center Main Avatar */}
        <View style={[styles.centerAvatar, { width: ORBIT_SIZE * 0.44, height: ORBIT_SIZE * 0.44, borderRadius: (ORBIT_SIZE * 0.44) / 2 }]}>
          <Image source={centerImage} style={styles.avatarImg} />
        </View>

        {/* Outer Satellite 1: Top Right Location Icon Badge */}
        <View style={[styles.iconSatellite, styles.satelliteTopRight]}>
          <Svg width={17} height={17} viewBox="0 0 24 24" fill="#FFFFFF">
            <Path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
          </Svg>
        </View>

        {/* Outer Satellite 2: Right Man Beard Avatar */}
        <View style={[styles.satellite, styles.satelliteRight]}>
          <Image source={avatarRightBeard} style={styles.avatarImg} />
        </View>

        {/* Outer Satellite 3: Bottom Right Small Woman */}
        <View style={[styles.satelliteSmall, styles.satelliteBottomRight]}>
          <Image source={avatarBottomRightSmall} style={styles.avatarImg} />
        </View>

        {/* Outer Satellite 4: Bottom Left Chat Icon Badge */}
        <View style={[styles.iconSatellite, styles.satelliteBottomLeft]}>
          <Svg width={17} height={17} viewBox="0 0 24 24" fill="#FFFFFF">
            <Path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z" />
          </Svg>
        </View>

        {/* Outer Satellite 5: Left Man Denim */}
        <View style={[styles.satellite, styles.satelliteLeft]}>
          <Image source={avatarLeftDenim} style={styles.avatarImg} />
        </View>

        {/* Inner Satellite 6: Top Woman Red */}
        <View style={[styles.satellite, styles.satelliteTop]}>
          <Image source={avatarTopRed} style={styles.avatarImg} />
        </View>

        {/* Inner Satellite 7: Bottom Woman Dark */}
        <View style={[styles.satellite, styles.satelliteBottom]}>
          <Image source={avatarBottomDark} style={styles.avatarImg} />
        </View>
      </View>

      {/* Bottom CTA Button above system nav */}
      <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <TouchableOpacity
          style={styles.primaryButton}
          activeOpacity={0.85}
          onPress={handlePhoneLogin}
        >
          <Text style={styles.primaryButtonText}>Login using phone number</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-between',
  },
  header: {
    marginTop: 24,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#000000',
    textAlign: 'center',
    lineHeight: 36,
    letterSpacing: -0.5,
  },
  orbitContainer: {
    width: ORBIT_SIZE,
    height: ORBIT_SIZE,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 'auto',
  },
  outerOrbit: {
    position: 'absolute',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#AAA0CF',
  },
  innerOrbit: {
    position: 'absolute',
    backgroundColor: '#F4F0FD',
    borderWidth: 1,
    borderColor: '#EDE9FE',
  },
  centerAvatar: {
    position: 'absolute',
    overflow: 'hidden',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    backgroundColor: '#F3EAFF',
    zIndex: 10,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  satellite: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
    backgroundColor: '#F0EBFB',
    zIndex: 15,
  },
  satelliteSmall: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
    backgroundColor: '#F0EBFB',
    zIndex: 15,
  },
  iconSatellite: {
    position: 'absolute',
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#733FE0',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 20,
  },
  satelliteTopRight: {
    top: 10,
    right: 18,
  },
  satelliteRight: {
    top: '64%',
    right: -10,
  },
  satelliteBottomRight: {
    bottom: -6,
    right: 32,
  },
  satelliteBottomLeft: {
    bottom: 12,
    left: 14,
  },
  satelliteLeft: {
    top: '46%',
    left: -12,
  },
  satelliteTop: {
    top: 24,
    alignSelf: 'center',
  },
  satelliteBottom: {
    bottom: 22,
    alignSelf: 'center',
  },
  bottomContainer: {
    paddingHorizontal: 24,
    width: '100%',
  },
  primaryButton: {
    width: '100%',
    height: 54,
    borderRadius: 27,
    backgroundColor: '#733FE0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#733FE0',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
