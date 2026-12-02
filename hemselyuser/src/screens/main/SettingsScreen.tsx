import React, { useState } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  ScrollView,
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
  const [pushOn, setPushOn] = useState(user?.pushNotifications !== false);

  const handleTogglePause = async (val: boolean) => {
    setIsPaused(val);
    try {
      await userService.updateProfile({ isPaused: val });
      updateUser({ isPaused: val });
    } catch {
      // ignore
    }
  };

  const handleTogglePush = async (val: boolean) => {
    setPushOn(val);
    try {
      await userService.updateProfile({ pushNotifications: val });
      updateUser({ pushNotifications: val });
    } catch {
      setPushOn(!val);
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
          navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    AppAlert.alert(
      'Delete Account',
      'This will permanently delete your account, matches, messages, and photos. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await userService.deleteAccount(user?._id || user?.id || '');
              socketService.disconnect();
              logout();
              navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
            } catch (err: any) {
              AppAlert.alert('Error', err?.data?.message || 'Could not delete account. Please try again.');
            }
          },
        },
      ]
    );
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

          <View style={styles.menuItemRow}>
            <View>
              <Text style={styles.menuItemLabel}>Push Notifications</Text>
              <Text style={styles.menuItemDesc}>Matches, messages and likes</Text>
            </View>
            <Switch
              value={pushOn}
              onValueChange={handleTogglePush}
              trackColor={{ false: '#E2E8F0', true: '#D4C4FC' }}
              thumbColor={pushOn ? colors.primary : '#FFFFFF'}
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
            onPress={handleDeleteAccount}
          >
            <Text style={styles.deleteBtnText}>Delete Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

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
});

