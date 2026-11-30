import React, { useState, useEffect, useRef } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Path, Line, Polyline, Polygon } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { userService } from '../../services/userService';
import { buy, getPrices, BOOST_SKUS, PREMIUM_SKUS } from '../../services/billingService';
import { VerifiedBadge } from '../../components/VerifiedBadge';
import { LocationChangeModal } from '../../components/LocationChangeModal';
import { BoostCelebration } from '../../components/BoostCelebration';
import { DiscoveryFilterPopup } from '../../components/DiscoveryFilterPopup';
import { useDiscoveryFilterStore, defaultFilters } from '../../stores/discoveryFilterStore';
import { getFullMediaUrl, DEFAULT_AVATAR } from '../../config/env';

const settingIcon = require('../../assets/icons/setting.png');
const pencilIcon = require('../../assets/icons/pencil.png');
const thumbIcon = require('../../assets/icons/thumb.png');
const tickProfileIcon = require('../../assets/icons/tick-profile.png');

export const ProfilePreviewScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, updateUser } = useAuthStore();

  const [boosting, setBoosting] = useState(false);
  // Cheapest VIP plan (weekly) in the user's Play-country currency.
  const [vipFrom, setVipFrom] = useState('₹199');
  useEffect(() => {
    getPrices([PREMIUM_SKUS.weekly]).then((p) => p[PREMIUM_SKUS.weekly] && setVipFrom(p[PREMIUM_SKUS.weekly]));
  }, []);
  const [avatarError, setAvatarError] = useState(false);
  const [locationModalVisible, setLocationModalVisible] = useState(false);
  const [filtersVisible, setFiltersVisible] = useState(false);
  const storedFilters = useDiscoveryFilterStore((s) => s.filters);
  const setFilters = useDiscoveryFilterStore((s) => s.setFilters);

  useEffect(() => {
    const refreshProfile = async () => {
      try {
        const res = await userService.getCurrentUser();
        if (res?.user) {
          updateUser(res.user);
        }
      } catch {
        // ignore
      }
    };
    refreshProfile();
  }, [updateUser]);

  const rawPhoto = user?.profilePicture || user?.galleryImages?.[0]?.url;
  const primaryPhoto = rawPhoto
    ? getFullMediaUrl(rawPhoto)
    : DEFAULT_AVATAR;

  // A failed load must not stick once the real photo URL arrives (e.g. after profile refresh)
  useEffect(() => setAvatarError(false), [primaryPhoto]);

  const name =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    user?.name ||
    'User';

  const isVerified =
    user?.selfieStatus === 'approved' ||
    (Boolean(user?.isVerified) && !user?.selfieStatus);

  const isPremium = Boolean(
    user?.isPremium ||
    (user as any)?.subscriptionName === 'Premium' ||
    (user as any)?.isSuperPremium
  );

  // Profile strength calculation matching calculateProfileStrength
  const calculateStrength = () => {
    let score = 20; // base signup
    if (user?.profilePicture) score += 20;
    if (user?.galleryImages && user.galleryImages.length >= 2) score += 20;
    if (user?.bio && user.bio.length > 10) score += 15;
    if (user?.interests && user.interests.length >= 3) score += 15;
    if (isVerified) score += 10;
    return Math.min(score, 100);
  };

  const completionPercentage = calculateStrength();

  const boostCount = (user as any)?.boostCount || 0;
  const hasBoosts = boostCount > 0;
  // 40-min countdown driven by server's boostUntil
  const boostUntil = (user as any)?.boostUntil;
  const [now, setNow] = useState(Date.now());
  const remainingMs = boostUntil ? new Date(boostUntil).getTime() - now : 0;
  const isBoostActive = remainingMs > 0;
  const remainingSec = Math.max(0, Math.floor(remainingMs / 1000));
  const timerText = `${Math.floor(remainingSec / 60)}:${String(remainingSec % 60).padStart(2, '0')}`;
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    if (!isBoostActive) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isBoostActive]);

  const handleUseBoost = async () => {
    if (boosting || isBoostActive) return;
    setBoosting(true);
    try {
      const res = await userService.activateBoost();
      if (res?.success) {
        if (res?.user) updateUser(res.user);
        setNow(Date.now());
        setCelebrate(true);
      } else {
        showPremiumModal();
      }
    } catch {
      showPremiumModal();
    } finally {
      setBoosting(false);
    }
  };

  // Boost packs are Google Play one-time products; the alert doubles as the pack picker.
  const handleGetBoosts = async () => {
    const prices = await getPrices(Object.values(BOOST_SKUS));
    const pick = (count: 1 | 5) => async () => {
      setBoosting(true);
      const ok = await buy(BOOST_SKUS[count]);
      setBoosting(false);
      if (ok) AppAlert.alert('🚀 Boosts added!', `${count} Boost${count > 1 ? 's' : ''} added. Tap "Use Boost" to go live.`);
    };
    AppAlert.alert('Get Boosts', 'Get seen by more people in discovery.', [
      { text: 'Cancel', style: 'cancel' },
      { text: `1 Boost · ${prices[BOOST_SKUS[1]] || '₹199'}`, onPress: pick(1) },
      { text: `5 Boosts · ${prices[BOOST_SKUS[5]] || '₹399'}`, onPress: pick(5) },
    ]);
  };

  const showPremiumModal = () =>
    AppAlert.alert(
      'Out of Boosts 🚀',
      isPremium
        ? 'You have used your Boost. Buy more Boosts to get seen by more people.'
        : 'Go Premium to get a free Boost every week, unlimited likes & more.',
      [
        { text: 'Later', style: 'cancel' },
        { text: 'Buy Boosts', onPress: handleGetBoosts },
        // Already premium → no point offering Go Premium
        ...(isPremium ? [] : [{ text: 'Go Premium', onPress: () => navigation.navigate('Premium') }]),
      ]
    );

  // Boost just ran out while on this screen → premium modal if no credits left
  const wasActive = useRef(isBoostActive);
  useEffect(() => {
    if (wasActive.current && !isBoostActive && !hasBoosts) showPremiumModal();
    wasActive.current = isBoostActive;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBoostActive]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Clean Profile Heading with no bottom header card/shadow */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
        <TouchableOpacity
          style={styles.preferencesBtn}
          onPress={() => setFiltersVisible(true)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.7}
        >
          <Text style={styles.preferencesText}>Preferences</Text>
        </TouchableOpacity>
      </View>
      <DiscoveryFilterPopup
        visible={filtersVisible}
        onClose={() => setFiltersVisible(false)}
        initialFilters={storedFilters ?? defaultFilters(user?.interestedIn as any)}
        onApply={setFilters}
        isPremium={isPremium}
        onUnlockPremium={() => {
          setFiltersVisible(false);
          navigation.navigate('Premium');
        }}
      />
      <LocationChangeModal
        visible={locationModalVisible}
        onClose={() => setLocationModalVisible(false)}
      />
      <BoostCelebration visible={celebrate} onDone={() => setCelebrate(false)} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.fixedContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Avatar Section */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarWrapper}>
            {/* Gradient Outer Ring */}
            <View style={styles.avatarRing}>
              <View style={styles.avatarInner}>
                <Image
                  source={{
                    uri: avatarError
                      ? DEFAULT_AVATAR
                      : primaryPhoto,
                  }}
                  style={styles.avatarImg}
                  onError={() => setAvatarError(true)}
                  resizeMode="cover"
                />
              </View>
            </View>

            {/* Edit Pencil Button */}
            <TouchableOpacity
              style={styles.pencilBtn}
              onPress={() => navigation.navigate('EditProfile')}
              activeOpacity={0.8}
            >
              <Image source={pencilIcon} style={styles.pencilIcon} resizeMode="contain" />
            </TouchableOpacity>

            {/* Percentage Badge */}
            <View style={styles.percentageBadge}>
              <Text style={styles.percentageText}>{completionPercentage}%</Text>
            </View>
          </View>

          {/* User Name & Verified Badge */}
          <View style={styles.nameRow}>
            <Text style={styles.userNameText}>{name}</Text>
            {isVerified && <VerifiedBadge size={20} />}
          </View>

          {/* Premium Pill Banner */}
          <View style={styles.premiumBannerRow}>
            <View style={styles.bannerLine} />
            <TouchableOpacity
              style={[styles.premiumPillBtn, isPremium && styles.locationPillBtn]}
              onPress={() =>
                isPremium ? setLocationModalVisible(true) : navigation.navigate('Premium')
              }
              activeOpacity={0.85}
            >
              <Text style={styles.premiumPillText}>
                {isPremium ? (
                  <Text style={styles.locationPillText}>Change location</Text>
                ) : (
                  <>
                    Unlock All{' '}
                    <Text style={styles.premiumPillHighlight}>Premium</Text> Features
                  </>
                )}
              </Text>
              {isPremium ? (
                <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 22s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12z"
                    stroke="#6F3BCE"
                    strokeWidth={2.2}
                    strokeLinejoin="round"
                  />
                  <Path d="M12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" fill="#6F3BCE" />
                </Svg>
              ) : (
                <Image
                  source={tickProfileIcon}
                  style={styles.tickProfileIcon}
                  resizeMode="contain"
                />
              )}
            </TouchableOpacity>
            <View style={styles.bannerLine} />
          </View>
        </View>

        {/* Quick Action Cards: Boost */}
        <View style={styles.quickActionSection}>
          <TouchableOpacity
            style={styles.boostCard}
            onPress={hasBoosts ? handleUseBoost : showPremiumModal}
            activeOpacity={0.85}
            disabled={boosting || isBoostActive}
          >
            <View style={styles.boostCardLeft}>
              <View style={styles.thumbCircle}>
                <Image source={thumbIcon} style={styles.thumbIcon} resizeMode="contain" />
              </View>
              <View style={styles.boostInfo}>
                <Text style={styles.boostTitle}>Boost</Text>
                <Text style={styles.boostSubtitle}>
                  {isBoostActive
                    ? '🚀 Boost active'
                    : hasBoosts
                    ? `${boostCount} Boost${boostCount > 1 ? 's' : ''} available`
                    : '0 Boosts available • Tap to Get'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.boostCtaBtn, isBoostActive && styles.boostCtaUsed]}
              onPress={hasBoosts ? handleUseBoost : showPremiumModal}
              activeOpacity={0.85}
              disabled={boosting || isBoostActive}
            >
              {boosting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.boostCtaText}>
                  {isBoostActive ? timerText : hasBoosts ? 'Use Boost' : 'Tap Boost'}
                </Text>
              )}
            </TouchableOpacity>
          </TouchableOpacity>
        </View>

        {/* Premium Offer Card matching PremiumOfferCard */}
        <View style={styles.premiumOfferSection}>
          <View style={styles.offerHeaderRow}>
            <Text style={styles.offerSectionTitle}>Our Premium offer</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate(isPremium ? 'Membership' : 'Premium')}
              activeOpacity={0.7}
            >
              <Text style={styles.viewPlansText}>
                {isPremium ? 'View Perks' : 'View all plans →'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.premiumGradientCard}>
            {/* Header row with VIP badge & price */}
            <View style={styles.cardTopRow}>
              <View style={styles.vipBadge}>
                <Svg width={13} height={13} viewBox="0 0 24 24" fill="#FBBF24">
                  <Path d="M12 2l2.4 7.2h7.6l-6 4.8 2.4 7.2-6.4-4.8-6.4 4.8 2.4-7.2-6-4.8h7.6z" />
                </Svg>
                <Text style={styles.vipBadgeText}>
                  {isPremium ? 'Active Member' : 'VIP Membership'}
                </Text>
              </View>

              <View style={styles.pricePill}>
                <Text style={styles.pricePillText}>
                  {isPremium ? 'VIP Active' : `From ${vipFrom}`}
                </Text>
              </View>
            </View>

            {/* Main Title & Subtitle */}
            <View style={styles.cardMiddle}>
              <Text style={styles.cardHeading}>
                {isPremium ? 'Enjoying Premium Perks' : 'Supercharge Your Dating Life'}
              </Text>
              <Text style={styles.cardDesc}>
                {isPremium
                  ? 'You have full access to all exclusive VIP features and boost perks.'
                  : 'Get 5x more matches, see who likes you & unlock unlimited connections.'}
              </Text>
            </View>

            {/* Feature Highlights Grid */}
            <View style={styles.featuresGrid}>
              <View style={styles.featureItem}>
                <Text style={styles.featureEmoji}>💖</Text>
                <Text style={styles.featureText} numberOfLines={2}>
                  Unlimited Likes
                </Text>
              </View>
              <View style={styles.featureItem}>
                <Text style={styles.featureEmoji}>👀</Text>
                <Text style={styles.featureText} numberOfLines={2}>
                  See Who Likes You
                </Text>
              </View>
              <View style={styles.featureItem}>
                <Text style={styles.featureEmoji}>⚡</Text>
                <Text style={styles.featureText} numberOfLines={2}>
                  1 Free Boost
                </Text>
              </View>
            </View>

            {/* Upgrade / Manage Button */}
            <TouchableOpacity
              style={styles.upgradeBtn}
              onPress={() => navigation.navigate(isPremium ? 'Membership' : 'Premium')}
              activeOpacity={0.85}
            >
              <Text style={styles.upgradeBtnText}>
                {isPremium ? 'Manage Membership' : 'Upgrade to Premium'}
              </Text>
              <Svg
                width={15}
                height={15}
                viewBox="0 0 24 24"
                fill="none"
                stroke="#703DE2"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <Line x1="5" y1="12" x2="19" y2="12" />
                <Polyline points="12 5 19 12 12 19" />
              </Svg>
            </TouchableOpacity>
          </View>
        </View>

        {/* Settings Card Option Below Premium Card */}
        <View style={styles.settingsSection}>
          <TouchableOpacity
            style={styles.settingsCard}
            onPress={() => navigation.navigate('Settings')}
            activeOpacity={0.85}
          >
            <View style={styles.settingsCardLeft}>
              <View style={styles.settingsIconCircle}>
                <Image source={settingIcon} style={styles.settingsIcon} resizeMode="contain" />
              </View>
              <View>
                <Text style={styles.settingsTitle}>Settings</Text>
                <Text style={styles.settingsSubtitle}>Account, privacy & preferences</Text>
              </View>
            </View>

            <Svg
              width={18}
              height={18}
              viewBox="0 0 24 24"
              fill="none"
              stroke="#94A3B8"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Polyline points="9 18 15 12 9 6" />
            </Svg>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FCFCFC',
  },
  header: {
    height: 48,
    backgroundColor: '#FCFCFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.2,
  },
  fixedContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  preferencesBtn: {
    position: 'absolute',
    right: 16,
    top: 14,
  },
  preferencesText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6F3BCE',
  },
  avatarSection: {
    alignItems: 'center',
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatarRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    padding: 3,
    backgroundColor: '#733FE0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#733FE0',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: 45,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#F3EAFF',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  pencilBtn: {
    position: 'absolute',
    top: 0,
    right: -4,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#733FE0',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  pencilIcon: {
    width: 14,
    height: 14,
    tintColor: '#FFFFFF',
  },
  percentageBadge: {
    position: 'absolute',
    bottom: -6,
    alignSelf: 'center',
    backgroundColor: '#733FE0',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  percentageText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  userNameText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: -0.2,
  },
  premiumBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    gap: 8,
    width: '100%',
  },
  bannerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#F3F4F6',
  },
  premiumPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFF6F3',
    borderWidth: 1,
    borderColor: '#FFE8DF',
  },
  locationPillBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DCCBF5',
  },
  locationPillText: {
    color: '#6F3BCE',
    fontWeight: '800',
  },
  premiumPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#111827',
  },
  premiumPillHighlight: {
    color: '#FF6B4A',
    fontWeight: '800',
  },
  tickProfileIcon: {
    width: 18,
    height: 18,
  },
  quickActionSection: {
    marginTop: 16,
    marginBottom: 16,
  },
  boostCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F3EEFB',
    borderWidth: 1,
    borderColor: '#DCCBF5',
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  boostCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  thumbCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E4D8F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbIcon: {
    width: 18,
    height: 18,
    tintColor: '#6F3BCE',
  },
  boostInfo: {
    flex: 1,
  },
  boostTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
  },
  boostSubtitle: {
    fontSize: 11,
    color: '#6F3BCE',
    fontWeight: '600',
    marginTop: 2,
  },
  boostCtaBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#703DE2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boostCtaUsed: {
    backgroundColor: '#B794F4',
  },
  boostCtaText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  premiumOfferSection: {
    marginTop: 4,
  },
  offerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  offerSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  viewPlansText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#733FE0',
  },
  premiumGradientCard: {
    backgroundColor: '#7C3AED',
    borderRadius: 24,
    padding: 18,
    shadowColor: '#5B21B6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  vipBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  vipBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  pricePill: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  pricePillText: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 11,
    fontWeight: '600',
  },
  cardMiddle: {
    marginBottom: 14,
  },
  cardHeading: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  cardDesc: {
    color: 'rgba(243, 232, 255, 0.9)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
    lineHeight: 18,
  },
  featuresGrid: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 16,
  },
  featureItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  featureEmoji: {
    fontSize: 13,
  },
  featureText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  upgradeBtn: {
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  upgradeBtnText: {
    color: '#703DE2',
    fontSize: 13.5,
    fontWeight: '800',
  },
  settingsSection: {
    marginTop: 16,
  },
  settingsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  settingsCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingsIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F4EFFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsIcon: {
    width: 20,
    height: 20,
  },
  settingsTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  settingsSubtitle: {
    fontSize: 11.5,
    color: '#6B7280',
    fontWeight: '500',
    marginTop: 2,
  },
});
