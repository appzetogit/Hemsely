import React, { useState, useEffect, useMemo } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { userService } from '../../services/userService';
import { matchService } from '../../services/matchService';
import { UserProfile } from '../../types';
import { colors } from '../../theme/colors';
import { BackButton } from '../../components/BackButton';
import { VerifiedBadge } from '../../components/VerifiedBadge';
import { ReportUserModal } from '../../components/ReportUserModal';
import { BlockUserModal } from '../../components/BlockUserModal';
import { getFullMediaUrl, DEFAULT_AVATAR } from '../../config/env';
import { formatHeight } from '../../components/HeightPickerModal';

const { width } = Dimensions.get('window');

const heightIcon = require('../../assets/icons/height.png');
const religionIcon = require('../../assets/icons/religion.png');
const drinkIcon = require('../../assets/icons/drink.png');
const smokeIcon = require('../../assets/icons/cigratee.png');
const studyIcon = require('../../assets/icons/study.png');
const heartIcon = require('../../assets/icons/heart.png');

type ProfileDetailRouteProp = RouteProp<RootStackParamList, 'ProfileDetail'>;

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

export const ProfileDetailScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<ProfileDetailRouteProp>();
  const insets = useSafeAreaInsets();

  const userId = route.params?.userId || '';
  const initialUser = route.params?.user;

  const [user, setUser] = useState<UserProfile | null>(initialUser || null);
  const [loading, setLoading] = useState<boolean>(!initialUser);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [liking, setLiking] = useState(false);
  const [liked, setLiked] = useState(false);
  const [isMatched, setIsMatched] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);

  useEffect(() => {
    if (userId) {
      userService
        .getProfile(userId)
        .then((res: any) => {
          if (res?.user) {
            setUser(res.user);
          }
          if (res?.isMatched) {
            setIsMatched(true);
          }
          if (res?.hasLiked) {
            setLiked(true);
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [userId]);

  const photos = useMemo(() => {
    const list: string[] = [];
    if (user?.galleryImages && Array.isArray(user.galleryImages)) {
      user.galleryImages.forEach((img: any) => {
        const u = typeof img === 'string' ? img : img?.url;
        if (u) {
          const resolved = getFullMediaUrl(u);
          if (resolved && !list.includes(resolved)) list.push(resolved);
        }
      });
    }
    if (user?.profilePicture) {
      const resolved = getFullMediaUrl(user.profilePicture);
      if (resolved && !list.includes(resolved)) {
        list.unshift(resolved);
      }
    }
    if (list.length === 0) {
      list.push(
        DEFAULT_AVATAR
      );
    }
    return list;
  }, [user]);

  const name =
    user?.name ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    'User';

  const handleLike = async () => {
    if (!userId || liking || liked) return;
    setLiking(true);
    try {
      const res: any = await matchService.likeUser(userId);
      setLiked(true);
      if (res?.isMatched || res?.isMatch) {
        setIsMatched(true);
        AppAlert.alert(
          "It's a Match! 💕",
          `You and ${name} have liked each other! Start a conversation now?`,
          [
            { text: 'Keep Browsing', style: 'cancel' },
            {
              text: 'Message Now',
              onPress: () =>
                navigation.navigate('ChatScreen', {
                  user: { ...user, _id: userId },
                }),
            },
          ]
        );
      } else {
        AppAlert.alert('Liked!', `You liked ${name}.`);
      }
    } catch (err: any) {
      const status = err?.response?.status || err?.status;
      const msg = err?.response?.data?.message || err?.message || '';
      if (status === 429 || msg.toLowerCase().includes('limit')) {
        AppAlert.alert(
          'Daily Like Limit Reached',
          msg ||
            "You've reached your daily like limit. Upgrade to Premium for unlimited likes or try again tomorrow.",
          [
            { text: 'Maybe Later', style: 'cancel' },
            {
              text: 'Upgrade to Premium',
              onPress: () => navigation.navigate('Premium'),
            },
          ]
        );
      } else {
        AppAlert.alert('Notice', msg || 'Could not complete like.');
      }
    } finally {
      setLiking(false);
    }
  };

  const handlePass = async () => {
    if (!userId) return;
    try {
      await matchService.passUser(userId);
      navigation.goBack();
    } catch {
      navigation.goBack();
    }
  };

  const handleSafetyPress = () => {
    AppAlert.alert('Safety & Options', `Options for ${name}`, [
      {
        text: 'Report Profile',
        onPress: () => setShowReportModal(true),
      },
      {
        text: 'Block Profile',
        style: 'destructive',
        onPress: () => setShowBlockModal(true),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // Basics chips values
  const validGender =
    user?.gender && isValValid(user.gender)
      ? user.gender.charAt(0).toUpperCase() + user.gender.slice(1).toLowerCase()
      : null;

  const heightStr = formatHeight(user?.height);
  const validHeight = isValValid(heightStr) ? heightStr : null;
  const validReligion = isValValid(user?.religion) ? user?.religion : null;
  const validDrinks = isValValid(user?.drinkingStatus) ? user?.drinkingStatus : null;
  const validSmokes = isValValid(user?.smokingStatus) ? user?.smokingStatus : null;
  const validEducation = isValValid(user?.education) ? user?.education : null;
  const langStr = Array.isArray(user?.languages)
    ? user.languages.join(', ')
    : user?.languages;
  const validLanguages = isValValid(langStr) ? langStr : null;

  const hasBasics = Boolean(
    validGender ||
      validHeight ||
      validReligion ||
      validDrinks ||
      validSmokes ||
      validEducation ||
      validLanguages
  );

  const professionCompany = [user?.profession, user?.company]
    .filter(Boolean)
    .join(' at ');

  const prompts = Array.isArray(user?.prompts) ? user.prompts : [];

  if (loading && !user) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* Photo Carousel */}
        <View style={styles.carouselContainer}>
          <Image
            source={{ uri: photos[activePhotoIdx] || photos[0] }}
            style={styles.carouselImage}
            resizeMode="cover"
          />

          {/* Dots Indicator */}
          {photos.length > 1 && (
            <View style={[styles.dotsRow, { top: insets.top + 60 }]}>
              {photos.map((_, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.dot,
                    idx === activePhotoIdx ? styles.dotActive : null,
                  ]}
                />
              ))}
            </View>
          )}

          {/* Left / Right Nav Taps */}
          <TouchableOpacity
            style={styles.touchLeft}
            activeOpacity={1}
            onPress={() =>
              activePhotoIdx > 0 && setActivePhotoIdx(activePhotoIdx - 1)
            }
          />
          <TouchableOpacity
            style={styles.touchRight}
            activeOpacity={1}
            onPress={() =>
              activePhotoIdx < photos.length - 1 &&
              setActivePhotoIdx(activePhotoIdx + 1)
            }
          />

          {/* Back Button */}
          <BackButton
            style={[styles.backBtn, { top: insets.top + 10 }]}
            fallbackRoute="MainTabs"
            color="#FFFFFF"
          />

          {/* Safety 3-dots Menu Button */}
          <TouchableOpacity
            style={[styles.safetyHeaderBtn, { top: insets.top + 10 }]}
            onPress={handleSafetyPress}
            activeOpacity={0.8}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Circle cx="12" cy="5" r="2" fill="#FFFFFF" />
              <Circle cx="12" cy="12" r="2" fill="#FFFFFF" />
              <Circle cx="12" cy="19" r="2" fill="#FFFFFF" />
            </Svg>
          </TouchableOpacity>
        </View>

        {/* Profile Details Content */}
        <View style={styles.detailsContainer}>
          {/* Name, Age, Verified, Matched */}
          <View style={styles.nameRow}>
            <Text style={styles.nameText}>
              {name}
              {user?.age ? `, ${user?.age}` : ''}
            </Text>
            {(user?.isVerified || user?.selfieStatus === 'approved') && (
              <VerifiedBadge size={22} />
            )}
            {isMatched && (
              <View style={styles.matchedBadge}>
                <Text style={styles.matchedBadgeText}>💕 Matched</Text>
              </View>
            )}
          </View>

          {/* Job / Company */}
          {professionCompany ? (
            <View style={styles.jobRow}>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="#64748B">
                <Path d="M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11 0 2 .89 2 2v8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z" />
              </Svg>
              <Text style={styles.jobText}>{professionCompany}</Text>
            </View>
          ) : null}

          {/* Distance / Location */}
          {typeof user?.distanceKm === 'number' && (
            <Text style={styles.distanceText}>
              📍 Around {Math.max(1, Math.round(user.distanceKm))} km away
            </Text>
          )}

          {/* Bio */}
          {user?.bio ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About me</Text>
              <Text style={styles.bioText}>{user.bio}</Text>
            </View>
          ) : null}

          {/* Relationship Goal */}
          {user?.relationshipGoal ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Looking for</Text>
              <View style={styles.badgePill}>
                <Image source={heartIcon} style={styles.pillIcon} />
                <Text style={styles.badgePillText}>{user.relationshipGoal}</Text>
              </View>
            </View>
          ) : null}

          {/* Basics */}
          {hasBasics && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Basics</Text>
              <View style={styles.chipsRow}>
                {validGender && (
                  <View style={styles.chip}>
                    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M12 2a5 5 0 1 0 5 5 5 5 0 0 0-5-5zm0 14c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5z"
                        stroke="#6F3BCE"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                    <Text style={styles.chipText}>{validGender}</Text>
                  </View>
                )}
                {validHeight && (
                  <View style={styles.chip}>
                    <Image source={heightIcon} style={styles.pillIcon} />
                    <Text style={styles.chipText}>{validHeight}</Text>
                  </View>
                )}
                {validReligion && (
                  <View style={styles.chip}>
                    <Image source={religionIcon} style={styles.pillIcon} />
                    <Text style={styles.chipText}>{validReligion}</Text>
                  </View>
                )}
                {validDrinks && (
                  <View style={styles.chip}>
                    <Image source={drinkIcon} style={styles.pillIcon} />
                    <Text style={styles.chipText}>{validDrinks}</Text>
                  </View>
                )}
                {validSmokes && (
                  <View style={styles.chip}>
                    <Image source={smokeIcon} style={styles.pillIcon} />
                    <Text style={styles.chipText}>{validSmokes}</Text>
                  </View>
                )}
                {validEducation && (
                  <View style={styles.chip}>
                    <Image source={studyIcon} style={styles.pillIcon} />
                    <Text style={styles.chipText}>{validEducation}</Text>
                  </View>
                )}
                {validLanguages && (
                  <View style={styles.chip}>
                    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                      <Circle cx="12" cy="12" r="10" stroke="#6F3BCE" strokeWidth="2" />
                      <Line x1="2" y1="12" x2="22" y2="12" stroke="#6F3BCE" strokeWidth="2" />
                      <Path
                        d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"
                        stroke="#6F3BCE"
                        strokeWidth="2"
                      />
                    </Svg>
                    <Text style={styles.chipText}>{validLanguages}</Text>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Interests */}
          {user?.interests && user.interests.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Interests</Text>
              <View style={styles.chipsRow}>
                {user.interests.map((item) => (
                  <View key={item} style={styles.chip}>
                    <Text style={styles.chipText}>{item}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Prompts Cards */}
          {prompts.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Prompts</Text>
              {prompts.map((p: any, idx: number) => {
                if (!p?.question && !p?.answer) return null;
                return (
                  <View key={idx} style={styles.promptCard}>
                    <Text style={styles.promptQuestion}>
                      {p.question || p.text}
                    </Text>
                    <Text style={styles.promptAnswer}>{p.answer}</Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Photos Showcase */}
          {photos.length > 1 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Photos</Text>
              <View style={styles.galleryCol}>
                {photos.slice(1).map((photoUrl, idx) => (
                  <View key={idx} style={styles.galleryPhotoCard}>
                    <Image
                      source={{ uri: photoUrl }}
                      style={styles.galleryPhoto}
                      resizeMode="cover"
                    />
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Safety & Moderation Cards */}
          <View style={styles.safetySection}>
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerLabel}>Safety & Privacy</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Report Button */}
            <TouchableOpacity
              style={styles.safetyCard}
              activeOpacity={0.8}
              onPress={() => setShowReportModal(true)}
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

            {/* Block Button */}
            <TouchableOpacity
              style={[styles.safetyCard, styles.safetyCardRed]}
              activeOpacity={0.8}
              onPress={() => setShowBlockModal(true)}
            >
              <View style={styles.safetyCardLeft}>
                <View style={styles.safetyIconRed}>
                  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                    <Circle cx="12" cy="12" r="10" stroke="#DC2626" strokeWidth="2" />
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
          </View>
        </View>
      </ScrollView>

      {/* Floating Bottom Action Bar */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 16) + 8 },
        ]}
      >
        {isMatched ? (
          <View style={styles.matchedActionsRow}>
            <TouchableOpacity
              style={styles.backActionBtn}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.backActionText}>‹ Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.messageMatchBtn}
              activeOpacity={0.85}
              onPress={() =>
                navigation.navigate('ChatScreen', {
                  user: { ...user, _id: userId },
                })
              }
            >
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
                  stroke="#FFFFFF"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
              <Text style={styles.messageMatchText}>
                Message {user?.firstName || 'Match'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.passBtn}
              onPress={handlePass}
              activeOpacity={0.85}
            >
              <Text style={styles.passIcon}>✕</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.likeBtn, liked ? styles.likeBtnActive : null]}
              onPress={handleLike}
              disabled={liking || liked}
              activeOpacity={0.85}
            >
              {liking ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={styles.likeIcon}>{liked ? '❤️' : '🤍'}</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Report User Modal */}
      <ReportUserModal
        visible={showReportModal}
        targetUserId={userId}
        targetName={name}
        onClose={() => setShowReportModal(false)}
        onSuccess={() => {
          AppAlert.alert('Report Received', `Thank you for reporting ${name}. Our safety team will review it promptly.`);
        }}
      />

      {/* Block User Modal */}
      <BlockUserModal
        visible={showBlockModal}
        targetUserId={userId}
        targetName={name}
        onClose={() => setShowBlockModal(false)}
        onSuccess={() => {
          navigation.goBack();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  carouselContainer: {
    width: width,
    height: width * 1.25,
    position: 'relative',
    backgroundColor: '#0F172A',
  },
  carouselImage: {
    width: '100%',
    height: '100%',
  },
  dotsRow: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    gap: 6,
    zIndex: 20,
  },
  dot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  dotActive: {
    backgroundColor: '#FFFFFF',
  },
  touchLeft: {
    position: 'absolute',
    left: 0,
    top: 60,
    bottom: 0,
    width: '40%',
    zIndex: 10,
  },
  touchRight: {
    position: 'absolute',
    right: 0,
    top: 60,
    bottom: 0,
    width: '40%',
    zIndex: 10,
  },
  backBtn: {
    position: 'absolute',
    left: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  safetyHeaderBtn: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  detailsContainer: {
    padding: 20,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  nameText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
  },
  matchedBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: '#F3EBFF',
  },
  matchedBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#703DE2',
  },
  jobRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  jobText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  distanceText: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    fontWeight: '500',
  },
  section: {
    marginTop: 22,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 10,
  },
  bioText: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 22,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F3EBFF',
    borderWidth: 1,
    borderColor: 'rgba(111, 59, 206, 0.25)',
    gap: 6,
  },
  badgePillText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  pillIcon: {
    width: 14,
    height: 14,
    resizeMode: 'contain',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#F9F7FF',
    borderWidth: 1,
    borderColor: 'rgba(111, 59, 206, 0.2)',
  },
  chipText: {
    fontSize: 13,
    color: '#1E293B',
    fontWeight: '600',
  },
  promptCard: {
    backgroundColor: '#FAF7FF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EFE7FD',
  },
  promptQuestion: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  promptAnswer: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    lineHeight: 22,
  },
  galleryCol: {
    gap: 14,
  },
  galleryPhotoCard: {
    width: '100%',
    height: 380,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
  },
  galleryPhoto: {
    width: '100%',
    height: '100%',
  },
  safetySection: {
    marginTop: 26,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  safetyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF3C7',
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  safetyCardRed: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FECACA',
  },
  safetyCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  safetyIconAmber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyIconRed: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyTextWrapper: {
    flex: 1,
  },
  safetyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
  },
  safetyTitleRed: {
    fontSize: 13,
    fontWeight: '700',
    color: '#991B1B',
  },
  safetySub: {
    fontSize: 11,
    color: '#78350F',
    marginTop: 2,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 28,
  },
  passBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  passIcon: {
    fontSize: 22,
    color: '#EF4444',
    fontWeight: '800',
  },
  likeBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  likeBtnActive: {
    backgroundColor: '#F3EBFF',
    borderColor: colors.primary,
  },
  likeIcon: {
    fontSize: 24,
  },
  matchedActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 12,
  },
  backActionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: '#F1F5F9',
  },
  backActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  messageMatchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 26,
    elevation: 3,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  messageMatchText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
