import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Path } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { useAuthStore } from '../../stores/authStore';
import { userService } from '../../services/userService';
import { BackButton } from '../../components/BackButton';
import { getFullMediaUrl, DEFAULT_AVATAR } from '../../config/env';
import { AppAlert } from '@components/AppAlert';

const pencilIcon = require('../../assets/icons/pencil.png');

export const ReviewProfileScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const {
    name,
    dob,
    gender,
    interestedIn,
    photos,
    interests,
    relationshipGoal,
  } = useOnboardingStore();
  const { updateUser } = useAuthStore();

  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const calculateAge = (dobString: string) => {
    if (!dobString) return 23;
    const parts = dobString.split('-');
    if (parts.length < 3) return 23;
    const birthDate = new Date(
      parseInt(parts[0], 10),
      parseInt(parts[1], 10) - 1,
      parseInt(parts[2], 10)
    );
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age > 0 ? age : 23;
  };

  const firstPhoto = photos.find((p) => p !== null);
  const primaryPhoto = firstPhoto
    ? getFullMediaUrl(firstPhoto)
    : DEFAULT_AVATAR;

  const validPhotoCount = photos.filter(Boolean).length;
  const userAge = calculateAge(dob);
  const displayName = name || 'User';
  const displayGender = gender ? (gender.charAt(0).toUpperCase() + gender.slice(1)) : 'Not selected';
  const displayInterests = interests && interests.length > 0 ? interests.join(', ') : 'Not selected';
  const displayGoal = relationshipGoal || 'Not selected';

  const handleActivateProfile = async () => {
    if (!acceptedPrivacy || finalizing) return;
    setFinalizing(true);

    try {
      const response = await userService.updateProfile({
        name: name.trim(),
        dob,
        age: userAge,
        gender: (gender || 'male') as any,
        interestedIn: interestedIn as any,
        interests,
        relationshipGoal: displayGoal,
        isProfileComplete: true,
      });

      if (response?.user) {
        updateUser(response.user);
      } else {
        updateUser({ isProfileComplete: true });
      }

      navigation.reset({
        index: 0,
        routes: [{ name: 'MainTabs' }],
      });
    } catch {
      // Don't enter the app with an unsaved profile — server would have no name/gender/etc.
      AppAlert.alert('Could not save profile', 'Please check your internet connection and try again.');
    } finally {
      setFinalizing(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Bar with Back Button */}
      <View style={styles.topBar}>
        <BackButton fallbackRoute="RelationshipGoals" />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Review your profile</Text>
          <Text style={styles.subtitle}>Make a great first impression</Text>
        </View>

        {/* 1. Cover Photo Card */}
        <TouchableOpacity
          style={styles.coverCard}
          activeOpacity={0.9}
          onPress={() => navigation.navigate('AddPhotos')}
        >
          <Image source={{ uri: primaryPhoto }} style={styles.coverImage} />
          <View style={styles.coverEditBadge}>
            <Image source={pencilIcon} style={styles.pencilIcon} resizeMode="contain" />
          </View>
        </TouchableOpacity>

        {/* 2. Profile Details Card */}
        <View style={styles.detailsCard}>
          {/* Row 1: Name & Age */}
          <View style={styles.detailRow}>
            <View style={styles.detailInfo}>
              <Text style={styles.detailLabel}>Name & Age</Text>
              <Text style={styles.detailValue}>
                {displayName}, {userAge}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => navigation.navigate('ProfileDetails')}
            >
              <Image source={pencilIcon} style={styles.pencilIcon} resizeMode="contain" />
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          {/* Row 2: Gender */}
          <View style={styles.detailRow}>
            <View style={styles.detailInfo}>
              <Text style={styles.detailLabel}>Gender</Text>
              <Text style={styles.detailValue}>{displayGender}</Text>
            </View>
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => navigation.navigate('GenderSelection')}
            >
              <Image source={pencilIcon} style={styles.pencilIcon} resizeMode="contain" />
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          {/* Row 3: Interests */}
          <View style={styles.detailRow}>
            <View style={styles.detailInfo}>
              <Text style={styles.detailLabel}>Interests</Text>
              <Text style={styles.detailValue} numberOfLines={2}>
                {displayInterests}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => navigation.navigate('Interests')}
            >
              <Image source={pencilIcon} style={styles.pencilIcon} resizeMode="contain" />
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          {/* Row 4: Looking For */}
          <View style={styles.detailRow}>
            <View style={styles.detailInfo}>
              <Text style={styles.detailLabel}>Looking for</Text>
              <Text style={styles.detailValue}>{displayGoal}</Text>
            </View>
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => navigation.navigate('RelationshipGoals')}
            >
              <Image source={pencilIcon} style={styles.pencilIcon} resizeMode="contain" />
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          {/* Row 5: Photos Count */}
          <View style={styles.detailRow}>
            <View style={styles.detailInfo}>
              <Text style={styles.detailLabel}>Photos Uploaded</Text>
              <Text style={styles.detailValue}>
                {validPhotoCount} of 6 photos added
              </Text>
            </View>
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => navigation.navigate('AddPhotos')}
            >
              <Image source={pencilIcon} style={styles.pencilIcon} resizeMode="contain" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. Privacy Policy Agreement Checkbox */}
        <TouchableOpacity
          style={styles.checkboxRow}
          activeOpacity={0.8}
          onPress={() => setAcceptedPrivacy(!acceptedPrivacy)}
        >
          <View style={[styles.checkbox, acceptedPrivacy && styles.checkboxActive]}>
            {acceptedPrivacy && (
              <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M20 6L9 17L4 12"
                  stroke="#FFFFFF"
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            )}
          </View>
          <Text style={styles.checkboxLabel}>
            I agree to the{' '}
            <Text
              style={styles.linkText}
              onPress={() => navigation.navigate('PrivacyPolicy')}
            >
              Hemsely Privacy Policy
            </Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* 4. Bottom Activate Button above system nav */}
      <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <TouchableOpacity
          style={[
            styles.activateBtn,
            (!acceptedPrivacy || finalizing) && styles.activateBtnDisabled,
          ]}
          disabled={!acceptedPrivacy || finalizing}
          onPress={handleActivateProfile}
          activeOpacity={0.85}
        >
          {finalizing ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.activateBtnText}>Activate Profile</Text>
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#000000',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
    fontWeight: '400',
  },
  coverCard: {
    width: '100%',
    height: 165,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#F4ECFF',
    marginBottom: 16,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  coverImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  coverEditBadge: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  detailsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  detailInfo: {
    flex: 1,
    marginRight: 12,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1F2937',
  },
  divider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    width: '100%',
  },
  editBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F4EFFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pencilIcon: {
    width: 14,
    height: 14,
    tintColor: '#6E36E4',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: '#6E36E4',
    borderColor: '#6E36E4',
  },
  checkboxLabel: {
    fontSize: 13,
    color: '#4B5563',
    fontWeight: '500',
  },
  linkText: {
    color: '#6E36E4',
    fontWeight: '700',
  },
  bottomContainer: {
    paddingHorizontal: 20,
  },
  activateBtn: {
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
  activateBtnDisabled: {
    opacity: 0.4,
    shadowOpacity: 0,
    elevation: 0,
  },
  activateBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
