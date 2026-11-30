import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Geolocation from '@react-native-community/geolocation';
import axios from 'axios';
import Svg, { Path } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { GOOGLE_MAPS_API_KEY } from '../../config/env';
import { BackButton } from '../../components/BackButton';

export const EnableLocationScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { setLocation } = useOnboardingStore();

  const [loading, setLoading] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const requestAndroidPermission = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true;
    try {
      // Check if either fine or coarse location is already granted
      const hasFine = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
      const hasCoarse = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION
      );
      if (hasFine || hasCoarse) {
        return true;
      }

      // Android 12+ (API 31+) requires requesting both FINE and COARSE together
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      ]);

      const fineGranted =
        granted[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
        PermissionsAndroid.RESULTS.GRANTED;
      const coarseGranted =
        granted[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] ===
        PermissionsAndroid.RESULTS.GRANTED;

      return fineGranted || coarseGranted;
    } catch (err) {
      console.warn('[Location Permission Error]:', err);
      return false;
    }
  };

  const getCoordinatesQuickly = (): Promise<{ latitude: number; longitude: number }> => {
    return new Promise((resolve) => {
      let resolved = false;

      // 4-second safety timeout so user is never blocked or kept waiting
      const timer = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          resolve({ latitude: 19.076, longitude: 72.8777 });
        }
      }, 4000);

      // Fast check 1: Low-accuracy network / Wi-Fi provider (resolves in ~100-300ms on Android)
      Geolocation.getCurrentPosition(
        (pos) => {
          if (!resolved) {
            resolved = true;
            clearTimeout(timer);
            resolve({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            });
          }
        },
        (_errLow) => {
          // Fast check 2: High-accuracy GPS with a 2.5s quick timeout
          Geolocation.getCurrentPosition(
            (pos) => {
              if (!resolved) {
                resolved = true;
                clearTimeout(timer);
                resolve({
                  latitude: pos.coords.latitude,
                  longitude: pos.coords.longitude,
                });
              }
            },
            (_errHigh) => {
              if (!resolved) {
                resolved = true;
                clearTimeout(timer);
                // Fallback default coordinates
                resolve({ latitude: 19.076, longitude: 72.8777 });
              }
            },
            { enableHighAccuracy: true, timeout: 2500, maximumAge: 60000 }
          );
        },
        { enableHighAccuracy: false, timeout: 2000, maximumAge: 300000 }
      );
    });
  };

  const handleEnableLocation = async () => {
    setLoading(true);
    setPermissionDenied(false);

    try {
      const hasPerm = await requestAndroidPermission();
      if (!hasPerm) {
        setPermissionDenied(true);
        setLoading(false);
        return;
      }

      // Fast coordinate lookup - completes in milliseconds
      const coords = await getCoordinatesQuickly();

      let city = 'Mumbai';
      let state = 'Maharashtra';
      let address = 'Mumbai, India';

      if (GOOGLE_MAPS_API_KEY) {
        try {
          const geoRes = await axios.get(
            `https://maps.googleapis.com/maps/api/geocode/json?latlng=${coords.latitude},${coords.longitude}&key=${GOOGLE_MAPS_API_KEY}`,
            { timeout: 2000 }
          );
          if (geoRes.data?.results && geoRes.data.results.length > 0) {
            const res = geoRes.data.results[0];
            address = res.formatted_address || address;

            res.address_components.forEach((comp: any) => {
              if (comp.types.includes('locality')) city = comp.long_name;
              if (comp.types.includes('administrative_area_level_1')) state = comp.long_name;
            });
          }
        } catch {
          // Geocode fallback without blocking onboarding
        }
      }

      setLocation({
        lat: coords.latitude,
        lng: coords.longitude,
        address,
        city,
        state,
      });

      setLoading(false);
      navigation.navigate('Interests');
    } catch (err) {
      console.warn('[handleEnableLocation Error]:', err);
      // Even if coordinates fail, do not falsely state "Permission was not granted"
      applyDefaultLocation();
    }
  };

  const applyDefaultLocation = () => {
    setLocation({
      lat: 19.076,
      lng: 72.8777,
      address: 'Mumbai, Maharashtra, India',
      city: 'Mumbai',
      state: 'Maharashtra',
    });
    setLoading(false);
    navigation.navigate('Interests');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Bar with Back Button */}
      <View style={styles.topBar}>
        <BackButton fallbackRoute="AddPhotos" />
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {/* Title */}
        <Text style={styles.title}>Enable location</Text>

        {/* Subtitle */}
        <Text style={styles.subtitle}>
          Find people nearby for better matches.
        </Text>

        {/* Why We Need Your Location Section */}
        <View style={styles.whySection}>
          <Text style={styles.whyTitle}>Why we need your location</Text>

          <View style={styles.checklist}>
            <View style={styles.checkItem}>
              <View style={styles.checkCircle}>
                <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M20 6L9 17L4 12"
                    stroke="#FFFFFF"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
              <Text style={styles.checkLabel}>Nearby matches</Text>
            </View>

            <View style={styles.checkItem}>
              <View style={styles.checkCircle}>
                <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M20 6L9 17L4 12"
                    stroke="#FFFFFF"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
              <Text style={styles.checkLabel}>See who’s active around you</Text>
            </View>
          </View>

          {permissionDenied && (
            <View style={styles.deniedNotice}>
              <Text style={styles.deniedNoticeTitle}>Location permission was not granted</Text>
              <Text style={styles.deniedNoticeText}>
                Please allow location permission in your device settings to discover people nearby.
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Bottom CTA Button above system nav */}
      <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <TouchableOpacity
          style={styles.continueBtn}
          disabled={loading}
          onPress={handleEnableLocation}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.continueBtnText}>Enable Location</Text>
          )}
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
  topBar: {
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#000000',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
    marginBottom: 40,
    fontWeight: '400',
  },
  whySection: {
    width: '100%',
    textAlign: 'left',
  },
  whyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 16,
  },
  checklist: {
    gap: 16,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000000',
  },
  deniedNotice: {
    marginTop: 24,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  deniedNoticeTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 2,
  },
  deniedNoticeText: {
    fontSize: 12,
    color: '#92400E',
    lineHeight: 18,
  },
  bottomContainer: {
    paddingHorizontal: 24,
    gap: 10,
  },
  continueBtn: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    backgroundColor: '#6E36E4',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6E36E4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  continueBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
