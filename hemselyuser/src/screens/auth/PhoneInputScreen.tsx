import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Path } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { authService } from '../../services/authService';
import { smsConsent } from '../../services/smsConsent';
import { BackButton } from '../../components/BackButton';

// India uses our own SMS (SMSIndia Hub); the rest go through Firebase Phone Auth.
// `digits` = national number length without the leading trunk 0 (UK/AU users often type 07… / 04…).
const COUNTRIES = [
  { id: 'IN', flag: '🇮🇳', name: 'India', dial: '+91', digits: 10 },
  { id: 'US', flag: '🇺🇸', name: 'United States', dial: '+1', digits: 10 },
];

const FIREBASE_ERRORS: Record<string, string> = {
  'auth/invalid-phone-number': 'Please enter a valid phone number.',
  'auth/too-many-requests': 'Too many attempts. Please try again later.',
  'auth/quota-exceeded': 'SMS limit reached. Please try again later.',
  'auth/network-request-failed': 'Network error. Please check your connection.',
};

export const PhoneInputScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();

  const [country, setCountry] = useState(COUNTRIES[0]);
  const [showCountryModal, setShowCountryModal] = useState(false);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showBannedModal, setShowBannedModal] = useState(false);

  const isIndia = country.id === 'IN';
  const nationalNumber = isIndia ? phone : phone.replace(/^0/, '');
  const isValid = nationalNumber.length === country.digits;

  const handleContinue = async () => {
    if (!isValid) {
      setError(`Please enter a valid ${country.digits}-digit mobile number.`);
      return;
    }

    setLoading(true);
    setError('');

    const fullPhone = `${country.dial}${nationalNumber}`;

    if (!isIndia) {
      try {
        await authService.sendFirebaseOtp(fullPhone);
        navigation.navigate('VerifyOTP', { phoneNumber: fullPhone, provider: 'firebase' });
      } catch (err: any) {
        setError(FIREBASE_ERRORS[err?.code] || err?.message || 'Failed to send OTP. Please try again.');
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      smsConsent.arm();
      const response = await authService.sendOtp(fullPhone);
      if (response.success) {
        navigation.navigate('VerifyOTP', { phoneNumber: fullPhone });
      } else {
        smsConsent.stop();
        const msg = (response?.message || '').toLowerCase();
        if (response?.isBanned || msg.includes('banned') || msg.includes('reported')) {
          setShowBannedModal(true);
        } else {
          setError(response?.message || 'Failed to send OTP. Please try again.');
        }
      }
    } catch (err: any) {
      smsConsent.stop();
      const msg = (err?.data?.message || err?.message || '').toLowerCase();
      if (err?.data?.isBanned || msg.includes('banned') || msg.includes('reported')) {
        setShowBannedModal(true);
      } else {
        setError(err?.data?.message || err?.message || 'Could not reach server. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardContainer}
        >
          {/* Top Bar with Circular Back Button */}
          <View style={styles.topBar}>
            <BackButton fallbackRoute="Login" />
          </View>

          {/* Centered Main Content Area */}
          <View style={styles.centerSection}>
            <Text style={styles.title}>Enter your number</Text>
            <Text style={styles.subtitle}>
              Please enter your valid phone number.{'\n'}We will send you a 6-digit code to verify
            </Text>

            {/* Pill-Shaped Phone Input Field */}
            <View
              style={[
                styles.inputWrapper,
                phone.length > 0 && styles.inputWrapperFilled,
              ]}
            >
              <TouchableOpacity
                style={styles.countryBtn}
                onPress={() => setShowCountryModal(true)}
                accessibilityLabel={`Country: ${country.name}`}
              >
                <Text style={styles.countryBtnText}>
                  {country.flag} {country.dial} ▾
                </Text>
              </TouchableOpacity>
              <TextInput
                style={styles.phoneInput}
                placeholder="Enter phone number"
                placeholderTextColor="#CBD5E1"
                keyboardType="phone-pad"
                maxLength={isIndia ? country.digits : country.digits + 1}
                value={phone}
                onChangeText={(text) => {
                  setPhone(text.replace(/\D/g, ''));
                  if (error) setError('');
                }}
                textAlign="center"
              />
            </View>

            {/* Error Message */}
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </View>

          {/* Bottom Continue Button */}
          <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 20) + 16 }]}>
            <TouchableOpacity
              style={[
                styles.continueBtn,
                isValid ? styles.continueBtnActive : styles.continueBtnDisabled,
              ]}
              disabled={loading || !isValid}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.continueBtnText}>Continue</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>

        {/* Country Picker Modal */}
        <Modal
          visible={showCountryModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowCountryModal(false)}
        >
          <TouchableWithoutFeedback onPress={() => setShowCountryModal(false)}>
            <View style={styles.modalOverlay}>
              <View style={styles.modalCard}>
                <Text style={styles.bannedTitle}>Select country</Text>
                {COUNTRIES.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.countryRow, c.id === country.id && styles.countryRowActive]}
                    onPress={() => {
                      setCountry(c);
                      setPhone('');
                      setError('');
                      setShowCountryModal(false);
                    }}
                  >
                    <Text style={styles.countryRowText}>
                      {c.flag}  {c.name}
                    </Text>
                    <Text style={styles.countryRowDial}>{c.dial}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        {/* Banned Modal */}
        <Modal visible={showBannedModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.bannedEmoji}>🚫</Text>
              <Text style={styles.bannedTitle}>Account Suspended</Text>
              <Text style={styles.bannedDesc}>
                This phone number has been suspended due to violations of our Community Guidelines.
              </Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setShowBannedModal(false)}
              >
                <Text style={styles.modalCloseBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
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
    borderWidth: 1,
    borderColor: '#E8ECF4',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  centerSection: {
    paddingHorizontal: 32,
    alignItems: 'center',
    marginTop: -40,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#000000',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 22,
    fontWeight: '400',
  },
  inputWrapper: {
    marginTop: 34,
    width: '100%',
    height: 58,
    borderRadius: 29,
    borderWidth: 1.5,
    borderColor: '#C5AFF4', // Soft lavender purple from screenshot
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  inputWrapperFilled: {
    borderColor: '#8E63E8',
  },
  countryBtn: {
    paddingRight: 12,
    marginRight: 4,
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
    height: '60%',
    justifyContent: 'center',
  },
  countryBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
  },
  countryRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  countryRowActive: {
    backgroundColor: '#F3EDFD',
  },
  countryRowText: {
    fontSize: 16,
    color: '#0F172A',
    fontWeight: '500',
  },
  countryRowDial: {
    fontSize: 15,
    color: '#64748B',
    fontWeight: '600',
  },
  phoneInput: {
    flex: 1,
    height: '100%',
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
    textAlign: 'center',
    letterSpacing: 0.8,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 12,
  },
  bottomContainer: {
    paddingHorizontal: 26,
  },
  continueBtn: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueBtnDisabled: {
    backgroundColor: '#C5AFF4', // Exact pastel purple from screenshot
  },
  continueBtnActive: {
    backgroundColor: '#752dec',
    shadowColor: '#752dec',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  continueBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  bannedEmoji: {
    fontSize: 48,
    marginBottom: 12,
  },
  bannedTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  bannedDesc: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  modalCloseBtn: {
    width: '100%',
    height: 48,
    backgroundColor: '#752dec',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
