import React, { useState, useEffect, useCallback } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';
import { messageService } from '../../services/messageService';
import { matchService } from '../../services/matchService';
import { socketService } from '../../services/socketService';
import { useAuthStore } from '../../stores/authStore';
import { UserProfile, ConversationItem } from '../../types';
import { getFullMediaUrl, DEFAULT_AVATAR } from '../../config/env';

const timeAgo = (dateStr?: string): string => {
  if (!dateStr) return '';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs > 1 ? 's' : ''} ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
};

export const ChatListScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuthStore();
  const myId = String(user?._id || user?.id || '');

  const [matches, setMatches] = useState<any[]>([]);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [matchesRes, convsRes] = await Promise.all([
        matchService.getMatches(true),
        messageService.getConversations(),
      ]);

      let convsList: ConversationItem[] = [];
      if (convsRes?.conversations) {
        convsList = convsRes.conversations;
        setConversations(convsList);
      }

      if (matchesRes?.matches) {
        // Only show matches where a chat conversation hasn't been started yet
        const chattedIds = new Set(
          convsList.map((c) => String(c.otherUser?._id || c.otherUser?.id || ''))
        );

        const rawMatches = matchesRes.matches
          .map((m: any) => {
            const u1 = m.user1;
            const u2 = m.user2;
            const other = String(u1?._id || u1?.id) === myId ? u2 : u1 || m.user || m.otherUser;
            return other;
          })
          .filter(
            (other: any) =>
              other &&
              String(other._id || other.id) !== myId &&
              !chattedIds.has(String(other._id || other.id))
          );

        setMatches(rawMatches);
      }
    } catch (err: any) {
      console.warn('[ChatList Fetch Error]:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [myId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Real-time socket updates
  useEffect(() => {
    const unsubMsg = socketService.on('new_message', () => {
      fetchData();
    });
    const unsubMatch = socketService.on('new_match', () => {
      fetchData();
    });
    const unsubUnmatch = socketService.on('user_unmatched', () => {
      fetchData();
    });

    return () => {
      unsubMsg();
      unsubMatch();
      unsubUnmatch();
    };
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleOpenChat = (targetUser: UserProfile) => {
    navigation.navigate('ChatScreen', { user: targetUser });
  };

  const handleDeleteConversation = (item: ConversationItem) => {
    const targetUser = item.otherUser;
    const name = targetUser.firstName || targetUser.name || 'User';

    AppAlert.alert(
      'Delete Conversation',
      `Are you sure you want to delete your conversation with ${name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const targetId = targetUser._id || targetUser.id || '';
              await messageService.deleteConversation(targetId);
              setConversations((prev) =>
                prev.filter(
                  (c) => (c.otherUser?._id || c.otherUser?.id) !== targetId
                )
              );
            } catch {
              AppAlert.alert('Error', 'Failed to delete conversation.');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header - White, 52px, rounded-b-[20px] */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Chat</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#703DE2']}
          />
        }
      >
        {/* Your Matches Section */}
        {matches.length > 0 && (
          <View style={styles.matchesContainer}>
            <Text style={styles.matchesSectionTitle}>
              Your Matches ({matches.length})
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.matchesRow}
            >
              {matches.map((matchUser) => {
                const rawPhoto =
                  matchUser.profilePicture ||
                  matchUser.galleryImages?.[0]?.url ||
                  matchUser.galleryImages?.[0];
                const photoUri = rawPhoto
                  ? getFullMediaUrl(rawPhoto)
                  : DEFAULT_AVATAR;
                const name =
                  matchUser.firstName ||
                  matchUser.name?.split(' ')[0] ||
                  'Match';

                return (
                  <TouchableOpacity
                    key={matchUser._id || matchUser.id}
                    style={styles.matchAvatarBtn}
                    onPress={() => handleOpenChat(matchUser)}
                    activeOpacity={0.85}
                  >
                    <View style={styles.matchAvatarRing}>
                      <Image
                        source={{ uri: photoUri }}
                        style={styles.matchAvatarImg}
                        resizeMode="cover"
                      />
                    </View>
                    <Text style={styles.matchAvatarName} numberOfLines={1}>
                      {name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Chats Heading */}
        <View style={styles.chatsHeadingRow}>
          <Text style={styles.chatsHeadingText}>Chats</Text>
        </View>

        {/* Chat List Items */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#703DE2" />
          </View>
        ) : conversations.length > 0 ? (
          <View style={styles.chatList}>
            {conversations.map((c) => {
              const other = c.otherUser || ({} as any);
              const isUnmatched = (c as any).isUnmatched;
              const name = isUnmatched
                ? 'Hemsely User'
                : other.firstName || other.name || 'User';

              const rawPhoto = other.profilePicture || other.galleryImages?.[0]?.url;
              const photoUri = rawPhoto
                ? getFullMediaUrl(rawPhoto)
                : DEFAULT_AVATAR;

              const lastMsg = (c as any).lastMessageImage
                ? '📷 Photo'
                : typeof c.lastMessage === 'string'
                ? c.lastMessage
                : (c.lastMessage as any)?.message || (c.lastMessage as any)?.text || 'Sent a message';

              const time = timeAgo(
                (c as any).lastMessageTime || c.updatedAt || (c.lastMessage as any)?.createdAt
              );
              const unread = c.unreadCount || 0;

              return (
                <TouchableOpacity
                  key={c._id || other._id}
                  style={styles.chatItem}
                  onPress={() => handleOpenChat(other)}
                  onLongPress={() => handleDeleteConversation(c)}
                  activeOpacity={0.7}
                >
                  <View style={styles.avatarWrapper}>
                    <Image
                      source={{ uri: photoUri }}
                      style={styles.chatAvatar}
                      resizeMode="cover"
                    />
                  </View>

                  <View style={styles.chatItemMiddle}>
                    <View style={styles.chatItemTop}>
                      <Text style={styles.chatName} numberOfLines={1}>
                        {name}
                      </Text>
                      <Text style={styles.chatTime}>{time}</Text>
                    </View>

                    <View style={styles.chatItemBottom}>
                      <Text
                        style={[
                          styles.chatMessage,
                          unread > 0 ? styles.chatMessageUnread : null,
                        ]}
                        numberOfLines={1}
                      >
                        {lastMsg}
                      </Text>

                      {unread > 0 && (
                        <View style={styles.unreadBadge}>
                          <Text style={styles.unreadText}>{unread}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>💬</Text>
            <Text style={styles.emptyTitle}>No messages yet</Text>
            <Text style={styles.emptySubtitle}>
              When you match with people, your chats will appear here.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFD',
  },
  header: {
    height: 48,
    backgroundColor: '#FAFAFD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  matchesContainer: {
    paddingTop: 12,
    paddingBottom: 6,
  },
  matchesSectionTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#111827',
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  matchesRow: {
    paddingHorizontal: 20,
    gap: 14,
  },
  matchAvatarBtn: {
    alignItems: 'center',
    width: 64,
  },
  matchAvatarRing: {
    width: 64,
    height: 64,
    borderRadius: 22,
    padding: 2.5,
    borderWidth: 1.8,
    borderColor: '#8C52FF',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8C52FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  matchAvatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
  },
  matchAvatarName: {
    fontSize: 12,
    fontWeight: '500',
    color: '#1F2937',
    textAlign: 'center',
    marginTop: 6,
    width: 64,
  },
  chatsHeadingRow: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 6,
  },
  chatsHeadingText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  chatList: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    overflow: 'hidden',
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
    gap: 14,
  },
  avatarWrapper: {
    position: 'relative',
  },
  chatAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#F1F5F9',
  },
  chatItemMiddle: {
    flex: 1,
  },
  chatItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  chatName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
    paddingRight: 8,
  },
  chatTime: {
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  chatItemBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chatMessage: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '400',
    flex: 1,
    paddingRight: 8,
  },
  chatMessageUnread: {
    color: '#000000',
    fontWeight: '700',
  },
  unreadBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#703DE2',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  unreadText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
    paddingHorizontal: 24,
  },
  emptyEmoji: {
    fontSize: 36,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13.5,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
  },
});
