import React, { useState, useEffect, useCallback } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAuthStore } from '../../stores/authStore';
import { userService } from '../../services/userService';
import { colors } from '../../theme/colors';
import { BackButton } from '../../components/BackButton';
import { getFullMediaUrl, DEFAULT_AVATAR } from '../../config/env';

export const BlockedAccountsScreen: React.FC = () => {
  const navigation = useNavigation();
  const { user } = useAuthStore();

  const [blockedUsers, setBlockedUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBlocked = useCallback(async () => {
    const userId = user?._id || user?.id;
    if (!userId) return;

    try {
      const res = await userService.getBlockedUsers(userId);
      if (res?.blockedUsers) {
        setBlockedUsers(res.blockedUsers);
      }
    } catch (err: any) {
      console.warn('[Fetch Blocked Error]:', err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchBlocked();
  }, [fetchBlocked]);

  const handleUnblock = (targetUserId: string, name: string) => {
    AppAlert.alert('Unblock User', `Are you sure you want to unblock ${name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unblock',
        onPress: async () => {
          try {
            await userService.unblockUser(targetUserId);
            setBlockedUsers((prev) =>
              prev.filter((u) => (u._id || u.id) !== targetUserId)
            );
            AppAlert.alert('Success', `${name} has been unblocked.`);
          } catch {
            AppAlert.alert('Error', 'Failed to unblock user.');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton variant="header" fallbackRoute="Settings" />
        <Text style={styles.pageTitle}>Blocked Accounts</Text>
        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="small" />
        </View>
      ) : blockedUsers.length > 0 ? (
        <FlatList
          data={blockedUsers}
          keyExtractor={(item) => item._id || item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const rawPhoto = item.profilePicture || item.galleryImages?.[0]?.url;
            const photo = rawPhoto
              ? getFullMediaUrl(rawPhoto)
              : DEFAULT_AVATAR;
            const name =
              item.name ||
              [item.firstName, item.lastName].filter(Boolean).join(' ') ||
              'User';

            return (
              <View style={styles.userRow}>
                <Image source={{ uri: photo }} style={styles.avatar} />
                <Text style={styles.userName} numberOfLines={1}>
                  {name}
                </Text>
                <TouchableOpacity
                  style={styles.unblockBtn}
                  onPress={() => handleUnblock(item._id || item.id, name)}
                >
                  <Text style={styles.unblockBtnText}>Unblock</Text>
                </TouchableOpacity>
              </View>
            );
          }}
        />
      ) : (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>🛡️</Text>
          <Text style={styles.emptyTitle}>No Blocked Accounts</Text>
          <Text style={styles.emptyDesc}>
            Any accounts you block will be listed here. You won't see them on Hemsely.
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: {
    padding: 6,
  },
  backArrow: {
    fontSize: 22,
    color: '#334155',
    fontWeight: '600',
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F1F5F9',
  },
  userName: {
    flex: 1,
    marginLeft: 14,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  unblockBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  unblockBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
});

