import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  RefreshControl,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Path, Rect } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { matchService } from '../../services/matchService';
import { useAuthStore } from '../../stores/authStore';
import { getFullMediaUrl, DEFAULT_AVATAR } from '../../config/env';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_GAP = 12;
const CARD_WIDTH = (SCREEN_WIDTH - 32 - GRID_GAP) / 2;

// Non-premium teaser: blurred placeholders only, no fake people
const BLURRED_PLACEHOLDERS = Array.from({ length: 6 }, (_, i) => ({
  id: `b${i}`,
  name: 'Someone',
  age: '',
  photo: DEFAULT_AVATAR,
}));

interface LikeCardProps {
  person: any;
  isBlurred?: boolean;
  onPress?: () => void;
}

const LikeCard: React.FC<LikeCardProps> = ({ person, isBlurred, onPress }) => (
  <TouchableOpacity
    style={[styles.likeCard, isBlurred ? styles.blurredLikeCard : null]}
    onPress={onPress}
    disabled={isBlurred}
    activeOpacity={0.85}
  >
    <Image
      source={{ uri: person.photo }}
      style={[styles.cardImg, isBlurred ? styles.blurredImg : null]}
      resizeMode="cover"
      blurRadius={isBlurred ? (Platform.OS === 'android' ? 35 : 25) : 0}
    />

    {/* Dark black tint overlay on blurred card for deep black bokeh look */}
    {isBlurred && <View style={styles.cardDarkTint} />}

    {/* Gradient bottom shadow */}
    <View style={styles.cardGradient} />

    {/* Person Details */}
    <View style={styles.cardInfo}>
      <Text style={styles.cardName} numberOfLines={1}>
        {person.name}{person.age ? `, ${person.age}` : ''}
      </Text>
      <Text style={styles.cardSubtitle}>Liked you</Text>
    </View>

    {/* White Heart Bottom Right */}
    <View style={styles.cardHeart}>
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="#FFFFFF">
        <Path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </Svg>
    </View>
  </TouchableOpacity>
);

export const LikesYouScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuthStore();
  const isPremium = Boolean(
    user?.isPremium ||
    (user as any)?.subscriptionName === 'Premium' ||
    (user as any)?.isSuperPremium
  );

  const [likesData, setLikesData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchLikes = useCallback(async () => {
    try {
      if (isPremium) {
        const response = await matchService.getLikesReceived();
        if (response && response.likes) {
          const formatted = response.likes
            .filter((item: any) => item.likedBy)
            .map((item: any) => {
              const u = item.likedBy;
              const rawPhoto = u.profilePicture || u.galleryImages?.[0]?.url;
              return {
                id: u._id || u.id,
                name: u.firstName || u.name || 'User',
                age: u.age || '',
                photo: rawPhoto
                  ? getFullMediaUrl(rawPhoto)
                  : DEFAULT_AVATAR,
                rawUser: u,
              };
            });
          setLikesData(formatted);
        }
      }
    } catch (err: any) {
      console.warn('[Fetch Likes Error]:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isPremium]);

  useEffect(() => {
    fetchLikes();
  }, [fetchLikes]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchLikes();
  };

  const handleOpenProfile = (person: any) => {
    if (person.rawUser) {
      navigation.navigate('ProfileDetail', {
        userId: person.id,
        user: person.rawUser,
      });
    }
  };

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: isPremium ? '#FCFCFC' : '#000000' },
      ]}
      edges={['top', 'left', 'right']}
    >
      {/* Header - Only in Premium */}
      {isPremium ? (
        <View style={styles.headerPremium}>
          <Text style={styles.headerTitle}>Likes</Text>
        </View>
      ) : null}

      {isPremium ? (
        /* Premium View with scrollable feed of real likes */
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: 16, paddingTop: 16 },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#733FE0']}
            />
          }
        >
          <View style={styles.subtitleRow}>
            <Text style={styles.subtitleText}>
              {likesData.length}{' '}
              {likesData.length === 1 ? 'person likes' : 'people like'} you
            </Text>
          </View>

          {likesData.length > 0 ? (
            <View style={styles.grid}>
              {likesData.map((person) => (
                <LikeCard
                  key={person.id}
                  person={person}
                  onPress={() => handleOpenProfile(person)}
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>No likes yet</Text>
              <Text style={styles.emptySubtitle}>
                Keep swiping and keep your profile updated to get more likes!
              </Text>
            </View>
          )}
        </ScrollView>
      ) : (
        /* Non-Premium Locked View with Deep Black Blurred Background */
        <View style={styles.lockedContainer}>
          {/* Blurred Cards Grid in Background */}
          <View style={styles.grid}>
            {BLURRED_PLACEHOLDERS.map((person) => (
              <LikeCard key={person.id} person={person} isBlurred />
            ))}
          </View>

          {/* Deep Black Blur Overlay with Lock and CTA */}
          <View style={styles.blackBlurOverlay}>
            <View style={styles.lockIconCircle}>
              <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
                <Rect
                  x="3"
                  y="11"
                  width="18"
                  height="11"
                  rx="2"
                  ry="2"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <Path
                  d="M7 11V7a5 5 0 0110 0v4"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>

            <Text style={styles.lockHeading}>
              Upgrade to see who likes you
            </Text>

            <TouchableOpacity
              style={styles.unlockBtn}
              onPress={() => navigation.navigate('Premium')}
              activeOpacity={0.85}
            >
              <Text style={styles.unlockBtnText}>Unlock Likes</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerPremium: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FCFCFC',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 90,
  },
  subtitleRow: {
    marginBottom: 16,
  },
  subtitleText: {
    fontSize: 18,
    fontWeight: '500',
    color: '#000000',
    opacity: 0.8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  likeCard: {
    width: CARD_WIDTH,
    aspectRatio: 0.86,
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#1E293B',
  },
  blurredLikeCard: {
    backgroundColor: '#050508',
  },
  cardImg: {
    width: '100%',
    height: '100%',
  },
  blurredImg: {
    opacity: 0.45,
    transform: [{ scale: 1.15 }],
  },
  cardDarkTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  cardGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  cardInfo: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    right: 36,
    opacity: 0.35,
  },
  cardName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#FFFFFF',
    opacity: 0.9,
    marginTop: 2,
  },
  cardHeart: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    opacity: 0.35,
  },
  lockedContainer: {
    flex: 1,
    position: 'relative',
    paddingHorizontal: 16,
    paddingTop: 16,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  blackBlurOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    zIndex: 20,
  },
  lockIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  lockHeading: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 32,
    maxWidth: 250,
    marginBottom: 26,
    letterSpacing: -0.3,
  },
  unlockBtn: {
    paddingVertical: 14,
    paddingHorizontal: 38,
    borderRadius: 30,
    backgroundColor: '#733FE0',
    shadowColor: '#733FE0',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 8,
  },
  unlockBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
});
