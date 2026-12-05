import React, { useRef, useState } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
  CommonResolutions,
} from 'react-native-vision-camera';
import { RootStackParamList } from '../../navigation/types';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { useAuthStore } from '../../stores/authStore';
import { userService } from '../../services/userService';
import { BackButton } from '../../components/BackButton';
import { colors } from '../../theme/colors';

export const SelfieVerificationScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'SelfieVerification'>>();
  const fromProfile = route.params?.fromProfile;
  // From Edit Profile/Settings: return there; from onboarding: continue to Interests
  // (location permission is asked on Discovery after profile activation)
  const goNext = () => (fromProfile ? navigation.goBack() : navigation.navigate('Interests'));
  const insets = useSafeAreaInsets();
  const { setSelfieUri } = useOnboardingStore();
  const { updateUser } = useAuthStore();

  // Live in-app front camera (shown inside the oval)
  const device = useCameraDevice('front');
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const photoOutput = usePhotoOutput({ targetResolution: CommonResolutions.HD_4_3, quality: 0.85 });
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const capturing = useRef(false);

  const [selfieUri, setLocalSelfieUri] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [scanStep, setScanStep] = useState<string>('');
  const [resultStatus, setResultStatus] = useState<'idle' | 'verified' | 'pending' | 'rejected'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const openCamera = async () => {
    let granted = hasPermission;
    if (!granted && canRequestPermission) granted = await requestPermission();
    if (!granted) {
      AppAlert.alert('Camera Blocked', 'Camera access is needed to take your verification selfie. Enable it in Settings.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    if (!device) {
      AppAlert.alert('Camera Error', 'No front camera found on this device.');
      return;
    }
    setLocalSelfieUri(null);
    setResultStatus('idle');
    setErrorMessage('');
    setCameraReady(false);
    setCameraOpen(true);
  };

  const handleCapture = async () => {
    if (capturing.current || !cameraReady) return;
    capturing.current = true;
    try {
      const file = await photoOutput.capturePhotoToFile({}, {});
      const uri = file.filePath.startsWith('file://') ? file.filePath : `file://${file.filePath}`;
      setLocalSelfieUri(uri);
      setCameraOpen(false);
      await verifySelfie(uri); // capture == verify, no extra button
    } catch (err: any) {
      AppAlert.alert('Camera Error', err?.message || 'Could not capture the photo. Please try again.');
    } finally {
      capturing.current = false;
    }
  };

  const verifySelfie = async (uri: string) => {
    setIsVerifying(true);
    setErrorMessage('');
    setScanStep('Detecting your face...');
    const timer = setTimeout(() => setScanStep('Matching with your profile photos...'), 1200);

    try {
      const response = await userService.verifySelfieAWS(uri);
      if (response.user) updateUser(response.user);
      setSelfieUri(uri);

      if (response.verified || response.selfieStatus === 'approved') {
        setResultStatus('verified');
        updateUser({ isVerified: true, selfieStatus: 'approved' });
        setTimeout(goNext, 1200);
      } else if (response.noFaceDetected || response.selfieStatus === 'rejected') {
        setResultStatus('rejected');
        updateUser({ isVerified: false, selfieStatus: 'rejected' });
        setErrorMessage(response.message || 'No face detected. Please retake in good lighting.');
        if (response.genderMismatch) AppAlert.alert('Gender does not match', response.message);
      } else {
        // Pending manual admin review
        setResultStatus('pending');
        updateUser({ isVerified: false, selfieStatus: 'pending' });
        setTimeout(goNext, 1500);
      }
    } catch (err: any) {
      // Request never reached the server (network / timeout / rate limit): nothing was saved
      setResultStatus('idle');
      setErrorMessage(err?.message || 'Could not reach the server. Please check your connection and try again.');
    } finally {
      clearTimeout(timer);
      setIsVerifying(false);
    }
  };

  const networkFailed = Boolean(selfieUri && resultStatus === 'idle' && errorMessage && !isVerifying);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Bar with Back Button */}
      <View style={styles.topBar}>
        <BackButton fallbackRoute="AddPhotos" />
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Text style={styles.title}>Selfie Verification</Text>
        <Text style={styles.subtitle}>
          Verify your face to earn the trusted blue checkmark badge.
        </Text>

        {/* Camera / Selfie Box */}
        <View style={styles.cameraFrame}>
          {cameraOpen && device ? (
            <>
              <Camera
                style={StyleSheet.absoluteFill}
                device={device}
                outputs={[photoOutput]}
                isActive={cameraOpen}
                resizeMode="cover"
                onPreviewStarted={() => setCameraReady(true)}
                onError={(e) => {
                  setCameraOpen(false);
                  AppAlert.alert('Camera Error', e.message || 'Camera stopped unexpectedly.');
                }}
              />
              <View pointerEvents="none" style={styles.ovalOverlay} />
              {!cameraReady && <ActivityIndicator style={StyleSheet.absoluteFill} color={colors.primary} />}
            </>
          ) : selfieUri ? (
            <View style={styles.previewContainer}>
              <Image source={{ uri: selfieUri }} style={styles.selfieImage} />
              <View style={styles.ovalOverlay} />

              {resultStatus === 'verified' && (
                <View style={styles.successBadge}>
                  <Text style={styles.successBadgeText}>✓ Face Matched</Text>
                </View>
              )}
              {resultStatus === 'pending' && (
                <View style={styles.pendingBadge}>
                  <Text style={styles.pendingBadgeText}>⏳ Under Review</Text>
                </View>
              )}
            </View>
          ) : (
            <TouchableOpacity style={styles.placeholderContainer} onPress={openCamera} activeOpacity={0.8}>
              <View style={styles.cameraIconCircle}>
                <Text style={styles.cameraEmoji}>📸</Text>
              </View>
              <Text style={styles.placeholderTitle}>Take a live selfie</Text>
              <Text style={styles.placeholderSubtitle}>
                Look directly at front camera and hold still
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {cameraOpen && (
          <Text style={styles.hintText}>Keep your face inside the oval</Text>
        )}

        {/* Verification Status / Progress */}
        {isVerifying ? (
          <View style={styles.statusBox}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.statusText}>{scanStep}</Text>
          </View>
        ) : null}

        {/* Error / Rejection Notice */}
        {errorMessage ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>Verification Notice</Text>
            <Text style={styles.errorDesc}>{errorMessage}</Text>
          </View>
        ) : null}
      </View>

      {/* Bottom Actions above system nav */}
      <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        {resultStatus === 'verified' || resultStatus === 'pending' || isVerifying ? null : cameraOpen ? (
          <TouchableOpacity
            style={[styles.captureBtn, !cameraReady && { opacity: 0.6 }]}
            onPress={handleCapture}
            disabled={!cameraReady}
            activeOpacity={0.85}
          >
            <Text style={styles.captureBtnText}>Capture</Text>
          </TouchableOpacity>
        ) : networkFailed ? (
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.retakeSmallBtn} onPress={openCamera}>
              <Text style={styles.retakeSmallBtnText}>Retake</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.verifyBtn} onPress={() => selfieUri && verifySelfie(selfieUri)}>
              <Text style={styles.verifyBtnText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.captureBtn} onPress={openCamera} activeOpacity={0.85}>
            <Text style={styles.captureBtnText}>{selfieUri ? 'Retake Selfie' : 'Open Camera'}</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.skipBtn} onPress={goNext}>
          <Text style={styles.skipBtnText}>I'll do this later</Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: {
    fontSize: 22,
    color: '#334155',
    fontWeight: '600',
  },
  stepIndicator: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#F3EBFF',
  },
  stepText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  content: {
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 6,
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 16,
  },
  cameraFrame: {
    width: 260,
    height: 340,
    borderRadius: 130,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
    borderWidth: 3,
    borderColor: '#D4C4FC',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderContainer: {
    alignItems: 'center',
    padding: 20,
  },
  cameraIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F3EBFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  cameraEmoji: {
    fontSize: 32,
  },
  placeholderTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  placeholderSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 16,
  },
  previewContainer: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  selfieImage: {
    width: '100%',
    height: '100%',
  },
  ovalOverlay: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    bottom: 20,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.7)',
    borderRadius: 110,
    borderStyle: 'dashed',
  },
  successBadge: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: '#10B981',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  successBadgeText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  pendingBadge: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: '#F59E0B',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  pendingBadgeText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  hintText: {
    marginTop: 14,
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#F3EBFF',
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  errorBox: {
    marginTop: 16,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    width: '100%',
  },
  errorTitle: {
    color: '#EF4444',
    fontWeight: '700',
    fontSize: 13,
    marginBottom: 4,
  },
  errorDesc: {
    color: '#7F1D1D',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 10,
  },
  retakeBtn: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 14,
  },
  retakeBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  bottomContainer: {
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  retakeSmallBtn: {
    flex: 1,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  retakeSmallBtnText: {
    color: '#475569',
    fontWeight: '700',
    fontSize: 16,
  },
  verifyBtn: {
    flex: 2,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  captureBtn: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  captureBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  skipBtn: {
    marginTop: 14,
    paddingVertical: 6,
  },
  skipBtnText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '600',
  },
});

