import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Platform,
  TouchableWithoutFeedback,
  PanResponder,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { DEFAULT_FILTERS } from '../stores/discoveryFilterStore';

const RELATIONSHIP_GOALS = [
  { label: 'Long Term', value: 'Long Term' },
  { label: 'Casual', value: 'Casual' },
];

const RELIGION_OPTIONS = [
  { label: 'Hindu', value: 'Hindu' },
  { label: 'Muslim', value: 'Muslim' },
  { label: 'Christian', value: 'Christian' },
  { label: 'Sikh', value: 'Sikh' },
  { label: 'Jain', value: 'Jain' },
  { label: 'Atheist', value: 'Atheist' },
];

const EDUCATION_OPTIONS = [
  { label: 'High School', value: 'High School' },
  { label: 'Undergraduate', value: 'Undergraduate' },
  { label: 'Graduate', value: 'Graduate' },
  { label: 'Post Graduate', value: 'Postgraduate' },
];

const HABIT_OPTIONS = [
  { label: 'No', value: 'No' },
  { label: 'Yes', value: 'Yes' },
  { label: 'Occasionally', value: 'Occasionally' },
  { label: 'Socially', value: 'Socially' },
];

const DISTANCE_OPTIONS = [
  { km: 15, label: '15 km' },
  { km: 30, label: '30 km' },
  { km: 50, label: '50 km' },
  { km: 100, label: '100 km' },
  // ponytail: radius approximation of "whole country" (India spans ~3200 km); swap for a real country filter if needed
  { km: 3500, label: 'Whole country' },
  { km: 20040, label: 'World' }, // half of Earth's circumference covers everyone
];
const distanceLabel = (km: number) =>
  DISTANCE_OPTIONS.find((o) => o.km === km)?.label ?? `${km} km`;

const AGE_MIN = 18;
const AGE_MAX = 60;
const THUMB = 26;

const AgeRangeSlider: React.FC<{
  min: number;
  max: number;
  onChange: (min: number, max: number) => void;
}> = ({ min, max, onChange }) => {
  const [w, setW] = useState(0);
  // Latest values for the (created-once) pan handlers
  const st = useRef({ min, max, w, start: 0, onChange });
  Object.assign(st.current, { min, max, w, onChange });

  const make = (which: 'min' | 'max') =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        st.current.start = st.current[which];
      },
      onPanResponderMove: (_, g) => {
        const s = st.current;
        if (!s.w) return;
        const v = Math.round(s.start + (g.dx / s.w) * (AGE_MAX - AGE_MIN));
        if (which === 'min') s.onChange(Math.max(AGE_MIN, Math.min(v, s.max)), s.max);
        else s.onChange(s.min, Math.min(AGE_MAX, Math.max(v, s.min)));
      },
    });
  const minPan = useRef(make('min')).current;
  const maxPan = useRef(make('max')).current;

  const toX = (v: number) => ((v - AGE_MIN) / (AGE_MAX - AGE_MIN)) * w;
  // When both thumbs overlap, keep the one that can still move on top
  const minOnTop = min > (AGE_MIN + AGE_MAX) / 2;

  return (
    <View style={styles.sliderRow}>
      <Text style={styles.sliderValue}>{min}</Text>
      <View style={styles.sliderBox}>
        <View style={styles.sliderInner} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          <View style={styles.sliderTrack} />
          <View
            style={[styles.sliderFill, { left: toX(min), width: toX(max) - toX(min) }]}
          />
          <View
            {...minPan.panHandlers}
            hitSlop={12}
            style={[styles.sliderThumb, { left: toX(min) - THUMB / 2, zIndex: minOnTop ? 2 : 1 }]}
          />
          <View
            {...maxPan.panHandlers}
            hitSlop={12}
            style={[styles.sliderThumb, { left: toX(max) - THUMB / 2, zIndex: minOnTop ? 1 : 2 }]}
          />
        </View>
      </View>
      <Text style={styles.sliderValue}>{max}</Text>
    </View>
  );
};

interface FilterPopupProps {
  visible: boolean;
  onClose: () => void;
  onApply: (filters: any) => void;
  initialFilters: any;
  isPremium?: boolean;
  onUnlockPremium?: () => void;
}

export const DiscoveryFilterPopup: React.FC<FilterPopupProps> = ({
  visible,
  onClose,
  onApply,
  initialFilters = {},
  isPremium = false,
  onUnlockPremium,
}) => {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<'basic' | 'advance'>('basic');

  // Basic Filter State
  const [interest, setInterest] = useState<string>(
    initialFilters.interestedIn || 'Both'
  );
  const [distanceKm, setDistanceKm] = useState<number>(
    initialFilters.distanceKm ?? DEFAULT_FILTERS.distanceKm
  );
  const [minAge, setMinAge] = useState<number>(initialFilters.minAge ?? 18);
  const [maxAge, setMaxAge] = useState<number>(initialFilters.maxAge ?? 60);

  // Advanced Filter State
  const [relationshipGoal, setRelationshipGoal] = useState<string>(
    initialFilters.relationshipGoal || ''
  );
  const [religion, setReligion] = useState<string>(
    initialFilters.religion || ''
  );
  const [education, setEducation] = useState<string>(
    initialFilters.education || ''
  );
  const [drinkingStatus, setDrinkingStatus] = useState<string>(
    initialFilters.drinkingStatus || ''
  );
  const [smokingStatus, setSmokingStatus] = useState<string>(
    initialFilters.smokingStatus || ''
  );

  // Re-sync each time it opens: filters may have changed from another screen (People / Profile)
  useEffect(() => {
    if (!visible) return;
    setInterest(initialFilters.interestedIn || 'Both');
    setDistanceKm(initialFilters.distanceKm ?? DEFAULT_FILTERS.distanceKm);
    setMinAge(initialFilters.minAge ?? 18);
    setMaxAge(initialFilters.maxAge ?? 60);
    setRelationshipGoal(initialFilters.relationshipGoal || '');
    setReligion(initialFilters.religion || '');
    setEducation(initialFilters.education || '');
    setDrinkingStatus(initialFilters.drinkingStatus || '');
    setSmokingStatus(initialFilters.smokingStatus || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const handleApply = () => {
    onApply({
      interestedIn: interest,
      distanceKm,
      minAge,
      maxAge,
      relationshipGoal,
      religion,
      education,
      drinkingStatus,
      smokingStatus,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <View
              style={[
                styles.sheet,
                {
                  paddingBottom:
                    Platform.OS === 'android'
                      ? Math.max(insets.bottom, 48) + 24
                      : Math.max(insets.bottom, 24) + 16,
                },
              ]}
            >
              {/* Drag Handle */}
              <View style={styles.dragHandle} />

              {/* Header Tabs: Basic Filter | Advance Filter */}
              <View style={styles.tabContainer}>
                <TouchableOpacity
                  style={[
                    styles.tabBtn,
                    activeTab === 'basic' ? styles.tabBtnActive : null,
                  ]}
                  onPress={() => setActiveTab('basic')}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.tabText,
                      activeTab === 'basic' ? styles.tabTextActive : null,
                    ]}
                  >
                    Basic Filter
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.tabBtn,
                    activeTab === 'advance' ? styles.tabBtnActive : null,
                  ]}
                  onPress={() => setActiveTab('advance')}
                  activeOpacity={0.8}
                >
                  <View style={styles.advanceTabContent}>
                    <Text
                      style={[
                        styles.tabText,
                        activeTab === 'advance' ? styles.tabTextActive : null,
                      ]}
                    >
                      Advance Filter
                    </Text>
                    {!isPremium && (
                      <Svg
                        width={12}
                        height={12}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke={activeTab === 'advance' ? '#FFFFFF' : '#6B7280'}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <Rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <Path d="M7 11V7a5 5 0 0110 0v4" />
                      </Svg>
                    )}
                  </View>
                </TouchableOpacity>
              </View>

              {/* Scrollable Body */}
              <ScrollView
                style={styles.scrollArea}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
              >
                {activeTab === 'basic' ? (
                  <>
                    {/* Interested in */}
                    <View style={styles.section}>
                      <Text style={styles.sectionTitle}>Interested in</Text>
                      <View style={styles.grid3}>
                        {['Male', 'Female', 'Both'].map((type) => {
                          const isSelected =
                            interest.toLowerCase() === type.toLowerCase();
                          return (
                            <TouchableOpacity
                              key={type}
                              style={[
                                styles.chipBtn,
                                isSelected ? styles.chipBtnActive : null,
                              ]}
                              onPress={() => setInterest(type)}
                              activeOpacity={0.8}
                            >
                              <Text
                                style={[
                                  styles.chipBtnText,
                                  isSelected ? styles.chipBtnTextActive : null,
                                ]}
                              >
                                {type}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    {/* Maximum Distance */}
                    <View style={styles.section}>
                      <View style={styles.sectionHeaderRow}>
                        <Text style={styles.sectionTitle}>Maximum Distance</Text>
                        <View style={styles.badgePill}>
                          <Text style={styles.badgeText}>{distanceLabel(distanceKm)}</Text>
                        </View>
                      </View>
                      <View style={styles.chipsRow}>
                        {DISTANCE_OPTIONS.map(({ km, label }) => (
                          <TouchableOpacity
                            key={km}
                            style={[
                              styles.stepperChip,
                              distanceKm === km ? styles.stepperChipActive : null,
                            ]}
                            onPress={() => setDistanceKm(km)}
                            activeOpacity={0.8}
                          >
                            <Text
                              style={[
                                styles.stepperText,
                                distanceKm === km ? styles.stepperTextActive : null,
                              ]}
                            >
                              {label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    {/* Age Range */}
                    <View style={styles.section}>
                      <View style={styles.sectionHeaderRow}>
                        <Text style={styles.sectionTitle}>Age Range</Text>
                        <View style={styles.badgePill}>
                          <Text style={styles.badgeText}>
                            {minAge} - {maxAge} yrs
                          </Text>
                        </View>
                      </View>

                      <AgeRangeSlider
                        min={minAge}
                        max={maxAge}
                        onChange={(lo, hi) => {
                          setMinAge(lo);
                          setMaxAge(hi);
                        }}
                      />
                    </View>
                  </>
                ) : (
                  /* Advance Filter Tab */
                  <View style={styles.advanceContainer}>
                    {/* Status Header */}
                    <View style={styles.advanceHeaderRow}>
                      <Text style={styles.advanceHeading}>
                        Advanced Matching Criteria
                      </Text>
                      {isPremium ? (
                        <View style={styles.proUnlockedBadge}>
                          <Text style={styles.proBadgeText}>PRO UNLOCKED</Text>
                        </View>
                      ) : (
                        <View style={styles.proLockedBadge}>
                          <Svg
                            width={10}
                            height={10}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#FFFFFF"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <Rect
                              x="3"
                              y="11"
                              width="18"
                              height="11"
                              rx="2"
                              ry="2"
                            />
                            <Path d="M7 11V7a5 5 0 0110 0v4" />
                          </Svg>
                          <Text style={styles.proBadgeText}>PRO LOCKED</Text>
                        </View>
                      )}
                    </View>

                    {!isPremium ? (
                      /* Non-Premium Locked View matching exact frontend */
                      <View style={styles.lockedFeaturesList}>
                        {[
                          'Location change & Passport search',
                          'Long Term relationship goals',
                          'Religious & cultural beliefs',
                          'Education level & Career',
                          'Drinking & Smoking habits',
                        ].map((itemText) => (
                          <TouchableOpacity
                            key={itemText}
                            style={styles.lockedItemCard}
                            onPress={onUnlockPremium}
                            activeOpacity={0.75}
                          >
                            <Text style={styles.lockedItemTitle}>
                              {itemText}
                            </Text>
                            <Text style={styles.greenCheck}>✓</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    ) : (
                      /* Premium Unlocked Interactive Filters */
                      <View style={styles.unlockedFeaturesList}>
                        {/* 1. Relationship Goals */}
                        <View style={styles.unlockedGroup}>
                          <Text style={styles.unlockedGroupTitle}>
                            Relationship Goals
                          </Text>
                          <View style={styles.pillsWrap}>
                            {RELATIONSHIP_GOALS.map((opt) => {
                              const isSel =
                                relationshipGoal.toLowerCase() ===
                                opt.value.toLowerCase();
                              return (
                                <TouchableOpacity
                                  key={opt.value}
                                  style={[
                                    styles.pillOption,
                                    isSel ? styles.pillOptionActive : null,
                                  ]}
                                  onPress={() =>
                                    setRelationshipGoal(
                                      isSel ? '' : opt.value
                                    )
                                  }
                                >
                                  <Text
                                    style={[
                                      styles.pillOptionText,
                                      isSel
                                        ? styles.pillOptionTextActive
                                        : null,
                                    ]}
                                  >
                                    {opt.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>

                        {/* 2. Religious & Cultural Beliefs */}
                        <View style={styles.unlockedGroup}>
                          <Text style={styles.unlockedGroupTitle}>
                            Religious & Cultural Beliefs
                          </Text>
                          <View style={styles.pillsWrap}>
                            {RELIGION_OPTIONS.map((opt) => {
                              const isSel =
                                religion.toLowerCase() ===
                                opt.value.toLowerCase();
                              return (
                                <TouchableOpacity
                                  key={opt.value}
                                  style={[
                                    styles.pillOption,
                                    isSel ? styles.pillOptionActive : null,
                                  ]}
                                  onPress={() =>
                                    setReligion(isSel ? '' : opt.value)
                                  }
                                >
                                  <Text
                                    style={[
                                      styles.pillOptionText,
                                      isSel
                                        ? styles.pillOptionTextActive
                                        : null,
                                    ]}
                                  >
                                    {opt.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>

                        {/* 3. Education Level */}
                        <View style={styles.unlockedGroup}>
                          <Text style={styles.unlockedGroupTitle}>
                            Education Level
                          </Text>
                          <View style={styles.pillsWrap}>
                            {EDUCATION_OPTIONS.map((opt) => {
                              const isSel =
                                education.toLowerCase() ===
                                opt.value.toLowerCase();
                              return (
                                <TouchableOpacity
                                  key={opt.value}
                                  style={[
                                    styles.pillOption,
                                    isSel ? styles.pillOptionActive : null,
                                  ]}
                                  onPress={() =>
                                    setEducation(isSel ? '' : opt.value)
                                  }
                                >
                                  <Text
                                    style={[
                                      styles.pillOptionText,
                                      isSel
                                        ? styles.pillOptionTextActive
                                        : null,
                                    ]}
                                  >
                                    {opt.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>

                        {/* 4. Drinking Habits */}
                        <View style={styles.unlockedGroup}>
                          <Text style={styles.unlockedGroupTitle}>
                            Drinking Habits
                          </Text>
                          <View style={styles.pillsWrap}>
                            {HABIT_OPTIONS.map((opt) => {
                              const isSel =
                                drinkingStatus.toLowerCase() ===
                                opt.value.toLowerCase();
                              return (
                                <TouchableOpacity
                                  key={opt.value}
                                  style={[
                                    styles.pillOption,
                                    isSel ? styles.pillOptionActive : null,
                                  ]}
                                  onPress={() =>
                                    setDrinkingStatus(isSel ? '' : opt.value)
                                  }
                                >
                                  <Text
                                    style={[
                                      styles.pillOptionText,
                                      isSel
                                        ? styles.pillOptionTextActive
                                        : null,
                                    ]}
                                  >
                                    {opt.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>

                        {/* 5. Smoking Habits */}
                        <View style={styles.unlockedGroup}>
                          <Text style={styles.unlockedGroupTitle}>
                            Smoking Habits
                          </Text>
                          <View style={styles.pillsWrap}>
                            {HABIT_OPTIONS.map((opt) => {
                              const isSel =
                                smokingStatus.toLowerCase() ===
                                opt.value.toLowerCase();
                              return (
                                <TouchableOpacity
                                  key={opt.value}
                                  style={[
                                    styles.pillOption,
                                    isSel ? styles.pillOptionActive : null,
                                  ]}
                                  onPress={() =>
                                    setSmokingStatus(isSel ? '' : opt.value)
                                  }
                                >
                                  <Text
                                    style={[
                                      styles.pillOptionText,
                                      isSel
                                        ? styles.pillOptionTextActive
                                        : null,
                                    ]}
                                  >
                                    {opt.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      </View>
                    )}
                  </View>
                )}
              </ScrollView>

              {/* Bottom Action Button matching frontend */}
              <View style={styles.bottomBar}>
                {activeTab === 'advance' && !isPremium ? (
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={onUnlockPremium}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.actionBtnText}>
                      UNLOCK PREMIUM FILTERS
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={handleApply}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.actionBtnText}>APPLY FILTERS</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  tabContainer: {
    height: 44,
    backgroundColor: '#F3F4F6',
    borderRadius: 22,
    padding: 3,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  tabBtn: {
    flex: 1,
    height: '100%',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#733FE0',
    shadowColor: '#733FE0',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  advanceTabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#6B7280',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  scrollArea: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingBottom: 16,
    gap: 20,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgePill: {
    backgroundColor: '#FAF5FF',
    borderWidth: 1,
    borderColor: '#F3E8FF',
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 16,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#733FE0',
  },
  grid3: {
    flexDirection: 'row',
    gap: 10,
  },
  chipBtn: {
    flex: 1,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipBtnActive: {
    backgroundColor: '#733FE0',
    borderColor: '#733FE0',
    shadowColor: '#733FE0',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  chipBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
  },
  chipBtnTextActive: {
    color: '#FFFFFF',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stepperChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  stepperChipActive: {
    backgroundColor: '#733FE0',
    borderColor: '#733FE0',
  },
  stepperText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
  },
  stepperTextActive: {
    color: '#FFFFFF',
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sliderValue: {
    width: 28,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: '#733FE0',
  },
  sliderBox: {
    flex: 1,
    paddingHorizontal: THUMB / 2,
  },
  sliderInner: {
    height: THUMB,
    justifyContent: 'center',
  },
  sliderTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5E7EB',
  },
  sliderFill: {
    position: 'absolute',
    height: 4,
    borderRadius: 2,
    backgroundColor: '#733FE0',
  },
  sliderThumb: {
    position: 'absolute',
    top: 0,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: '#733FE0',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#733FE0',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  advanceContainer: {
    gap: 16,
  },
  advanceHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  advanceHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  proLockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  proUnlockedBadge: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  proBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  lockedFeaturesList: {
    gap: 10,
  },
  lockedItemCard: {
    height: 50,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  lockedItemTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#111827',
  },
  greenCheck: {
    color: '#10B981',
    fontWeight: '800',
    fontSize: 16,
  },
  unlockedFeaturesList: {
    gap: 16,
  },
  unlockedGroup: {
    gap: 8,
  },
  unlockedGroupTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1F2937',
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillOption: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pillOptionActive: {
    backgroundColor: '#733FE0',
    borderColor: '#733FE0',
  },
  pillOptionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#374151',
  },
  pillOptionTextActive: {
    color: '#FFFFFF',
  },
  bottomBar: {
    paddingTop: 12,
  },
  actionBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: '#733FE0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#733FE0',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
});
