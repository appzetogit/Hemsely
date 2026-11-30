import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UserProfile } from '../types';
import { colors } from '../theme/colors';
import { getFullMediaUrl, DEFAULT_AVATAR } from '../config/env';

interface MatchPopupProps {
  visible: boolean;
  onClose: () => void;
  onSayHello: (user: UserProfile) => void;
  currentUser: UserProfile | null;
  matchedUser: UserProfile | null;
}

const photoOf = (u: UserProfile | null) => {
  const raw = u?.profilePicture || u?.galleryImages?.[0]?.url;
  return raw ? getFullMediaUrl(raw) : DEFAULT_AVATAR;
};

export const DiscoveryMatchPopup: React.FC<MatchPopupProps> = ({
  visible,
  onClose,
  onSayHello,
  currentUser,
  matchedUser,
}) => {
  const insets = useSafeAreaInsets();
  if (!matchedUser) return null;

  const myFirstName = currentUser?.firstName || currentUser?.name?.split(' ')[0] || '';

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        {/* Tilted photo cards */}
        <View style={styles.photos}>
          <View style={[styles.photoCard, styles.backCard]}>
            <Image source={{ uri: photoOf(matchedUser) }} style={styles.photoImg} />
          </View>
          <View style={[styles.heartBadge, styles.backHeart]}>
            <Text style={styles.heart}>❤️</Text>
          </View>

          <View style={[styles.photoCard, styles.frontCard]}>
            <Image source={{ uri: photoOf(currentUser) }} style={styles.photoImg} />
          </View>
          <View style={[styles.heartBadge, styles.frontHeart]}>
            <Text style={styles.heart}>❤️</Text>
          </View>
        </View>

        <Text style={styles.title}>
          It's a match{myFirstName ? `, ${myFirstName}` : ''}!
        </Text>
        <Text style={styles.subtitle}>Start a conversation now with each other</Text>

        <View style={styles.buttons}>
          <TouchableOpacity style={styles.sayHelloBtn} onPress={() => onSayHello(matchedUser)} activeOpacity={0.85}>
            <Text style={styles.sayHelloText}>Say hello</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.keepSwipingBtn} onPress={onClose} activeOpacity={0.85}>
            <Text style={styles.keepSwipingText}>Keep swiping</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const CARD_W = 170;
const CARD_H = 240;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photos: {
    width: 300,
    height: 400,
    marginBottom: 24,
  },
  photoCard: {
    position: 'absolute',
    width: CARD_W,
    height: CARD_H,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#F3EBFF',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  backCard: {
    top: 10,
    right: 10,
    transform: [{ rotate: '10deg' }],
  },
  frontCard: {
    bottom: 20,
    left: 10,
    transform: [{ rotate: '-10deg' }],
  },
  photoImg: { width: '100%', height: '100%' },
  heartBadge: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  backHeart: { top: -8, right: CARD_W - 24 },
  frontHeart: { bottom: 0, left: 0 },
  heart: { fontSize: 24 },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.primary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#1E293B',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 32,
  },
  buttons: { width: '100%', gap: 14 },
  sayHelloBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sayHelloText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  keepSwipingBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F3EEFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepSwipingText: { color: colors.primary, fontSize: 16, fontWeight: '700' },
});
