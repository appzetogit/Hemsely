import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { getFullMediaUrl, DEFAULT_AVATAR } from '../../config/env';

const { width } = Dimensions.get('window');

type MatchSuccessRouteProp = RouteProp<RootStackParamList, 'MatchSuccess'>;

export const MatchSuccessScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<MatchSuccessRouteProp>();
  const insets = useSafeAreaInsets();
  const { user: currentUser } = useAuthStore();

  const matchedUser = (route.params as any)?.matchedUser || (route.params as any)?.user;

  const currentUserName =
    currentUser?.name ||
    currentUser?.firstName ||
    'You';

  const matchedUserName =
    matchedUser?.name ||
    matchedUser?.firstName ||
    'Match';

  const rawMyPhoto = currentUser?.profilePicture || currentUser?.galleryImages?.[0]?.url;
  const myPhoto = rawMyPhoto
    ? getFullMediaUrl(rawMyPhoto)
    : DEFAULT_AVATAR;

  const rawOtherPhoto = matchedUser?.profilePicture || matchedUser?.galleryImages?.[0]?.url;
  const otherPhoto = rawOtherPhoto
    ? getFullMediaUrl(rawOtherPhoto)
    : DEFAULT_AVATAR;

  const handleSayHello = () => {
    if (matchedUser) {
      navigation.replace('ChatScreen', { user: matchedUser, userId: matchedUser.id || matchedUser._id });
    } else {
      if (navigation.canGoBack()) navigation.goBack();
      else navigation.navigate('MainTabs');
    }
  };

  const handleKeepSwiping = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MainTabs');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Space */}
      <View style={styles.topSpace} />

      {/* Overlapping Tilted Cards Container */}
      <View style={styles.cardsContainer}>
        {/* Back Top Right Card (Matched User) - Tilted 13 deg */}
        <View style={styles.cardBack}>
          <Image source={{ uri: otherPhoto }} style={styles.cardImage} />
          {/* Floating Heart Badge */}
          <View style={styles.heartBadgeTopLeft}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="#FF5E7E">
              <Path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </Svg>
          </View>
        </View>

        {/* Front Bottom Left Card (Current User) - Tilted -13 deg */}
        <View style={styles.cardFront}>
          <Image source={{ uri: myPhoto }} style={styles.cardImage} />
          {/* Floating Heart Badge */}
          <View style={styles.heartBadgeBottomLeft}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="#FF5E7E">
              <Path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </Svg>
          </View>
        </View>
      </View>

      {/* Content & Action Buttons */}
      <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <Text style={styles.title} numberOfLines={1}>
          It’s a match, {currentUserName.split(' ')[0]}!
        </Text>
        <Text style={styles.subtitle}>
          Start a conversation now with each other
        </Text>

        {/* Say Hello Button */}
        <TouchableOpacity
          style={styles.sayHelloBtn}
          onPress={handleSayHello}
          activeOpacity={0.85}
        >
          <Text style={styles.sayHelloText}>Say hello</Text>
        </TouchableOpacity>

        {/* Keep Swiping Button */}
        <TouchableOpacity
          style={styles.keepSwipingBtn}
          onPress={handleKeepSwiping}
          activeOpacity={0.85}
        >
          <Text style={styles.keepSwipingText}>Keep swiping</Text>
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
  topSpace: {
    paddingTop: 16,
  },
  cardsContainer: {
    width: 280,
    height: 340,
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    marginVertical: 'auto',
  },
  cardBack: {
    position: 'absolute',
    right: 8,
    top: 10,
    width: 170,
    height: 235,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    transform: [{ rotate: '13deg' }],
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
    backgroundColor: '#F3F4F6',
  },
  cardFront: {
    position: 'absolute',
    left: 8,
    bottom: 20,
    width: 170,
    height: 235,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    transform: [{ rotate: '-13deg' }],
    zIndex: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 12,
    backgroundColor: '#F3F4F6',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  heartBadgeTopLeft: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
    zIndex: 30,
  },
  heartBadgeBottomLeft: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
    zIndex: 30,
  },
  bottomContainer: {
    paddingHorizontal: 24,
    alignItems: 'center',
    width: '100%',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#6E36E4',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333333',
    textAlign: 'center',
    marginBottom: 28,
  },
  sayHelloBtn: {
    width: '100%',
    height: 54,
    borderRadius: 27,
    backgroundColor: '#6E36E4',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6E36E4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 12,
  },
  sayHelloText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  keepSwipingBtn: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F3EAFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepSwipingText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#6E36E4',
  },
});
