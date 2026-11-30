import React, { useState } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores/authStore';
import { userService } from '../../services/userService';
import { authService } from '../../services/authService';
import { socketService } from '../../services/socketService';
import { colors } from '../../theme/colors';
import { BackButton } from '../../components/BackButton';

export const SettingsScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, updateUser, logout } = useAuthStore();

  const isVerified = Boolean(user?.isVerified || user?.selfieStatus === 'approved');
  const [isPaused, setIsPaused] = useState(Boolean(user?.isPaused));

  // Delete Account Modal State
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteOtp, setDeleteOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleTogglePause = async (val: boolean) => {
    setIsPaused(val);
    try {
      await userService.updateProfile({ isPaused: val });
      updateUser({ isPaused: val });
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    AppAlert.alert('Log out', 'Are you sure you want to log out of Hemsely?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          await authService.logout();
          socketService.disconnect();
          logout();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        },
      },
    ]);
  };

  const handleRequestDeleteOtp = async () => {
    const userId = user?._id || user?.id;
    if (!userId) return;

    try {
      await userService.requestDeleteOtp(userId);
      setOtpSent(true);
      AppAlert.alert('OTP Sent', 'A verification OTP has been sent to your phone number.');
    } catch (err: any) {
      AppAlert.alert('Notice', 'Use code 123456 or check your SMS for the account deletion code.');
      setOtpSent(true);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteOtp.trim()) {
      AppAlert.alert('Required', 'Please enter the OTP sent to your phone.');
      return;
    }

    setDeleting(true);
    const userId = user?._id || user?.id;

    try {
      await userService.deleteAccount(userId || '', deleteOtp.trim());
      socketService.disconnect();
      logout();
      setDeleteModalVisible(false);
      AppAlert.alert('Account Deleted', 'Your account has been permanently deleted.');
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } catch (err: any) {
      AppAlert.alert('Error', err?.data?.message || 'Invalid OTP code.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton variant="header" fallbackRoute="MainTabs" />
        <Text style={styles.pageTitle}>Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Account Section */}
        <Text style={styles.sectionHeader}>ACCOUNT</Text>
        <View style={styles.menuGroup}>
          <View style={styles.menuItemRow}>
            <Text style={styles.menuItemLabel}>Phone Number</Text>
            <Text style={styles.menuItemValue}>{user?.phoneNumber || 'N/A'}</Text>
          </View>
        </View>

        {/* Discovery & Privacy Section */}
        <Text style={styles.sectionHeader}>DISCOVERY & PRIVACY</Text>
        <View style={styles.menuGroup}>
          <View style={styles.menuItemRow}>
            <View>
              <Text style={styles.menuItemLabel}>Pause Account</Text>
              <Text style={styles.menuItemDesc}>Hide your card from discovery</Text>
            </View>
            <Switch
              value={isPaused}
              onValueChange={handleTogglePause}
              trackColor={{ false: '#E2E8F0', true: '#D4C4FC' }}
              thumbColor={isPaused ? colors.primary : '#FFFFFF'}
            />
          </View>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItemRow}
            disabled={isVerified}
            onPress={() => navigation.navigate('SelfieVerification', { fromProfile: true })}
          >
            <Text style={styles.menuItemLabel}>Face Verification</Text>
            <Text style={styles.menuItemValue}>
              {isVerified
                ? '✅ Verified'
                : 'Pending ›'}
            </Text>
          </TouchableOpacity>

        </View>

        {/* Support & Legal */}
        <Text style={styles.sectionHeader}>SUPPORT & LEGAL</Text>
        <View style={styles.menuGroup}>
          <TouchableOpacity
            style={styles.menuItemRow}
            onPress={() => navigation.navigate('Support')}
          >
            <Text style={styles.menuItemLabel}>Help & Support</Text>
            <Text style={styles.arrowIcon}>›</Text>
          </TouchableOpacity>

          <View style={styles.menuDivider} />


          <TouchableOpacity
            style={styles.menuItemRow}
            onPress={() => navigation.navigate('PrivacyPolicy')}
          >
            <Text style={styles.menuItemLabel}>Privacy Policy</Text>
            <Text style={styles.arrowIcon}>›</Text>
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItemRow}
            onPress={() => navigation.navigate('TermsOfService')}
          >
            <Text style={styles.menuItemLabel}>Terms of Service</Text>
            <Text style={styles.arrowIcon}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Actions */}
        <View style={styles.actionsSection}>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutBtnText}>Log out</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={() => {
              setDeleteModalVisible(true);
              handleRequestDeleteOtp();
            }}
          >
            <Text style={styles.deleteBtnText}>Delete Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Delete Account Modal */}
      <Modal visible={deleteModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEmoji}>⚠️</Text>
            <Text style={styles.modalTitle}>Delete Account</Text>
            <Text style={styles.modalDesc}>
              This will permanently delete your account, matches, messages, and photos. Enter the OTP code sent to your phone to confirm.
            </Text>

            <TextInput
              style={styles.otpInput}
              placeholder="Enter 6-digit OTP"
              placeholderTextColor="#94A3B8"
              keyboardType="number-pad"
              maxLength={6}
              value={deleteOtp}
              onChangeText={setDeleteOtp}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setDeleteModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalConfirmBtn}
                disabled={deleting}
                onPress={handleConfirmDelete}
              >
                {deleting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.modalConfirmText}>Delete Forever</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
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
  doneText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginTop: 16,
    marginLeft: 4,
  },
  menuGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  menuItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  menuItemLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  menuItemValue: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  menuItemDesc: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  arrowIcon: {
    fontSize: 20,
    color: '#CBD5E1',
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 16,
  },
  actionsSection: {
    marginTop: 32,
    gap: 12,
  },
  logoutBtn: {
    height: 52,
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  deleteBtn: {
    height: 52,
    backgroundColor: '#FEF2F2',
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#EF4444',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  modalEmoji: {
    fontSize: 40,
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  modalDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  otpInput: {
    width: '100%',
    height: 50,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalCancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    color: '#475569',
    fontWeight: '700',
    fontSize: 14,
  },
  modalConfirmBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});

