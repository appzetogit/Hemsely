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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';
import { getAuth, onAuthStateChanged } from '@react-native-firebase/auth';
import { authService } from '../../services/authService';
import { useAuthStore } from '../../stores/authStore';
import { socketService } from '../../services/socketService';
import { smsConsent } from '../../services/smsConsent';
import { colors } from '../../theme/colors';
import { BackButton } from '../../components/BackButton';

// Matches backend OTP_EXPIRY_MINUTES (2 min)
const OTP_VALID_SECONDS = 120;

type VerifyOTPScreenRouteProp = RouteProp<RootStackParamList, 'VerifyOTP'>;

export const VerifyOTPScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<VerifyOTPScreenRouteProp>();
  const { setAuth } = useAuthStore();

  const phoneNumber = route.params?.phoneNumber || '';
  const isFirebase = route.params?.provider === 'firebase';
  const verifyingRef = useRef(false);

  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(OTP_VALID_SECONDS);


  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  // Single hidden input behind the 6 boxes: paste and SMS autofill land in one go
  const handleOtpChange = (value: string) => {
    const code = value.replace(/D/g, '').slice(0, 6);
    setOtp(code);
    if (error) setError('');
    if (code.length === 6) verifyOtp(code);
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

  // Android: read the OTP SMS after the user taps "Allow" (SMS User Consent API).
  // Re-armed on every resend; the 6-digit code is pulled out of the SMS text.
  const [smsListenKey, setSmsListenKey] = useState(0);
  useEffect(() => {
    if (isFirebase) return;
    if (smsListenKey > 0) smsConsent.arm(); // first OTP: armed by PhoneInputScreen before sending
    let active = true;
    smsConsent
      .waitCode()
      .then((code) => active && code && handleOtpChange(code))
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFirebase, smsListenKey]);
  useEffect(() => () => smsConsent.stop(), []);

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
    setResendTimer(OTP_VALID_SECONDS);
    setError('');
    try {
      if (isFirebase) {
        await authService.sendFirebaseOtp(phoneNumber);
      } else {
        setSmsListenKey((k) => k + 1);
        await authService.sendOtp(phoneNumber);
      }
    } catch (err: any) {
      if (isFirebase) setError(err?.message || 'Could not resend code. Please try again.');
    }
  };

  const timerText = `${Math.floor(resendTimer / 60)}:${String(resendTimer % 60).padStart(2, '0')}`;

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardContainer}
        >
          <View style={styles.topBar}>
            <BackButton fallbackRoute="PhoneInput" />
          </View>

          <View style={styles.content}>
            <Text style={styles.title}>Verify</Text>
            <Text style={styles.subtitle}>
              Please enter the 6-digit code{'\n'}sent to your number
            </Text>

            {/* 6 circles; one hidden input on top takes typing, paste and SMS autofill */}
            <View style={styles.otpRow}>
              {Array.from({ length: 6 }, (_, idx) => (
                <View key={idx} style={[styles.otpCircle, error ? styles.otpCircleError : null]}>
                  <Text style={styles.otpDigit}>{otp[idx] || ''}</Text>
                </View>
              ))}
              <TextInput
                style={styles.otpHiddenInput}
                value={otp}
                onChangeText={handleOtpChange}
                keyboardType="number-pad"
                maxLength={6}
                textContentType="oneTimeCode"
                autoComplete="sms-otp"
                caretHidden
                autoFocus
              />
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              style={[styles.submitBtn, otp.length !== 6 && styles.submitBtnDisabled]}
              disabled={loading || otp.length !== 6}
              onPress={() => verifyOtp(otp)}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Submit</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={handleResend} disabled={resendTimer > 0}>
              <Text style={[styles.resendText, resendTimer > 0 && styles.resendTextDisabled]}>
                {resendTimer > 0 ? `Resend OTP in ${timerText}` : 'Resend OTP'}
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
};

const CIRCLE = 44;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  keyboardContainer: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 60,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#000000',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
    lineHeight: 20,
    textAlign: 'center',
  },
  otpRow: {
    flexDirection: 'row',
    marginTop: 28,
    gap: 8,
  },
  otpCircle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpCircleError: {
    borderColor: '#EF4444',
  },
  otpDigit: {
    fontSize: 20,
    fontWeight: '500',
    color: '#000000',
  },
  // Covers the whole row so a tap / long-press (paste) anywhere hits it
  otpHiddenInput: {
    ...StyleSheet.absoluteFill,
    opacity: 0,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 14,
    textAlign: 'center',
  },
  submitBtn: {
    marginTop: 32,
    width: 200,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  submitBtnDisabled: {
    opacity: 0.5,
    elevation: 0,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  resendText: {
    marginTop: 18,
    fontSize: 17,
    fontWeight: '700',
    color: '#000000',
  },
  resendTextDisabled: {
    color: '#9CA3AF',
  },
});
