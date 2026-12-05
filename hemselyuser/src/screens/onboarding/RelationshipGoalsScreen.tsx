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
import { userService } from '../../services/userService';
import { BackButton } from '../../components/BackButton';

interface GoalOption {
  id: string;
  label: string;
  renderIcon: () => React.ReactNode;
}

const GOAL_OPTIONS: GoalOption[] = [
  {
    id: 'Long term partner',
    label: 'Long term partner',
    renderIcon: () => (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="#FF3B5C">
        <Path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </Svg>
    ),
  },
  {
    id: 'Just casual',
    label: 'Just casual',
    renderIcon: () => (
      <Text style={{ fontSize: 20, lineHeight: 24 }}>🎉</Text>
    ),
  },
];

export const RelationshipGoalsScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { relationshipGoal: storedGoal, setRelationshipGoal } = useOnboardingStore();

  const [selected, setSelected] = useState<string>(
    storedGoal || ''
  );

  const handleNext = () => {
    if (!selected) return;
    setRelationshipGoal(selected);
    userService.saveOnboardingStep({ relationshipGoal: selected });
    navigation.navigate('ReviewProfile');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Bar with Back Button */}
      <View style={styles.topBar}>
        <BackButton fallbackRoute="Interests" />
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {/* Header Section */}
        <View style={styles.header}>
          <Text style={styles.title}>What are you Looking for?</Text>
          <Text style={styles.subtitle}>
            All good if it changes. There’s something for everyone.
          </Text>
        </View>

        {/* Options List */}
        <View style={styles.optionsList}>
          {GOAL_OPTIONS.map((option) => {
            const isSelected = selected === option.id;

            return (
              <TouchableOpacity
                key={option.id}
                activeOpacity={0.8}
                onPress={() => setSelected(option.id)}
                style={[
                  styles.goalCapsule,
                  isSelected ? styles.goalCapsuleSelected : styles.goalCapsuleUnselected,
                ]}
              >
                <View style={styles.iconContainer}>{option.renderIcon()}</View>
                <Text
                  style={[
                    styles.goalLabel,
                    isSelected ? styles.goalLabelSelected : styles.goalLabelUnselected,
                  ]}
                >
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Next Button above system nav */}
      <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <TouchableOpacity
          style={[styles.nextBtn, !selected && styles.nextBtnDisabled]}
          disabled={!selected}
          onPress={handleNext}
          activeOpacity={0.85}
        >
          <Text style={styles.nextBtnText}>Next</Text>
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
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 18,
    fontWeight: '400',
  },
  optionsList: {
    width: '100%',
    gap: 14,
  },
  goalCapsule: {
    width: '100%',
    height: 54,
    borderRadius: 27,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  goalCapsuleSelected: {
    backgroundColor: '#F3EAFF',
    borderWidth: 2,
    borderColor: '#6E36E4',
  },
  goalCapsuleUnselected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  iconContainer: {
    marginRight: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalLabel: {
    fontSize: 15,
  },
  goalLabelSelected: {
    fontWeight: '700',
    color: '#6E36E4',
  },
  goalLabelUnselected: {
    fontWeight: '600',
    color: '#374151',
  },
  bottomContainer: {
    paddingHorizontal: 24,
  },
  nextBtn: {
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
  nextBtnDisabled: {
    opacity: 0.4,
    shadowOpacity: 0,
    elevation: 0,
  },
  nextBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
