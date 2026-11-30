import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { AppAlert } from '@components/AppAlert';
import { BackButton } from '../../components/BackButton';
import { apiClient } from '../../shared/services/apiClient';
import { useAuthStore } from '../../stores/authStore';
import { PREMIUM_SUB_SKU } from '../../services/billingService';
import { PREMIUM_FEATURES } from './PremiumScreen';

const MANAGE_SUBS_URL = `https://play.google.com/store/account/subscriptions?sku=${PREMIUM_SUB_SKU}&package=com.hemsely.users`;

interface Membership {
  isPremium: boolean;
  premiumExpiry?: string;
  planName?: string | null;
  subscription?: { productId: string; expiryTime: string; autoRenewing: boolean } | null;
}

const fmtDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const MembershipScreen: React.FC = () => {
  const { user } = useAuthStore();
  const [data, setData] = useState<Membership | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.get('/google-play/entitlement');
      setData(res.data);
    } catch {
      // Offline: fall back to what the app already knows
      setData({ isPremium: Boolean(user?.isPremium), premiumExpiry: (user as any)?.premiumExpiry });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const expiry = data?.subscription?.expiryTime || data?.premiumExpiry;
  const daysLeft = expiry ? Math.max(0, Math.ceil((new Date(expiry).getTime() - Date.now()) / 86400000)) : 0;
  const sub = data?.subscription;

  const doCancel = async () => {
    setCancelling(true);
    try {
      const res = await apiClient.post('/google-play/cancel-subscription');
      AppAlert.alert(
        'Subscription cancelled',
        `Auto-renewal is off. You keep Premium until ${fmtDate(res.data?.expiryTime || expiry)}.`
      );
      await load();
    } catch (e: any) {
      AppAlert.alert(
        'Could not cancel',
        e?.response?.data?.message || e?.data?.message || 'Please try again, or cancel directly from Google Play.',
        [
          { text: 'OK', style: 'cancel' },
          { text: 'Open Google Play', onPress: () => Linking.openURL(MANAGE_SUBS_URL) },
        ]
      );
    } finally {
      setCancelling(false);
    }
  };

  const confirmCancel = () =>
    AppAlert.alert(
      'Cancel subscription?',
      `You won't be charged again. Premium stays active until ${fmtDate(expiry)}.`,
      [
        { text: 'Keep Premium', style: 'cancel' },
        { text: 'Cancel Subscription', style: 'destructive', onPress: doCancel },
      ]
    );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <BackButton variant="header" fallbackRoute="MainTabs" />
        <Text style={styles.pageTitle}>Membership</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <ActivityIndicator color="#703DE2" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Status card */}
          <View style={styles.statusCard}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{data?.isPremium ? '★ PREMIUM ACTIVE' : 'NOT ACTIVE'}</Text>
            </View>
            <Text style={styles.planName}>{data?.planName || 'Premium'}</Text>

            <View style={styles.row}>
              <Text style={styles.rowLabel}>Valid till</Text>
              <Text style={styles.rowValue}>{fmtDate(expiry)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Days left</Text>
              <Text style={styles.rowValue}>{daysLeft}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Renewal</Text>
              <Text style={styles.rowValue}>
                {sub?.autoRenewing ? `Auto-renews on ${fmtDate(sub.expiryTime)}` : 'Does not renew'}
              </Text>
            </View>
          </View>

          {/* Features */}
          <View style={styles.featuresCard}>
            <Text style={styles.featuresHeading}>Your Premium features</Text>
            {PREMIUM_FEATURES.map((f) => (
              <View key={f} style={styles.featureItem}>
                <View style={styles.checkCircle}>
                  <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                    <Path d="M20 6L9 17L4 12" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                  </Svg>
                </View>
                <Text style={styles.featureLabel}>{f}</Text>
              </View>
            ))}
          </View>

          {/* Cancel */}
          {sub?.autoRenewing ? (
            <TouchableOpacity style={styles.cancelBtn} onPress={confirmCancel} disabled={cancelling} activeOpacity={0.85}>
              {cancelling ? (
                <ActivityIndicator color="#EF4444" size="small" />
              ) : (
                <Text style={styles.cancelBtnText}>Cancel Subscription</Text>
              )}
            </TouchableOpacity>
          ) : (
            <Text style={styles.note}>
              {sub
                ? `Subscription cancelled. Premium stays active until ${fmtDate(sub.expiryTime)}.`
                : 'This is a one-time Premium pass. It will not renew or charge you again, so there is nothing to cancel.'}
            </Text>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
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
  pageTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  content: { padding: 20, paddingBottom: 40, gap: 16 },
  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DCCBF5',
    padding: 18,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#703DE2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  planName: { fontSize: 20, fontWeight: '800', color: '#111827', marginTop: 10, marginBottom: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  rowLabel: { fontSize: 14, color: '#64748B' },
  rowValue: { fontSize: 14, fontWeight: '700', color: '#0F172A', flexShrink: 1, textAlign: 'right' },
  featuresCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
    gap: 10,
  },
  featuresHeading: { fontSize: 14, fontWeight: '700', color: '#111827', marginBottom: 2 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#703DE2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureLabel: { fontSize: 13.5, fontWeight: '600', color: '#374151' },
  cancelBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontSize: 15, fontWeight: '700', color: '#EF4444' },
  note: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 19, paddingHorizontal: 8 },
});
