import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Rect, Line } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { userService } from '../../services/userService';
import { BackButton } from '../../components/BackButton';
import DateTimePicker from '@react-native-community/datetimepicker';

// DOB limits: 18–100 years old
const yearsAgo = (n: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - n);
  return d;
};
const toYmd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const ProfileDetailsScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { name: storedName, dob: storedDob, setProfileDetails } = useOnboardingStore();

  const [name, setName] = useState(storedName || '');
  const [dob, setDob] = useState(storedDob || '');
  const [error, setError] = useState('');
  const [showDobModal, setShowDobModal] = useState(false);

  const formatDisplayDob = (dateStr: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
      ];
      const y = parts[0];
      const m = parseInt(parts[1], 10) - 1;
      const d = parts[2];
      if (m >= 0 && m < 12) {
        return `${d} ${months[m]} ${y}`;
      }
    }
    return dateStr;
  };

  const handleContinue = () => {
    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }

    if (!dob) {
      setError('Please select your date of birth.');
      return;
    }

    setError('');
    setProfileDetails(name.trim(), dob);
    userService.saveOnboardingStep({ name: name.trim(), dob });
    navigation.navigate('GenderSelection');
  };

  const isFormValid = name.trim().length > 0 && dob.length > 0;

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardContainer}
        >
          {/* Top Bar with Back Button */}
          <View style={styles.topBar}>
            <BackButton fallbackRoute="VerifyOTP" />
          </View>

          {/* Main Content Area */}
          <View style={styles.content}>
            {/* Title */}
            <Text style={styles.title}>Profile Details</Text>

            {/* Subtitle */}
            <Text style={styles.subtitle}>Fill up the following details</Text>

            {/* Form Fields */}
            <View style={styles.formContainer}>
              {/* Name Field */}
              <View style={styles.fieldWrapper}>
                <Text style={styles.label}>Full name <Text style={styles.required}>*</Text></Text>
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Name"
                    placeholderTextColor="#9CA3AF"
                    value={name}
                    onChangeText={(text) => {
                      setName(text);
                      if (error) setError('');
                    }}
                    autoCapitalize="words"
                  />
                </View>
              </View>

              {/* Date of Birth Field */}
              <View style={styles.fieldWrapper}>
                <Text style={styles.label}>DOB <Text style={styles.required}>*</Text></Text>
                <TouchableOpacity
                  style={styles.dobContainer}
                  activeOpacity={0.8}
                  onPress={() => setShowDobModal(true)}
                >
                  <Text style={[styles.dobText, !dob && styles.placeholderText]}>
                    {dob ? formatDisplayDob(dob) : 'Date of Birth'}
                  </Text>
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                    <Rect
                      x="3"
                      y="4"
                      width="18"
                      height="18"
                      rx="2"
                      stroke="#9CA3AF"
                      strokeWidth="2"
                    />
                    <Line x1="16" y1="2" x2="16" y2="6" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" />
                    <Line x1="8" y1="2" x2="8" y2="6" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" />
                    <Line x1="3" y1="10" x2="21" y2="10" stroke="#9CA3AF" strokeWidth="2" />
                  </Svg>
                </TouchableOpacity>
              </View>

              {/* Error Message */}
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
            </View>
          </View>

          {/* Continue Button above system nav */}
          <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
            <TouchableOpacity
              style={[styles.continueBtn, !isFormValid && styles.continueBtnDisabled]}
              disabled={!isFormValid}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.continueBtnText}>Continue</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>

        {/* Native calendar (Android: dialog, iOS: inline) */}
        {showDobModal && (
          <DateTimePicker
            mode="date"
            value={dob ? new Date(`${dob}T00:00:00`) : yearsAgo(18)}
            maximumDate={yearsAgo(18)}
            minimumDate={yearsAgo(100)}
            onChange={(event, date) => {
              setShowDobModal(Platform.OS === 'ios');
              if (event.type === 'set' && date) {
                setDob(toYmd(date));
                if (error) setError('');
              }
            }}
          />
        )}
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
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#000000',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    marginBottom: 32,
    fontWeight: '400',
  },
  formContainer: {
    width: '100%',
    gap: 16,
  },
  fieldWrapper: {
    width: '100%',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 6,
    marginLeft: 16,
  },
  required: { color: '#EF4444' },
  inputContainer: {
    width: '100%',
    height: 52,
    borderWidth: 1.5,
    borderColor: '#6E36E4',
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  textInput: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
    padding: 0,
  },
  dobContainer: {
    width: '100%',
    height: 52,
    borderWidth: 1.5,
    borderColor: '#6E36E4',
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dobText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
  },
  placeholderText: {
    color: '#9CA3AF',
    fontWeight: '500',
  },
  errorText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 8,
  },
  bottomContainer: {
    paddingHorizontal: 24,
  },
  continueBtn: {
    width: '100%',
    height: 54,
    borderRadius: 27,
    backgroundColor: '#6E36E4',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6E36E4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  continueBtnDisabled: {
    opacity: 0.4,
    shadowOpacity: 0,
    elevation: 0,
  },
  continueBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
});
