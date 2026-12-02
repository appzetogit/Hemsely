import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  Image,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  runOnJS,
  interpolate,
} from 'react-native-reanimated';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import { UserProfile } from '../types';
import { VerifiedBadge } from './VerifiedBadge';
import FastImage from '@d11/react-native-fast-image';
import { getFullMediaUrl, DEFAULT_AVATAR } from '../config/env';

// Profile photo + gallery, de-duplicated; shared with DiscoveryScreen's preloading
export const getProfilePhotos = (user: UserProfile): string[] => {
  const list: string[] = [];
  const add = (u?: string, front = false) => {
    const resolved = getFullMediaUrl(u);
    if (resolved && !list.includes(resolved)) front ? list.unshift(resolved) : list.push(resolved);
  };
  if (Array.isArray(user.galleryImages)) {
    user.galleryImages.forEach((img: any) => add(typeof img === 'string' ? img : img?.url));
  }
  add(user.profilePicture, true);
  return list;
};

// Disk-cached, high priority (uploaded photos never change at the same URL)
const photoSource = (uri: string) => ({
  uri,
  priority: FastImage.priority.high,
  cache: FastImage.cacheControl.immutable,
});
import { formatHeight } from './HeightPickerModal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.32;

const heightIcon = require('../assets/icons/height.png');
const religionIcon = require('../assets/icons/religion.png');
const drinkIcon = require('../assets/icons/drink.png');
const smokeIcon = require('../assets/icons/cigratee.png');
const studyIcon = require('../assets/icons/study.png');
const heartIcon = require('../assets/icons/heart.png');

interface CardProps {
  user: UserProfile;
  onSwipeLeft: (user: UserProfile) => void;
  onSwipeRight: (user: UserProfile) => void;
  onFilterClick?: () => void;
  hasActiveFilter?: boolean;
  onReport?: (user: UserProfile) => void;
  onBlock?: (user: UserProfile) => void;
}

const isValValid = (val: any): boolean => {
  if (!val) return false;
  const str = String(val).trim().toLowerCase();
  return (
    str !== '' &&
    str !== 'n/a' &&
    str !== 'not specified' &&
    str !== 'not_specified' &&
    str !== 'undefined' &&
    str !== 'null' &&
    str !== 'none'
  );
};

export const DiscoveryProfileCard: React.FC<CardProps> = ({
  user,
  onSwipeLeft,
  onSwipeRight,
  onFilterClick,
  hasActiveFilter,
  onReport,
  onBlock,
}) => {
  const [photoIndex, setPhotoIndex] = useState(0);

  // Photos array extraction
  const photos = React.useMemo(() => {
    const list = getProfilePhotos(user);
    return list.length ? list : [DEFAULT_AVATAR];
  }, [user]);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  const nextPhoto = () => {
    if (photoIndex < photos.length - 1) {
      setPhotoIndex(photoIndex + 1);
    }
  };

  const prevPhoto = () => {
    if (photoIndex > 0) {
      setPhotoIndex(photoIndex - 1);
    }
  };

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      translateX.value = e.translationX;
      translateY.value = e.translationY * 0.3;
    })
    .onEnd(() => {
      if (translateX.value > SWIPE_THRESHOLD) {
        translateX.value = withTiming(SCREEN_WIDTH * 1.5, { duration: 250 }, () => {
          runOnJS(onSwipeRight)(user);
        });
      } else if (translateX.value < -SWIPE_THRESHOLD) {
        translateX.value = withTiming(-SCREEN_WIDTH * 1.5, { duration: 250 }, () => {
          runOnJS(onSwipeLeft)(user);
        });
      } else {
        translateX.value = withSpring(0, { damping: 15, stiffness: 120 });
        translateY.value = withSpring(0, { damping: 15, stiffness: 120 });
      }
    });

  const cardStyle = useAnimatedStyle(() => {
    const rotate = interpolate(
      translateX.value,
      [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
      [-12, 0, 12]
    );

    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotate: `${rotate}deg` },
      ],
    };
  });

  const likeStampStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      translateX.value,
      [20, SWIPE_THRESHOLD],
      [0, 1]
    );
    return { opacity };
  });

  const nopeStampStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      translateX.value,
      [-SWIPE_THRESHOLD, -20],
      [1, 0]
    );
    return { opacity };
  });

  const name =
    user.name ||
    [user.firstName, user.lastName].filter(Boolean).join(' ') ||
    'User';

  const job =
    user.profession && user.company
      ? `${user.profession} at ${user.company}`
      : user.profession || user.company || '';

  const isVerified =
    user.selfieStatus === 'approved' ||
    (Boolean(user.isVerified) && !user.selfieStatus);

  const validHeight = formatHeight((user as any).height);
  const validReligion = isValValid(user.religion) ? user.religion : null;
  const validDrinks = isValValid(user.drinkingStatus) ? user.drinkingStatus : null;
  const validSmokes = isValValid(user.smokingStatus) ? user.smokingStatus : null;
  const validEducation = isValValid(user.education) ? user.education : null;
  const validLanguages = isValValid((user as any).languages)
    ? Array.isArray((user as any).languages)
      ? (user as any).languages.join(', ')
      : (user as any).languages
    : null;
  const hasBasics =
    validHeight ||
    validReligion ||
    validDrinks ||
    validSmokes ||
    validEducation ||
    validLanguages;

  const lookingFor = isValValid(user.relationshipGoal) ? user.relationshipGoal : null;
  const about = isValValid(user.bio) ? user.bio : '';

  const extraPhotos = photos.length > 1 ? photos.slice(1, 4) : [];
  const prompts = Array.isArray((user as any).prompts)
    ? (user as any).prompts.filter(
        (p: any) => p && (p.question || p.text) && p.answer
      )
    : [];
  const maxMediaCount = Math.max(extraPhotos.length, prompts.length);

  return (
    <View style={styles.container}>
      {/* Name & Info Header above photo */}
      <View style={styles.headerRow}>
        <View style={styles.headerInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.nameText}>
              {name}
              {user.age ? `, ${user.age}` : ''}
            </Text>
            {isVerified && <VerifiedBadge size={22} />}
            {(user as any).isNew && (
              <View style={styles.newBadge}>
                <Text style={styles.newBadgeText}>New</Text>
              </View>
            )}
          </View>

          <View style={styles.subRow}>
            {!!job && (
              <>
                {/* Briefcase Icon */}
                <Svg width={13.5} height={13.5} viewBox="0 0 24 24" fill="#000000">
                  <Path d="M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z" />
                </Svg>
                <Text style={styles.jobText} numberOfLines={1}>
                  {job}
                </Text>
              </>
            )}
            {typeof user.distanceKm === 'number' && (
              <Text style={styles.distanceText}>
                {job ? '  ' : ''}
                {`Around ${Math.max(1, Math.round(user.distanceKm))} km away`}
              </Text>
            )}
          </View>
        </View>

        {/* Filter Button */}
        {onFilterClick && (
          <TouchableOpacity
            style={styles.filterBtn}
            onPress={onFilterClick}
            activeOpacity={0.7}
          >
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path
                d="M7 3V21M17 3V21"
                stroke="#6F3BCE"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <Circle cx="7" cy="8" r="3" fill="#6F3BCE" />
              <Circle cx="17" cy="16" r="3" fill="#6F3BCE" />
            </Svg>
            {hasActiveFilter && <View style={styles.filterDot} />}
          </TouchableOpacity>
        )}
      </View>

      {/* Swipeable Photo Card (Aspect 3/4) */}
      <GestureDetector gesture={panGesture}>
        <Animated.View style={[styles.photoCardWrapper, cardStyle]}>
          <View style={styles.photoCard}>
            <FastImage
              source={photoSource(photos[photoIndex] || photos[0])}
              style={styles.mainPhoto}
              resizeMode={FastImage.resizeMode.cover}
            />

            {/* Left / Right Tap zones for multiple photos */}
            <TouchableOpacity
              style={styles.tapZoneLeft}
              onPress={prevPhoto}
              activeOpacity={1}
            />
            <TouchableOpacity
              style={styles.tapZoneRight}
              onPress={nextPhoto}
              activeOpacity={1}
            />

            {/* LIKE Stamp Overlay */}
            <Animated.View
              style={[styles.stamp, styles.likeStamp, likeStampStyle]}
            >
              <Text style={styles.likeStampText}>LIKE</Text>
            </Animated.View>

            {/* NOPE Stamp Overlay */}
            <Animated.View
              style={[styles.stamp, styles.nopeStamp, nopeStampStyle]}
            >
              <Text style={styles.nopeStampText}>NOPE</Text>
            </Animated.View>
          </View>
        </Animated.View>
      </GestureDetector>

      {/* Details Section */}
      <View style={styles.detailsContainer}>
        {/* About Me */}
        {about && about.trim() !== '' && (
          <View style={styles.cardBox}>
            <Text style={styles.sectionHeading}>About me</Text>
            <Text style={styles.aboutBody}>{about}</Text>
          </View>
        )}

        {/* My Interests */}
        {user.interests && user.interests.length > 0 && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>My interests</Text>
            <View style={styles.pillsRow}>
              {user.interests.slice(0, 6).map((interest) => (
                <View key={interest} style={styles.pill}>
                  <Text style={styles.pillText}>{interest}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Basics */}
        {hasBasics && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>Basics</Text>
            <View style={styles.pillsRow}>
              {validHeight && (
                <View style={styles.pill}>
                  <Image source={heightIcon} style={styles.pillIcon} />
                  <Text style={styles.pillText}>{validHeight}</Text>
                </View>
              )}
              {validReligion && (
                <View style={styles.pill}>
                  <Image source={religionIcon} style={styles.pillIcon} />
                  <Text style={styles.pillText}>{validReligion}</Text>
                </View>
              )}
              {validDrinks && (
                <View style={styles.pill}>
                  <Image source={drinkIcon} style={styles.pillIcon} />
                  <Text style={styles.pillText}>{validDrinks}</Text>
                </View>
              )}
              {validSmokes && (
                <View style={styles.pill}>
                  <Image source={smokeIcon} style={styles.pillIcon} />
                  <Text style={styles.pillText}>{validSmokes}</Text>
                </View>
              )}
              {validEducation && (
                <View style={styles.pill}>
                  <Image source={studyIcon} style={styles.pillIcon} />
                  <Text style={styles.pillText}>{validEducation}</Text>
                </View>
              )}
              {validLanguages && (
                <View style={styles.pill}>
                  <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                    <Circle
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="#000000"
                      strokeWidth="2"
                    />
                    <Line
                      x1="2"
                      y1="12"
                      x2="22"
                      y2="12"
                      stroke="#000000"
                      strokeWidth="2"
                    />
                    <Path
                      d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"
                      stroke="#000000"
                      strokeWidth="2"
                    />
                  </Svg>
                  <Text style={styles.pillText}>{validLanguages}</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* I'm looking for */}
        {lookingFor && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>I'm looking for</Text>
            <View style={styles.pillsRow}>
              <View style={styles.pill}>
                {/casual/i.test(String(lookingFor)) ? (
                  <Text style={styles.goalEmoji}>🎉</Text>
                ) : (
                  <Image source={heartIcon} style={[styles.pillIcon, { tintColor: '#FF3B3B' }]} />
                )}
                <Text style={styles.pillText}>{lookingFor}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Additional User Photos & Prompts Cards */}
        {maxMediaCount > 0 && (
          <View style={styles.extraMediaContainer}>
            {Array.from({ length: maxMediaCount }).map((_, i) => {
              const photoUrl = extraPhotos[i];
              const prompt = prompts[i];
              return (
                <View key={`media-${i}`} style={styles.mediaItemWrapper}>
                  {photoUrl && (
                    <View style={styles.extraPhotoCard}>
                      <FastImage
                        source={photoSource(photoUrl)}
                        style={styles.extraPhoto}
                        resizeMode={FastImage.resizeMode.cover}
                      />
                    </View>
                  )}
                  {prompt && (
                    <View style={styles.promptCard}>
                      <Text style={styles.promptQuestion}>
                        {prompt.question || prompt.text}
                      </Text>
                      <Text style={styles.promptAnswer}>{prompt.answer}</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Safety & Privacy Section */}
        <View style={styles.safetySection}>
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerLabel}>Safety & Privacy</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Report Button */}
          {onReport && (
            <TouchableOpacity
              style={styles.safetyCard}
              activeOpacity={0.8}
              onPress={() => onReport(user)}
            >
              <View style={styles.safetyCardLeft}>
                <View style={styles.safetyIconAmber}>
                  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"
                      stroke="#D97706"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </View>
                <View style={styles.safetyTextWrapper}>
                  <Text style={styles.safetyTitle}>Report profile</Text>
                  <Text style={styles.safetySub}>
                    Report inappropriate behavior, photos, or spam
                  </Text>
                </View>
              </View>
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M9 18l6-6-6-6"
                  stroke="#94A3B8"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </TouchableOpacity>
          )}

          {/* Block Button */}
          {onBlock && (
            <TouchableOpacity
              style={[styles.safetyCard, styles.safetyCardRed]}
              activeOpacity={0.8}
              onPress={() => onBlock(user)}
            >
              <View style={styles.safetyCardLeft}>
                <View style={styles.safetyIconRed}>
                  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                    <Circle
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="#DC2626"
                      strokeWidth="2"
                    />
                    <Line
                      x1="4.93"
                      y1="4.93"
                      x2="19.07"
                      y2="19.07"
                      stroke="#DC2626"
                      strokeWidth="2"
                    />
                  </Svg>
                </View>
                <View style={styles.safetyTextWrapper}>
                  <Text style={styles.safetyTitleRed}>Block profile</Text>
                  <Text style={styles.safetySub}>
                    You won't see each other or be able to interact
                  </Text>
                </View>
              </View>
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M9 18l6-6-6-6"
                  stroke="#FCA5A5"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingBottom: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
    marginTop: 4,
    paddingHorizontal: 2,
  },
  headerInfo: {
    flex: 1,
    paddingRight: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  nameText: {
    fontFamily: 'Inter',
    fontSize: 26,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.3,
  },
  newBadge: {
    backgroundColor: '#FF7C67',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    marginLeft: 4,
  },
  newBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 2,
    gap: 4,
  },
  jobText: {
    fontSize: 11.5,
    color: '#000000',
    fontWeight: '400',
    letterSpacing: 0.1,
  },
  distanceText: {
    fontSize: 11.5,
    color: '#888888',
    fontWeight: '400',
  },
  filterBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginTop: 2,
  },
  filterDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#6F3BCE',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  photoCardWrapper: {
    width: '100%',
    marginBottom: 18,
  },
  photoCard: {
    width: '100%',
    aspectRatio: 3 / 4,
    minHeight: 460,
    maxHeight: 520,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  mainPhoto: {
    width: '100%',
    height: '100%',
  },
  dotsRow: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    gap: 6,
    zIndex: 20,
  },
  dot: {
    flex: 1,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  dotActive: {
    backgroundColor: '#FFFFFF',
  },
  tapZoneLeft: {
    position: 'absolute',
    left: 0,
    top: 24,
    bottom: 24,
    width: '35%',
    zIndex: 10,
  },
  tapZoneRight: {
    position: 'absolute',
    right: 0,
    top: 24,
    bottom: 24,
    width: '65%',
    zIndex: 10,
  },
  stamp: {
    position: 'absolute',
    top: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 3,
    zIndex: 30,
  },
  likeStamp: {
    left: 24,
    borderColor: '#22C55E',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    transform: [{ rotate: '-15deg' }],
  },
  likeStampText: {
    color: '#22C55E',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  nopeStamp: {
    right: 24,
    borderColor: '#EF4444',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    transform: [{ rotate: '15deg' }],
  },
  nopeStampText: {
    color: '#EF4444',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  detailsContainer: {
    width: '100%',
    gap: 16,
  },
  cardBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  aboutBody: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 21,
    fontWeight: '400',
  },
  sectionBlock: {
    paddingHorizontal: 2,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
    gap: 8,
  },
  pillIcon: {
    width: 16,
    height: 16,
    resizeMode: 'contain',
  },
  goalEmoji: {
    fontSize: 14,
  },
  pillText: {
    fontSize: 13,
    color: '#1E293B',
    fontWeight: '500',
  },
  extraMediaContainer: {
    gap: 16,
    marginTop: 6,
  },
  mediaItemWrapper: {
    gap: 12,
  },
  extraPhotoCard: {
    width: '100%',
    aspectRatio: 3 / 4,
    minHeight: 420,
    maxHeight: 500,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  extraPhoto: {
    width: '100%',
    height: '100%',
  },
  promptCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    padding: 16,
  },
  promptQuestion: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  promptAnswer: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    lineHeight: 22,
  },
  safetySection: {
    marginTop: 16,
    marginBottom: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 10,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  safetyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  safetyCardRed: {
    borderColor: '#FEE2E2',
  },
  safetyCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  safetyIconAmber: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyIconRed: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyTextWrapper: {
    flex: 1,
  },
  safetyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  safetyTitleRed: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },
  safetySub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
});
