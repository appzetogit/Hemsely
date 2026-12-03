import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  FlatList,
  KeyboardAvoidingView,
  Keyboard,
  ActivityIndicator,
  Modal,
  Animated,
  PanResponder,
  Vibration,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { launchImageLibrary } from 'react-native-image-picker';
import { RootStackParamList } from '../../navigation/types';
import { messageService } from '../../services/messageService';
import { matchService } from '../../services/matchService';
import { socketService } from '../../services/socketService';
import { useAuthStore } from '../../stores/authStore';
import { MessageItem } from '../../types';
import { colors } from '../../theme/colors';
import { BackButton } from '../../components/BackButton';
import { ReportUserModal } from '../../components/ReportUserModal';
import { getFullMediaUrl, DEFAULT_AVATAR } from '../../config/env';

type ChatScreenRouteProp = RouteProp<RootStackParamList, 'ChatScreen'>;

const SWIPE_TRIGGER = 60;

/** Drag a message row right to reply, WhatsApp/Instagram style. */
const SwipeToReply: React.FC<{ style: any; onReply: () => void; children: React.ReactNode }> = ({
  style,
  onReply,
  children,
}) => {
  const x = useRef(new Animated.Value(0)).current;
  const onReplyRef = useRef(onReply);
  onReplyRef.current = onReply;

  const pan = useRef(
    PanResponder.create({
      // Only claim clearly horizontal right-drags so vertical list scrolling still works.
      onMoveShouldSetPanResponder: (_, g) => g.dx > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => x.setValue(Math.max(0, Math.min(g.dx, 90))),
      onPanResponderRelease: (_, g) => {
        if (g.dx >= SWIPE_TRIGGER) {
          Vibration.vibrate(15);
          onReplyRef.current();
        }
        Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
      },
      onPanResponderTerminate: () =>
        Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
    })
  ).current;

  const progress = x.interpolate({
    inputRange: [0, SWIPE_TRIGGER],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const scale = x.interpolate({
    inputRange: [0, SWIPE_TRIGGER],
    outputRange: [0.5, 1],
    extrapolate: 'clamp',
  });

  return (
    <View>
      <Animated.View style={[styles.swipeReplyIcon, { opacity: progress, transform: [{ scale }] }]}>
        <Ionicons name="arrow-undo" size={16} color={colors.primary} />
      </Animated.View>
      <Animated.View style={[style, { transform: [{ translateX: x }] }]} {...pan.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
};

export const ChatScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<ChatScreenRouteProp>();
  const insets = useSafeAreaInsets();
  const { user: currentUser } = useAuthStore();

  const otherUser = route.params?.user;
  const otherUserId = otherUser?._id || otherUser?.id || '';

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isOtherUserTyping, setIsOtherUserTyping] = useState(false);
  const [replyToMessage, setReplyToMessage] = useState<MessageItem | null>(null);
  const [selectedPhotoPreview, setSelectedPhotoPreview] = useState<string | null>(null);
  const [isUnmatched, setIsUnmatched] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);
  const typingTimeoutRef = useRef<any>(null);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardOpen(true);
      flatListRef.current?.scrollToEnd({ animated: true });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Fetch conversation messages
  const fetchMessages = useCallback(async () => {
    try {
      const response = await messageService.getConversationMessages(otherUserId);
      if (response?.messages) {
        setMessages(response.messages);
      }
      // Mark as read
      messageService.markAsRead(otherUserId);
      socketService.emitMessageRead(otherUserId);
    } catch (err: any) {
      console.warn('[Fetch Messages Error]:', err.message);
    } finally {
      setLoading(false);
    }
  }, [otherUserId]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Socket Events Setup
  useEffect(() => {
    const unsubMsg = socketService.on('new_message', (msg: MessageItem) => {
      const senderId = typeof msg.sender === 'string' ? msg.sender : msg.sender?._id;
      if (senderId === otherUserId) {
        setMessages((prev) => [...prev, msg]);
        messageService.markAsRead(otherUserId);
        socketService.emitMessageRead(otherUserId);
      }
    });

    const unsubTyping = socketService.on('typing', (data: any) => {
      if (data?.senderId === otherUserId) {
        setIsOtherUserTyping(Boolean(data.isTyping));
      }
    });

    const unsubRead = socketService.on('message:read', (data: any) => {
      if (data?.readBy === otherUserId) {
        setMessages((prev) =>
          prev.map((m) => ({ ...m, isRead: true, readAt: new Date().toISOString() }))
        );
      }
    });

    const unsubUnmatch = socketService.on('user_unmatched', (data: any) => {
      // Chat is deleted on unmatch, so leave the screen
      if (data?.unmatchBy === otherUserId) {
        setIsUnmatched(true);
        if (navigation.isFocused()) navigation.goBack();
      }
    });

    return () => {
      unsubMsg();
      unsubTyping();
      unsubRead();
      unsubUnmatch();
    };
  }, [otherUserId]);

  // Handle typing debounce
  const handleInputChange = (text: string) => {
    setInputText(text);

    if (!isTyping) {
      setIsTyping(true);
      socketService.emitTyping(otherUserId, true);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      socketService.emitTyping(otherUserId, false);
    }, 2000);
  };

  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed && !selectedPhotoPreview) return;

    const payload: any = {
      message: trimmed || 'Photo',
    };

    if (replyToMessage) {
      payload.replyTo = replyToMessage._id;
      payload.replyToMessage = {
        id: replyToMessage._id,
        senderName:
          typeof replyToMessage.sender === 'object'
            ? replyToMessage.sender?.name || replyToMessage.sender?.firstName
            : 'You',
        message: replyToMessage.message,
      };
    }

    if (selectedPhotoPreview) {
      payload.imageUri = selectedPhotoPreview;
    }

    // Optimistic UI Message
    const tempMsg: MessageItem = {
      _id: `temp_${Date.now()}`,
      conversationId: '',
      sender: currentUser?._id || '',
      receiver: otherUserId,
      message: trimmed,
      image: selectedPhotoPreview || undefined,
      replyToMessage: payload.replyToMessage,
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempMsg]);
    setInputText('');
    setReplyToMessage(null);
    setSelectedPhotoPreview(null);

    try {
      const response = await messageService.sendMessage(otherUserId, payload);
      if (response?.data) {
        setMessages((prev) =>
          prev.map((m) => (m._id === tempMsg._id ? response.data : m))
        );
      }
    } catch {
      // Keep optimistic message or show error
    }
  };

  const handlePickImage = async () => {
    try {
      const res = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.8,
        maxWidth: 1280,
        maxHeight: 1280,
      });
      if (res.assets && res.assets[0]?.uri) {
        setSelectedPhotoPreview(res.assets[0].uri);
      }
    } catch {
      // ignore
    }
  };

  const handleUnmatch = () => {
    setMenuVisible(false);
    AppAlert.alert(
      'Unmatch',
      'Are you sure you want to unmatch? You will no longer be able to message each other.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unmatch',
          style: 'destructive',
          onPress: async () => {
            try {
              await matchService.unmatchUser(otherUserId);
              if (navigation.isFocused()) navigation.goBack();
            } catch {
              AppAlert.alert('Error', 'Failed to unmatch.');
            }
          },
        },
      ]
    );
  };

  const handleReport = () => {
    setMenuVisible(false);
    setShowReportModal(true);
  };

  const rawOtherPhoto = otherUser?.profilePicture || otherUser?.galleryImages?.[0]?.url;
  const otherPhoto = rawOtherPhoto
    ? getFullMediaUrl(rawOtherPhoto)
    : DEFAULT_AVATAR;
  const otherName =
    otherUser?.name ||
    [otherUser?.firstName, otherUser?.lastName].filter(Boolean).join(' ') ||
    'User';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton variant="header" fallbackRoute="MainTabs" style={{ marginRight: 4 }} />

        <TouchableOpacity
          style={styles.userInfo}
          activeOpacity={0.8}
          onPress={() =>
            (navigation as any).navigate('ProfileDetail', {
              userId: otherUserId,
              user: otherUser,
            })
          }
        >
          <Image source={{ uri: otherPhoto }} style={styles.headerAvatar} />
          <View style={styles.nameStatusContainer}>
            <Text style={styles.headerName} numberOfLines={1}>
              {otherName}
            </Text>
            {isOtherUserTyping && (
              <Text style={styles.headerStatus}>typing...</Text>
            )}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuBtn}
          onPress={() => setMenuVisible(true)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.menuIcon}>⋮</Text>
        </TouchableOpacity>
      </View>

      {/* Unmatched Notice */}
      {isUnmatched && (
        <View style={styles.unmatchedBanner}>
          <Text style={styles.unmatchedText}>
            This user is no longer available. You cannot send messages.
          </Text>
        </View>
      )}

      {/* Messages List */}
      <KeyboardAvoidingView
        /* Android targetSdk 36 forces edge-to-edge, so adjustResize no longer lifts the input. */
        behavior="padding"
        style={styles.flexArea}
      >
        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item._id}
            contentContainerStyle={styles.messagesList}
            onContentSizeChange={() =>
              flatListRef.current?.scrollToEnd({ animated: true })
            }
            renderItem={({ item }) => {
              const isMe =
                (typeof item.sender === 'string'
                  ? item.sender
                  : item.sender?._id) === currentUser?._id;

              return (
                <SwipeToReply
                  onReply={() => {
                    setReplyToMessage(item);
                    inputRef.current?.focus();
                  }}
                  style={[
                    styles.messageBubbleContainer,
                    isMe ? styles.myBubbleContainer : styles.otherBubbleContainer,
                  ]}
                >
                  <TouchableOpacity
                    style={[
                      styles.bubble,
                      isMe ? styles.myBubble : styles.otherBubble,
                    ]}
                    onLongPress={() => setReplyToMessage(item)}
                    activeOpacity={0.9}
                  >
                    {/* Quoted Message Preview */}
                    {item.replyToMessage && (
                      <View style={styles.quotedContainer}>
                        <Text style={styles.quotedSender}>
                          {item.replyToMessage.senderName || 'Replied Message'}
                        </Text>
                        <Text style={styles.quotedText} numberOfLines={1}>
                          {item.replyToMessage.message}
                        </Text>
                      </View>
                    )}

                    {/* Image Message */}
                    {item.image && (
                      <Image source={{ uri: getFullMediaUrl(item.image) }} style={styles.bubbleImg} />
                    )}

                    {/* Text Message */}
                    {item.message ? (
                      <Text
                        style={[
                          styles.messageText,
                          isMe ? styles.myMessageText : styles.otherMessageText,
                        ]}
                      >
                        {item.message}
                      </Text>
                    ) : null}

                    {/* Timestamp & Read Checkmarks */}
                    <View style={styles.metaRow}>
                      <Text
                        style={[
                          styles.timeText,
                          isMe ? styles.myTimeText : styles.otherTimeText,
                        ]}
                      >
                        {new Date(item.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                      {isMe && (
                        <Text
                          style={[
                            styles.readCheck,
                            item.isRead ? styles.readCheckBlue : null,
                          ]}
                        >
                          {item.isRead ? '✓✓' : '✓'}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                </SwipeToReply>
              );
            }}
          />
        )}

        {/* Reply Preview Bar */}
        {replyToMessage && (
          <View style={styles.replyPreviewBar}>
            <View style={styles.replyBarAccent} />
            <View style={styles.replyPreviewTextContainer}>
              <Text style={styles.replyPreviewTitle}>
                Replying to{' '}
                {typeof replyToMessage.sender === 'object'
                  ? replyToMessage.sender?.firstName
                  : 'User'}
              </Text>
              <Text style={styles.replyPreviewDesc} numberOfLines={1}>
                {replyToMessage.message}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setReplyToMessage(null)}>
              <Text style={styles.replyCancelIcon}>✕</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Selected Image Preview before sending */}
        {selectedPhotoPreview && (
          <View style={styles.imagePreviewBar}>
            <Image
              source={{ uri: selectedPhotoPreview }}
              style={styles.previewThumbnail}
            />
            <TouchableOpacity onPress={() => setSelectedPhotoPreview(null)}>
              <Text style={styles.replyCancelIcon}>✕</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Input Bar above system nav */}
        {!isUnmatched && (
          <View
            style={[
              styles.inputBar,
              { paddingBottom: keyboardOpen ? 10 : Math.max(insets.bottom, 10) + 6 },
            ]}
          >
            <TouchableOpacity
              style={styles.attachBtn}
              onPress={handlePickImage}
              activeOpacity={0.7}
            >
              <Text style={styles.attachIcon}>📷</Text>
            </TouchableOpacity>

            <TextInput
              ref={inputRef}
              style={styles.textInput}
              placeholder="Type a message..."
              placeholderTextColor="#94A3B8"
              value={inputText}
              onChangeText={handleInputChange}
              multiline
              maxLength={1000}
            />

            <TouchableOpacity
              style={[
                styles.sendBtn,
                inputText.trim() || selectedPhotoPreview
                  ? styles.sendBtnActive
                  : styles.sendBtnDisabled,
              ]}
              disabled={!inputText.trim() && !selectedPhotoPreview}
              onPress={handleSend}
              activeOpacity={0.85}
            >
              <Ionicons name="send" size={19} color="#FFFFFF" style={styles.sendIcon} />
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>

      {/* Options Menu Modal */}
      <Modal visible={menuVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.menuOverlay}
          activeOpacity={1}
          onPress={() => setMenuVisible(false)}
        >
          <View style={styles.menuCard}>
            <TouchableOpacity style={styles.menuOption} onPress={handleUnmatch}>
              <Text style={styles.menuOptionText}>Unmatch</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuOption} onPress={handleReport}>
              <Text style={[styles.menuOptionText, { color: '#EF4444' }]}>
                Report
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
      {/* Report User Modal */}
      <ReportUserModal
        visible={showReportModal}
        targetUserId={otherUserId}
        targetName={otherName}
        onClose={() => setShowReportModal(false)}
        onSuccess={() => {
          // Reported users are auto-blocked by the backend
          navigation.goBack();
        }}
      />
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
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: {
    padding: 6,
    marginRight: 8,
  },
  backArrow: {
    fontSize: 22,
    color: '#334155',
    fontWeight: '600',
  },
  userInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F1F5F9',
  },
  nameStatusContainer: {
    marginLeft: 12,
  },
  headerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  headerStatus: {
    fontSize: 12,
    color: '#10B981',
    fontWeight: '600',
  },
  menuBtn: {
    padding: 8,
  },
  menuIcon: {
    fontSize: 20,
    color: '#64748B',
    fontWeight: '700',
  },
  unmatchedBanner: {
    backgroundColor: '#FEF2F2',
    padding: 12,
    alignItems: 'center',
  },
  unmatchedText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '600',
  },
  flexArea: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messagesList: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  messageBubbleContainer: {
    flexDirection: 'row',
  },
  swipeReplyIcon: {
    position: 'absolute',
    left: 4,
    top: '50%',
    marginTop: -15,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myBubbleContainer: {
    justifyContent: 'flex-end',
  },
  otherBubbleContainer: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  myBubble: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: '#F1F5F9',
    borderBottomLeftRadius: 4,
  },
  quotedContainer: {
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 8,
    padding: 6,
    marginBottom: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#FFFFFF',
  },
  quotedSender: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  quotedText: {
    fontSize: 12,
    color: '#E2E8F0',
  },
  bubbleImg: {
    width: 200,
    height: 180,
    borderRadius: 14,
    marginBottom: 6,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
  },
  myMessageText: {
    color: '#FFFFFF',
  },
  otherMessageText: {
    color: '#0F172A',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
    gap: 4,
  },
  timeText: {
    fontSize: 10,
  },
  myTimeText: {
    color: 'rgba(255,255,255,0.7)',
  },
  otherTimeText: {
    color: '#94A3B8',
  },
  readCheck: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.7)',
  },
  readCheckBlue: {
    color: '#60A5FA',
    fontWeight: '800',
  },
  replyPreviewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FAF5FF',
    borderTopWidth: 1,
    borderTopColor: '#F3EBFF',
  },
  replyBarAccent: {
    width: 4,
    height: 28,
    borderRadius: 2,
    backgroundColor: colors.primary,
    marginRight: 10,
  },
  replyPreviewTextContainer: {
    flex: 1,
  },
  replyPreviewTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  replyPreviewDesc: {
    fontSize: 12,
    color: '#64748B',
  },
  replyCancelIcon: {
    fontSize: 16,
    color: '#94A3B8',
    padding: 6,
  },
  imagePreviewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 12,
  },
  previewThumbnail: {
    width: 50,
    height: 50,
    borderRadius: 8,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  attachBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachIcon: {
    fontSize: 18,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    backgroundColor: '#F8FAFC',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnActive: {
    backgroundColor: colors.primary,
  },
  sendBtnDisabled: {
    backgroundColor: '#E2E8F0',
  },
  sendIcon: {
    marginLeft: 3, // optical centering: the plane glyph leans right
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'flex-end',
    paddingTop: 60,
    paddingRight: 20,
  },
  menuCard: {
    width: 170,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 8,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  menuOption: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  menuOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
});
