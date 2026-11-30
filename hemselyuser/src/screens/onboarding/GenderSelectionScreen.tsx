import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Path } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { BackButton } from '../../components/BackButton';

interface GenderButtonProps {
  label: 'Male' | 'Female';
  isSelected: boolean;
  onPress: () => void;
}

const GenderButton: React.FC<GenderButtonProps> = ({ label, isSelected, onPress }) => {
  const isMale = label === 'Male';

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[
        styles.genderBtn,
        isSelected ? styles.genderBtnSelected : styles.genderBtnUnselected,
      ]}
    >
      <View
        style={[
          styles.genderIconCircle,
          isSelected ? styles.genderIconCircleSelected : styles.genderIconCircleUnselected,
        ]}
      >
        {isMale ? (
          <Svg width={17} height={17} viewBox="0 0 24 24" fill={isSelected ? '#FFFFFF' : '#6E36E4'}>
            <Path d="M12 2a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM9.5 8a2 2 0 00-2 2v5a1 1 0 001 1h1v6a1 1 0 001 1h3a1 1 0 001-1v-6h1a1 1 0 001-1v-5a2 2 0 00-2-2h-5z" />
          </Svg>
        ) : (
          <Svg width={17} height={17} viewBox="0 0 24 24" fill={isSelected ? '#FFFFFF' : '#6E36E4'}>
            <Path d="M12 2a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM8.5 8a2 2 0 00-2 2v4a1 1 0 001 1h1v7a1 1 0 001 1h7a1 1 0 001-1v-7h1a1 1 0 001-1v-4a2 2 0 00-2-2h-7z" />
          </Svg>
        )}
      </View>

      <Text
        style={[
          styles.genderBtnLabel,
          isSelected ? styles.genderBtnLabelSelected : styles.genderBtnLabelUnselected,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};

export const GenderSelectionScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const {
    gender: storedGender,
    interestedIn: storedInterestedIn,
    setGenderDetails,
  } = useOnboardingStore();

  const [userGender, setUserGender] = useState<'Male' | 'Female' | ''>(
    storedGender
      ? (storedGender.toLowerCase() === 'female' ? 'Female' : storedGender.toLowerCase() === 'male' ? 'Male' : '')
      : ''
  );

  const [interestedIn, setInterestedIn] = useState<string[]>(
    storedInterestedIn && storedInterestedIn.length > 0
      ? storedInterestedIn.map((g) => (g.toLowerCase() === 'female' ? 'Female' : 'Male'))
      : []
  );

  const toggleInterest = (gender: 'Male' | 'Female') => {
    if (interestedIn.includes(gender)) {
      setInterestedIn(interestedIn.filter((g) => g !== gender));
    } else {
      setInterestedIn([...interestedIn, gender]);
    }
  };

  const handleContinue = () => {
    if (!userGender || interestedIn.length === 0) {
      return;
    }

    setGenderDetails(userGender.toLowerCase(), interestedIn.map((g) => g.toLowerCase()));
    navigation.navigate('AddPhotos');
  };

  const canContinue = Boolean(userGender && interestedIn.length > 0);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Bar with Back Button */}
      <View style={styles.topBar}>
        <BackButton fallbackRoute="ProfileDetails" />
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {/* Header Section */}
        <View style={styles.header}>
          <Text style={styles.title}>Tell us who you are</Text>
          <Text style={styles.subtitle}>This helps personalize your matches</Text>
        </View>

        {/* Section 1: Your Gender */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Your Gender</Text>
          <Text style={styles.sectionSub}>Select the options that best describe you</Text>
          <View style={styles.buttonRow}>
            <GenderButton
              label="Male"
              isSelected={userGender === 'Male'}
              onPress={() => setUserGender('Male')}
            />
            <GenderButton
              label="Female"
              isSelected={userGender === 'Female'}
              onPress={() => setUserGender('Female')}
            />
          </View>
        </View>

        {/* Section 2: Who are you interested in */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Who are you interested in?</Text>
          <Text style={styles.sectionSub}>Select one or more</Text>
          <View style={styles.buttonRow}>
            <GenderButton
              label="Male"
              isSelected={interestedIn.includes('Male')}
              onPress={() => toggleInterest('Male')}
            />
            <GenderButton
              label="Female"
              isSelected={interestedIn.includes('Female')}
              onPress={() => toggleInterest('Female')}
            />
          </View>
        </View>
      </View>

      {/* Continue Button above system nav */}
      <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <TouchableOpacity
          style={[styles.continueBtn, !canContinue && styles.continueBtnDisabled]}
          disabled={!canContinue}
          onPress={handleContinue}
          activeOpacity={0.85}
        >
          <Text style={styles.continueBtnText}>Continue</Text>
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
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#000000',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
    fontWeight: '400',
  },
  section: {
    marginBottom: 28,
    width: '100%',
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 2,
  },
  sectionSub: {
    fontSize: 11,
    color: '#9CA3AF',
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  genderBtn: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  genderBtnSelected: {
    backgroundColor: '#F3EAFF',
    borderWidth: 2,
    borderColor: '#6E36E4',
  },
  genderBtnUnselected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  genderIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  genderIconCircleSelected: {
    backgroundColor: '#6E36E4',
  },
  genderIconCircleUnselected: {
    backgroundColor: '#F2EDFD',
  },
  genderBtnLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 14,
    marginRight: 10,
  },
  genderBtnLabelSelected: {
    fontWeight: '700',
    color: '#6E36E4',
  },
  genderBtnLabelUnselected: {
    fontWeight: '600',
    color: '#4B5563',
  },
  bottomContainer: {
    paddingHorizontal: 24,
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
  continueBtnDisabled: {
    opacity: 0.4,
    shadowOpacity: 0,
    elevation: 0,
  },
  continueBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
