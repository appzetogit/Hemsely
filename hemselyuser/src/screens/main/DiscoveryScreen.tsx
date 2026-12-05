import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Geolocation from '@react-native-community/geolocation';
import Svg, { Path, Line, Circle } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import FastImage from '@d11/react-native-fast-image';
import { DiscoveryProfileCard, getProfilePhotos } from '../../components/DiscoveryProfileCard';
import { DiscoveryFilterPopup } from '../../components/DiscoveryFilterPopup';
import { DiscoveryMatchPopup } from '../../components/DiscoveryMatchPopup';
import { geocode } from '../../components/LocationChangeModal';
import { matchService } from '../../services/matchService';
import { userService } from '../../services/userService';
import { useAuthStore } from '../../stores/authStore';
import { socketService } from '../../services/socketService';
import { UserProfile } from '../../types';
import { useDiscoveryFilterStore, defaultFilters, onboardingInterest, DEFAULT_FILTERS } from '../../stores/discoveryFilterStore';

export const DiscoveryScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, updateUser } = useAuthStore();

  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // Filters State
  const [filtersVisible, setFiltersVisible] = useState(false);
  const defaultInterest = onboardingInterest(user?.interestedIn as any);
  const storedFilters = useDiscoveryFilterStore((s) => s.filters);
  const setFilters = useDiscoveryFilterStore((s) => s.setFilters);
  const filters = useMemo(
    () => storedFilters ?? defaultFilters(user?.interestedIn as any),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [storedFilters, defaultInterest]
  );

  // Match Popup State
  const [matchedUser, setMatchedUser] = useState<UserProfile | null>(null);
  const [matchPopupVisible, setMatchPopupVisible] = useState(false);

  // Fetch Profiles from Backend API
  const fetchProfiles = useCallback(
    async (pageToLoad: number, activeFilters: any, reset: boolean = false) => {
      try {
        if (reset) setLoading(true);

        const response = await matchService.getDiscoveryFeed({
          page: pageToLoad,
          limit: 15,
          // Always send it (incl. 'both') — omitted, the server falls back to the onboarding choice
          gender: activeFilters.interestedIn?.toLowerCase(),
          distanceKm: activeFilters.distanceKm,
          minAge: activeFilters.minAge,
          maxAge: activeFilters.maxAge,
          relationshipGoal: activeFilters.relationshipGoal,
          drinkingStatus: activeFilters.drinkingStatus,
        });

        setLoadError(false);
        if (response && response.users) {
          const newUsers: UserProfile[] = response.users;
          if (reset) {
            setProfiles(newUsers);
          } else {
            setProfiles((prev) => [...prev, ...newUsers]);
          }
          setHasMore(newUsers.length >= 15);
        }
      } catch (err: any) {
        console.warn('[Discovery Fetch Error]:', err.message);
        // Don't show "Not enough people" when the server just wasn't reachable
        if (reset) setLoadError(true);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Refetch when the user's location changes (e.g. premium location change) so distances update
  const locationKey = user?.location?.coordinates?.coordinates?.join(',');
  useEffect(() => {
    setPage(1);
    fetchProfiles(1, filters, true);
  }, [fetchProfiles, filters, locationKey]);

  // Auto-sync real device GPS coordinates to backend for live distance calculation
  useEffect(() => {
    try {
      Geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude, longitude } = pos.coords;
          if (!latitude || !longitude) return;
          // Resolve the live city too, so profile shows where the user actually is
          const place = await geocode(`latlng=${latitude},${longitude}`).then((p) => p[0]).catch(() => undefined);
          userService.updateProfile({
            location: {
              coordinates: { type: 'Point', coordinates: [longitude, latitude] },
              ...(place && { address: place.address, city: place.city, state: place.state }),
            } as any,
          })
            .then((res) => res?.user && updateUser(res.user))
            .catch(() => {});
        },
        () => {},
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
      );
    } catch {}
  }, []);

  // Socket listener for real-time match notifications
  useEffect(() => {
    const unsub = socketService.on('new_match', (data: any) => {
      if (data?.matchedUser) {
        setMatchedUser(data.matchedUser);
        setMatchPopupVisible(true);
      }
    });
    return () => {
      unsub();
    };
  }, []);

  const checkPrefetch = () => {
    if (profiles.length <= 4 && hasMore && !loading) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchProfiles(nextPage, filters, false);
    }
  };

  const handleSwipeLeft = async (targetUser: UserProfile) => {
    const targetId = targetUser._id || targetUser.id || '';
    setProfiles((prev) => prev.filter((p) => (p._id || p.id) !== targetId));

    try {
      if (targetId) await matchService.passUser(targetId);
    } catch {
      // ignore
    }
    checkPrefetch();
  };

  const handleSwipeRight = async (targetUser: UserProfile) => {
    const targetId = targetUser._id || targetUser.id || '';
    setProfiles((prev) => prev.filter((p) => (p._id || p.id) !== targetId));

    try {
      if (targetId) {
        const res = await matchService.likeUser(targetId);
        if (res?.isMatched || res?.isMatch) {
          setMatchedUser(targetUser);
          setMatchPopupVisible(true);
        }
      }
    } catch (err: any) {
      if (err?.status === 429 || err?.data?.message?.toLowerCase()?.includes('limit')) {
        AppAlert.alert(
          'Daily Limit Reached',
          err?.data?.message || "You've reached your daily like limit. Upgrade to Premium for unlimited likes!",
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Upgrade to Premium', onPress: () => navigation.navigate('Premium') },
          ]
        );
      }
    }
    checkPrefetch();
  };

  const handlePassCurrent = () => {
    if (profiles.length > 0) {
      handleSwipeLeft(profiles[0]);
    }
  };

  const handleLikeCurrent = () => {
    if (profiles.length > 0) {
      handleSwipeRight(profiles[0]);
    }
  };

  const handleReport = (targetUser: UserProfile) => {
    const targetId = targetUser._id || targetUser.id;
    AppAlert.alert(
      'Report Profile',
      `Are you sure you want to report ${targetUser.name || 'this user'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Report',
          style: 'destructive',
          onPress: async () => {
            try {
              if (targetId) {
                await userService.reportUser(targetId, 'Inappropriate behavior or content');
              }
              setProfiles((prev) => prev.filter((p) => (p._id || p.id) !== targetId));
              AppAlert.alert('Report Submitted', 'Thank you for helping keep our community safe.');
            } catch {
              setProfiles((prev) => prev.filter((p) => (p._id || p.id) !== targetId));
            }
          },
        },
      ]
    );
  };

  const hasActiveFilter =
    filters.interestedIn !== defaultInterest ||
    filters.distanceKm !== DEFAULT_FILTERS.distanceKm ||
    filters.minAge !== 18 ||
    filters.maxAge !== 60 ||
    Boolean(filters.relationshipGoal) ||
    Boolean(filters.drinkingStatus);

  const currentProfile = profiles[0];

  // Download the current + next 3 profiles' photos ahead of time so swipes show instantly
  useEffect(() => {
    const uris = profiles.slice(0, 4).flatMap(getProfilePhotos);
    if (uris.length) FastImage.preload(uris.map((uri) => ({ uri })));
  }, [profiles]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {loading && profiles.length === 0 ? (
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color="#6F3BCE" />
          <Text style={styles.loadingText}>Finding people near you...</Text>
        </View>
      ) : profiles.length === 0 ? (
        /* Empty State */
        <View style={styles.emptyWrapper}>
          <View style={styles.emptyHeader}>
            <TouchableOpacity
              style={styles.emptyFilterBtn}
              onPress={() => setFiltersVisible(true)}
              activeOpacity={0.7}
            >
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                <Path d="M7 3V21M17 3V21" stroke="#6F3BCE" strokeWidth="2.8" strokeLinecap="round" />
                <Circle cx="7" cy="8" r="3" fill="#6F3BCE" />
                <Circle cx="17" cy="16" r="3" fill="#6F3BCE" />
              </Svg>
              {hasActiveFilter && <View style={styles.emptyFilterDot} />}
            </TouchableOpacity>
          </View>
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyHeading}>
              {loadError
                ? "Couldn't connect. Check your internet and try again."
                : 'Not enough people in your area right now'}
            </Text>
            <TouchableOpacity
              style={styles.resetFilterBtn}
              onPress={() => (loadError ? fetchProfiles(1, filters, true) : setFiltersVisible(true))}
              activeOpacity={0.85}
            >
              <Text style={styles.resetFilterText}>{loadError ? 'Try again' : 'Reset filters'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        /* Scrollable Profile Feed matching DiscoveryPage.jsx */
        <View style={styles.feedWrapper}>
          <ScrollView
            style={styles.scrollFeed}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <DiscoveryProfileCard
              key={currentProfile._id || currentProfile.id}
              user={currentProfile}
              onSwipeLeft={handleSwipeLeft}
              onSwipeRight={handleSwipeRight}
              onFilterClick={() => setFiltersVisible(true)}
              hasActiveFilter={hasActiveFilter}
              onReport={handleReport}
            />
          </ScrollView>

          {/* Sticky Floating Action Buttons: Cross & Heart */}
          <View style={styles.floatingActions}>
            {/* Cross Button: 64x64 white circular button with Purple cross (#9E32ED) */}
            <TouchableOpacity
              style={styles.actionCircleBtn}
              onPress={handlePassCurrent}
              activeOpacity={0.85}
            >
              <Svg
                width={26}
                height={26}
                viewBox="0 0 24 24"
                fill="none"
                stroke="#9E32ED"
                strokeWidth={3.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <Line x1="18" y1="6" x2="6" y2="18" />
                <Line x1="6" y1="6" x2="18" y2="18" />
              </Svg>
            </TouchableOpacity>

            {/* Heart Button: 64x64 white circular button with Red heart (#FF6464) */}
            <TouchableOpacity
              style={styles.actionCircleBtn}
              onPress={handleLikeCurrent}
              activeOpacity={0.85}
            >
              <Svg width={30} height={30} viewBox="0 0 24 24" fill="#FF6464">
                <Path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </Svg>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Filter Bottom Sheet Popup */}
      <DiscoveryFilterPopup
        visible={filtersVisible}
        onClose={() => setFiltersVisible(false)}
        initialFilters={filters}
        onApply={(newFilters) => {
          setFilters(newFilters); // store change triggers the refetch effect
        }}
        isPremium={Boolean(user?.isPremium)}
        onUnlockPremium={() => {
          setFiltersVisible(false);
          navigation.navigate('Premium');
        }}
      />

      {/* Mutual Match Celebration Popup */}
      <DiscoveryMatchPopup
        visible={matchPopupVisible}
        onClose={() => setMatchPopupVisible(false)}
        currentUser={user}
        matchedUser={matchedUser}
        onSayHello={(matched) => {
          setMatchPopupVisible(false);
          navigation.navigate('ChatScreen', { user: matched });
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FCFCFC',
  },
  feedWrapper: {
    flex: 1,
    position: 'relative',
  },
  scrollFeed: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 10,
    paddingBottom: 110,
    paddingHorizontal: 16,
  },
  centerLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#888888',
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 16,
  },
  emptyWrapper: {
    flex: 1,
  },
  emptyHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  emptyFilterBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyFilterDot: {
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
  emptyHeading: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
    lineHeight: 28,
    maxWidth: 280,
  },
  resetFilterBtn: {
    marginTop: 8,
    paddingVertical: 14,
    paddingHorizontal: 36,
    borderRadius: 80,
    backgroundColor: '#6F3BCE',
    shadowColor: '#6F3BCE',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 4,
  },
  resetFilterText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  floatingActions: {
    position: 'absolute',
    bottom: 24,
    left: 24,
    right: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    pointerEvents: 'box-none',
    zIndex: 40,
  },
  actionCircleBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
  },
});
