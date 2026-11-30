import React, { useState, useEffect } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
import { BackButton } from '../../components/BackButton';
import { buy, getPrices, PREMIUM_SKUS } from '../../services/billingService';

interface Plan {
  id: string;
  name: string;
  durationText: string;
  priceDisplay: string;
  badge?: string;
  subText: string;
  description: string;
}

export const PREMIUM_FEATURES = [
  'Unlimited Likes',
  'Location Changes (Passport Mode)',
  'View Who Likes You',
  'Unlimited Rewinds',
  '1 Profile Boost per week',
  'Advanced Filters',
  'Priority Profile Visibility',
];

const PLANS: Plan[] = [
  {
    id: 'weekly',
    name: '1 Week',
    durationText: '7 days',
    priceDisplay: '₹199',
    badge: '7 DAYS',
    subText: 'Starter',
    description: 'Unlock 7 days of full VIP discovery, unlimited likes, and Change location!',
  },
  {
    id: 'monthly',
    name: '1 Month',
    durationText: '1 month',
    priceDisplay: '₹499',
    badge: 'POPULAR',
    subText: 'Save 10%',
    description: 'Full monthly access to priority discovery, unlimited likes, and Change location!',
  },
  {
    id: '3months',
    name: '3 Months',
    durationText: '3 months',
    priceDisplay: '₹1,199',
    badge: 'BEST VALUE',
    subText: 'Save 20%',
    description: 'Best value VIP package with 90 days of unlimited access and priority visibility!',
  },
];

export const PremiumScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const [selectedPlanId, setSelectedPlanId] = useState<string>('monthly');
  const [subscribing, setSubscribing] = useState(false);
  const [playPrices, setPlayPrices] = useState<Record<string, string>>({});

  useEffect(() => {
    getPrices(Object.values(PREMIUM_SKUS)).then(setPlayPrices);
  }, []);

  // Play returns the price in the user's Play-country currency (₹199 / $2.99 / £2.49 …); fallback only if Play is unreachable.
  const priceOf = (plan: Plan) => (playPrices[PREMIUM_SKUS[plan.id]] || plan.priceDisplay).replace(/\.00$/, '');
  const selectedPlan = PLANS.find((p) => p.id === selectedPlanId) || PLANS[1];

  const handleSubscribe = async () => {
    setSubscribing(true);
    const ok = await buy(PREMIUM_SKUS[selectedPlan.id]);
    setSubscribing(false);
    if (!ok) return;
    AppAlert.alert('🎉 Welcome to Premium!', `Your ${selectedPlan.name} Premium is now active!`, [
      {
        text: 'Start Exploring',
        onPress: () => {
          if (navigation.canGoBack()) navigation.goBack();
          else navigation.navigate('MainTabs');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Bar with Close Button */}
      <View style={styles.topBar}>
        <View style={{ width: 32 }} />
        <BackButton variant="close" fallbackRoute="MainTabs" />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Title & Description */}
        <Text style={styles.title}>Premium Access</Text>
        <Text style={styles.subtitle}>{selectedPlan.description}</Text>

        {/* 3-Card Plan Duration Selector */}
        <View style={styles.plansRow}>
          {PLANS.map((plan) => {
            const isSelected = plan.id === selectedPlan.id;
            return (
              <TouchableOpacity
                key={plan.id}
                style={[
                  styles.planCard,
                  isSelected ? styles.planCardSelected : styles.planCardUnselected,
                ]}
                activeOpacity={0.8}
                onPress={() => setSelectedPlanId(plan.id)}
              >
                {plan.badge ? (
                  <View
                    style={[
                      styles.planBadge,
                      isSelected ? styles.planBadgeSelected : styles.planBadgeUnselected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.planBadgeText,
                        isSelected ? styles.planBadgeTextSelected : styles.planBadgeTextUnselected,
                      ]}
                    >
                      {plan.badge}
                    </Text>
                  </View>
                ) : null}

                <Text style={styles.planDuration}>{plan.name}</Text>
                <Text style={styles.planPrice}>{priceOf(plan)}</Text>
                <Text style={styles.planSub}>{plan.subText}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Features Checklist */}
        <View style={styles.featuresCard}>
          <Text style={styles.featuresHeading}>Included with Premium:</Text>
          <View style={styles.featuresList}>
            {PREMIUM_FEATURES.map((feat, idx) => (
              <View key={idx} style={styles.featureItem}>
                <View style={styles.checkCircle}>
                  <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M20 6L9 17L4 12"
                      stroke="#FFFFFF"
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </View>
                <Text style={styles.featureLabel}>{feat}</Text>
              </View>
            ))}
          </View>
        </View>

      </ScrollView>

      {/* Subscribe Button above system nav */}
      <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <TouchableOpacity
          style={styles.subscribeBtn}
          disabled={subscribing}
          onPress={handleSubscribe}
          activeOpacity={0.85}
        >
          {subscribing ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.subscribeBtnText}>
              Buy Now · {priceOf(selectedPlan)}
            </Text>
          )}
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
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#000000',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 12.5,
    color: '#6B7280',
    textAlign: 'center',
    maxWidth: 290,
    lineHeight: 18,
    marginBottom: 20,
  },
  plansRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    marginBottom: 20,
  },
  planCard: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 110,
    position: 'relative',
  },
  planCardSelected: {
    backgroundColor: '#FAF5FF',
    borderWidth: 2,
    borderColor: '#703DE2',
    shadowColor: '#703DE2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  planCardUnselected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  planBadge: {
    position: 'absolute',
    top: -9,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  planBadgeSelected: {
    backgroundColor: '#703DE2',
  },
  planBadgeUnselected: {
    backgroundColor: '#9CA3AF',
  },
  planBadgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  planBadgeTextSelected: {
    color: '#FFFFFF',
  },
  planBadgeTextUnselected: {
    color: '#FFFFFF',
  },
  planDuration: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
    marginTop: 6,
  },
  planPrice: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
    marginVertical: 4,
  },
  planSub: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#6B7280',
  },
  featuresCard: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    marginBottom: 16,
  },
  featuresHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  featuresList: {
    gap: 10,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#703DE2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
  bottomContainer: {
    paddingHorizontal: 20,
  },
  subscribeBtn: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    backgroundColor: '#703DE2',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#703DE2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  subscribeBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
