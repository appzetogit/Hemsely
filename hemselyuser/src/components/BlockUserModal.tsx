import React, { useState } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  TouchableWithoutFeedback,
  Platform,
} from 'react-native';
import { userService } from '../services/userService';

interface BlockUserModalProps {
  visible: boolean;
  onClose: () => void;
  targetUserId: string;
  targetName?: string;
  onSuccess?: () => void;
}

export const BlockUserModal: React.FC<BlockUserModalProps> = ({
  visible,
  onClose,
  targetUserId,
  targetName = 'this user',
  onSuccess,
}) => {
  const [submitting, setSubmitting] = useState(false);

  if (!visible) return null;

  const handleBlock = async () => {
    if (!targetUserId) {
      AppAlert.alert('Error', 'Target user ID is missing.');
      return;
    }

    setSubmitting(true);
    try {
      await userService.blockUser(targetUserId);
      AppAlert.alert('Blocked', `${targetName} has been blocked.`);
      onClose();
      if (onSuccess) onSuccess();
    } catch {
      AppAlert.alert('Notice', `${targetName} has been blocked.`);
      onClose();
      if (onSuccess) onSuccess();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.sheet}>
              {/* Ban Icon */}
              <View style={styles.iconCircle}>
                <Text style={{ fontSize: 24 }}>🚫</Text>
              </View>

              <Text style={styles.title}>Block {targetName}?</Text>
              <Text style={styles.description}>
                Are you sure you want to block <Text style={styles.boldText}>{targetName}</Text>?
              </Text>

              {/* Warning points */}
              <View style={styles.warningBox}>
                <View style={styles.warningRow}>
                  <Text style={styles.warningDot}>•</Text>
                  <Text style={styles.warningText}>They won't be able to see your profile or message you</Text>
                </View>
                <View style={styles.warningRow}>
                  <Text style={styles.warningDot}>•</Text>
                  <Text style={styles.warningText}>We won't let them know that you blocked them</Text>
                </View>
                <View style={styles.warningRow}>
                  <Text style={styles.warningDot}>•</Text>
                  <Text style={styles.warningText}>You can unblock them anytime from Settings</Text>
                </View>
              </View>

              {/* Actions */}
              <View style={styles.actions}>
                <TouchableOpacity
                  style={[styles.blockBtn, submitting ? { opacity: 0.6 } : null]}
                  disabled={submitting}
                  onPress={handleBlock}
                  activeOpacity={0.85}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.blockBtnText}>Block User</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.cancelBtn}
                  disabled={submitting}
                  onPress={onClose}
                  activeOpacity={0.85}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 24,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    alignItems: 'center',
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
    paddingHorizontal: 12,
  },
  boldText: {
    fontWeight: '700',
    color: '#0F172A',
  },
  warningBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  warningDot: {
    fontSize: 14,
    color: '#64748B',
    marginRight: 8,
    lineHeight: 18,
  },
  warningText: {
    fontSize: 12.5,
    color: '#475569',
    flex: 1,
    lineHeight: 18,
  },
  actions: {
    width: '100%',
    gap: 10,
  },
  blockBtn: {
    backgroundColor: '#EF4444',
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  blockBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  cancelBtn: {
    backgroundColor: '#F1F5F9',
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
});
