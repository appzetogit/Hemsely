import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Path, Rect, Circle, Line } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { userService } from '../../services/userService';
import { BackButton } from '../../components/BackButton';

interface InterestItem {
  name: string;
  renderIcon: (color: string) => React.ReactNode;
}

const INTEREST_LIST: InterestItem[] = [
  {
    name: 'Photography',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx="12" cy="13" r="4" stroke={c} strokeWidth={2} />
      </Svg>
    ),
  },
  {
    name: 'Cooking',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M3 13h18c0 4-4 8-9 8s-9-4-9-8z" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M6 10V6M11 10V4M18 10V6" stroke={c} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    ),
  },
  {
    name: 'Video Games',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Line x1="6" y1="12" x2="10" y2="12" stroke={c} strokeWidth={2} strokeLinecap="round" />
        <Line x1="8" y1="10" x2="8" y2="14" stroke={c} strokeWidth={2} strokeLinecap="round" />
        <Circle cx="15" cy="13" r="1" fill={c} />
        <Circle cx="18" cy="11" r="1" fill={c} />
        <Rect x="2" y="6" width="20" height="12" rx="2" stroke={c} strokeWidth={2} />
      </Svg>
    ),
  },
  {
    name: 'Music',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M9 18V5l12-2v13" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx="6" cy="18" r="3" stroke={c} strokeWidth={2} />
        <Circle cx="18" cy="16" r="3" stroke={c} strokeWidth={2} />
      </Svg>
    ),
  },
  {
    name: 'Travelling',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M8 3l4 8l5-5l5 15H2z" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    ),
  },
  {
    name: 'Shopping',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M16 10a4 4 0 01-8 0" stroke={c} strokeWidth={2} />
      </Svg>
    ),
  },
  {
    name: 'Speeches',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    ),
  },
  {
    name: 'Art & Crafts',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Circle cx="13.5" cy="6.5" r="1" fill={c} />
        <Circle cx="17.5" cy="10.5" r="1" fill={c} />
        <Circle cx="8.5" cy="7.5" r="1" fill={c} />
        <Circle cx="6.5" cy="12.5" r="1" fill={c} />
        <Path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.7 1.7-1.7h2c3 0 5.5-2.5 5.5-5.5C22 6 17.5 2 12 2z" stroke={c} strokeWidth={2} />
      </Svg>
    ),
  },
  {
    name: 'Swimming',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M2 22c3-4 7-4 10 0M12 22c3-4 7-4 10 0M2 17c3-4 7-4 10 0M12 17c3-4 7-4 10 0" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    ),
  },
  {
    name: 'Drinking',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M8 22h8M7 10h10M12 15v7M12 15a5 5 0 005-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 005 5z" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    ),
  },
  {
    name: 'Extreme Sports',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M12 12v6M20.2 6.8l-5.3 4.2M3.8 6.8l5.3 4.2M2 12h20M12 2a10 10 0 0110 10M12 2A10 10 0 002 12" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    ),
  },
  {
    name: 'Fitness',
    renderIcon: (c) => (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M14.4 14.4L9.6 9.6M18.6 10.1c.8-.8.8-2.2 0-3l-1-1c-.8-.8-2.2-.8-3 0L12 8.5M10.8 5.4L12 6.6M10.8 5.4L6 10.2M12 6.6l4.2 4.2M8.5 12l2.5-2.5M5.3 13.8c-.8.8-.8 2.2 0 3l1 1c.8.8 2.2.8 3 0L12 15.5" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    ),
  },
];

export const InterestsScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { interests: storedInterests, setInterests } = useOnboardingStore();
  // Opened from Edit Profile: edit those interests and return there instead of continuing onboarding
  const { fromProfile, selected: profileSelected } = useRoute<RouteProp<RootStackParamList, 'Interests'>>().params ?? {};

  const [selected, setSelected] = useState<string[]>(
    fromProfile
      ? profileSelected ?? []
      : storedInterests && storedInterests.length > 0
        ? storedInterests
        : []
  );

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const toggleInterest = (name: string) => {
    if (selectedSet.has(name)) {
      setSelected(selected.filter((item) => item !== name));
    } else {
      setSelected([...selected, name]);
    }
  };

  const handleContinue = () => {
    if (selected.length === 0) return;
    if (fromProfile) {
      navigation.navigate({ name: 'EditProfile', params: { interests: selected }, merge: true });
      return;
    }
    setInterests(selected);
    userService.saveOnboardingStep({ interests: selected });
    navigation.navigate('RelationshipGoals');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Bar with Back Button */}
      <View style={styles.topBar}>
        <BackButton fallbackRoute="SelfieVerification" />
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {/* Titles */}
        <View style={styles.header}>
          <Text style={styles.title}>Likes, Interests</Text>
          <Text style={styles.subtitle}>
            Share your likes & passion with others
          </Text>
        </View>

        {/* 2-Column Pill Capsule Grid */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.gridContainer}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.grid}>
            {INTEREST_LIST.map((item) => {
              const isSelected = selectedSet.has(item.name);
              const iconColor = isSelected ? '#6E36E4' : '#9CA3AF';

              return (
                <TouchableOpacity
                  key={item.name}
                  activeOpacity={0.8}
                  onPress={() => toggleInterest(item.name)}
                  style={[
                    styles.capsuleBtn,
                    isSelected ? styles.capsuleBtnSelected : styles.capsuleBtnUnselected,
                  ]}
                >
                  <View style={styles.iconBox}>{item.renderIcon(iconColor)}</View>
                  <Text
                    style={[
                      styles.capsuleLabel,
                      isSelected ? styles.capsuleLabelSelected : styles.capsuleLabelUnselected,
                    ]}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>

      {/* Bottom Button above system nav */}
      <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <TouchableOpacity
          style={[styles.continueBtn, selected.length === 0 && styles.continueBtnDisabled]}
          disabled={selected.length === 0}
          onPress={handleContinue}
          activeOpacity={0.85}
        >
          <Text style={styles.continueBtnText}>{fromProfile ? 'Done' : 'Continue'}</Text>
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
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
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
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
    fontWeight: '400',
  },
  scrollView: {
    flex: 1,
  },
  gridContainer: {
    paddingBottom: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  capsuleBtn: {
    width: '48.5%',
    height: 48,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  capsuleBtnSelected: {
    backgroundColor: '#F3EAFF',
    borderWidth: 2,
    borderColor: '#6E36E4',
  },
  capsuleBtnUnselected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  iconBox: {
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsuleLabel: {
    fontSize: 13,
    flex: 1,
  },
  capsuleLabelSelected: {
    fontWeight: '700',
    color: '#6E36E4',
  },
  capsuleLabelUnselected: {
    fontWeight: '500',
    color: '#374151',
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
