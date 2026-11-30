import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';
import { getAuth, onAuthStateChanged } from '@react-native-firebase/auth';
import { authService } from '../../services/authService';
import { useAuthStore } from '../../stores/authStore';
import { socketService } from '../../services/socketService';
import { colors } from '../../theme/colors';
import { BackButton } from '../../components/BackButton';

type VerifyOTPScreenRouteProp = RouteProp<RootStackParamList, 'VerifyOTP'>;

export const VerifyOTPScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<VerifyOTPScreenRouteProp>();
  const insets = useSafeAreaInsets();
  const { setAuth } = useAuthStore();

  const phoneNumber = route.params?.phoneNumber || '';
  const isFirebase = route.params?.provider === 'firebase';
  const verifyingRef = useRef(false);

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(30);

  const inputRefs = useRef<Array<TextInput | null>>([]);

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  const handleDigitChange = (value: string, index: number) => {
    const cleanVal = value.replace(/\D/g, '');

    // Handle full paste if user pastes all 6 digits
    if (cleanVal.length > 1) {
      const pasted = cleanVal.slice(0, 6).split('');
      const newOtp = [...otp];
      pasted.forEach((ch, idx) => {
        newOtp[idx] = ch;
      });
      setOtp(newOtp);
      if (pasted.length === 6) {
        verifyOtp(newOtp.join(''));
      } else {
        inputRefs.current[Math.min(pasted.length, 5)]?.focus();
      }
      return;
    }

    const newOtp = [...otp];
    newOtp[index] = cleanVal;
    setOtp(newOtp);
    if (error) setError('');

    if (cleanVal && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    const fullEntered = newOtp.join('');
    if (fullEntered.length === 6 && !newOtp.includes('')) {
      verifyOtp(fullEntered);
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const runVerification = async (verify: () => Promise<any>) => {
    if (verifyingRef.current) return;
    verifyingRef.current = true;
    setLoading(true);
    setError('');

    try {
      const response = await verify();
      if (response.success && response.token) {
        setAuth(response.token, response.refreshToken || '', response.user);
        socketService.connect();

        if (response.isProfileComplete) {
          navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
        } else {
          navigation.reset({ index: 0, routes: [{ name: 'ProfileDetails' }] });
        }
      } else {
        setError(response.message || 'Invalid OTP code. Please check and try again.');
      }
    } catch (err: any) {
      setError(
        err?.code === 'auth/invalid-verification-code'
          ? 'Invalid OTP code. Please check and try again.'
          : err?.code === 'auth/session-expired'
          ? 'Code expired. Please resend the code.'
          : err?.data?.message || err?.message || 'Verification failed. Please check the OTP.'
      );
    } finally {
      verifyingRef.current = false;
      setLoading(false);
    }
  };

  const verifyOtp = (codeToVerify: string) => {
    if (codeToVerify.length < 6) {
      setError('Please enter the complete 6-digit code.');
      return;
    }
    runVerification(() =>
      isFirebase
        ? authService.confirmFirebaseOtp(codeToVerify)
        : authService.verifyOtp(phoneNumber, codeToVerify)
    );
  };

  // Android can verify the number automatically (instant verification / SMS auto-retrieval).
  useEffect(() => {
    if (!isFirebase) return;
    return onAuthStateChanged(getAuth(), (user) => {
      // Ignore a leftover Firebase session for some other number.
      if (user && user.phoneNumber === phoneNumber) {
        runVerification(() => authService.firebaseVerify(user));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFirebase, phoneNumber]);

  const handleResend = async () => {
    if (resendTimer > 0) return;
    setResendTimer(30);
    setError('');
    try {
      if (isFirebase) {
        await authService.sendFirebaseOtp(phoneNumber);
      } else {
        await authService.sendOtp(phoneNumber);
      }
    } catch (err: any) {
      if (isFirebase) setError(err?.message || 'Could not resend code. Please try again.');
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardContainer}
        >
          {/* Top Bar with Back Button */}
          <View style={styles.topBar}>
            <BackButton fallbackRoute="PhoneInput" />
          </View>

          {/* Center Content */}
          <View style={styles.content}>
            <Text style={styles.title}>Verify Code</Text>
            <Text style={styles.subtitle}>
              Enter the 6-digit verification code sent to{'\n'}
              <Text style={styles.boldPhone}>{phoneNumber}</Text>
            </Text>

            {/* OTP 6-Box Inputs */}
            <View style={styles.otpRow}>
              {otp.map((digit, idx) => (
                <TextInput
                  key={idx}
                  ref={(ref) => {
                    inputRefs.current[idx] = ref;
                  }}
                  style={[
                    styles.otpBox,
                    digit ? styles.otpBoxFilled : null,
                    error ? styles.otpBoxError : null,
                  ]}
                  keyboardType="number-pad"
                  maxLength={1}
                  value={digit}
                  onChangeText={(val) => handleDigitChange(val, idx)}
                  onKeyPress={(e) => handleKeyPress(e, idx)}
                  selectTextOnFocus
                  autoFocus={idx === 0}
                />
              ))}
            </View>

            {/* Error Message */}
            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            {/* Resend Timer / Action */}
            <View style={styles.resendContainer}>
              {resendTimer > 0 ? (
                <Text style={styles.resendTimerText}>
                  Resend code in <Text style={styles.resendSeconds}>{resendTimer}s</Text>
                </Text>
              ) : (
                <TouchableOpacity onPress={handleResend}>
                  <Text style={styles.resendActiveText}>Resend code</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Bottom Button above system nav */}
          <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
            <TouchableOpacity
              style={[
                styles.verifyBtn,
                otp.join('').length === 6 ? styles.verifyBtnActive : styles.verifyBtnDisabled,
              ]}
              disabled={loading || otp.join('').length !== 6}
              onPress={() => verifyOtp(otp.join(''))}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.verifyBtnText}>Verify</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  keyboardContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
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
  content: {
    paddingHorizontal: 24,
    marginTop: 40,
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 8,
    lineHeight: 20,
  },
  boldPhone: {
    fontWeight: '700',
    color: '#0F172A',
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 36,
    gap: 8,
  },
  otpBox: {
    flex: 1,
    height: 60,
    backgroundColor: '#F8FAFC',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '700',
    color: '#0F172A',
  },
  otpBoxFilled: {
    borderColor: colors.primary,
    backgroundColor: '#FAF5FF',
  },
  otpBoxError: {
    borderColor: '#EF4444',
  },
  errorText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 14,
    textAlign: 'center',
  },
  resendContainer: {
    marginTop: 24,
    alignItems: 'center',
  },
  resendTimerText: {
    fontSize: 14,
    color: '#94A3B8',
  },
  resendSeconds: {
    fontWeight: '700',
    color: colors.primary,
  },
  resendActiveText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  bottomContainer: {
    paddingHorizontal: 24,
  },
  verifyBtn: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyBtnActive: {
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  verifyBtnDisabled: {
    backgroundColor: '#E2E8F0',
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
