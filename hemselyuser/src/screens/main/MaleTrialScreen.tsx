import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Image, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { AppAlert } from '@components/AppAlert';
import { useStyles, useThemeColors } from '@theme/useStyles';
import { lightColors } from '@theme/colors';
import {
  buySubscription,
  getSubscriptionOffer,
  PREMIUM_SUB_SKU,
  type SubscriptionOfferInfo,
} from '../../services/billingService';

const logo = require('../../assets/hemselylogo.png');
const MANAGE_SUBS_URL = `https://play.google.com/store/account/subscriptions?sku=${PREMIUM_SUB_SKU}&package=com.hemsely.users`;

const FEATURES = [
  { icon: ['M13 2 3 14h9l-1 8 10-12h-9l1-8z'], title: 'Unlimited likes', sub: 'Connect with more people, without limits.' },
  {
    icon: ['M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4'],
    title: 'Advanced filters',
    sub: 'Find matches that fit your vibe.',
  },
  {
    icon: ['M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z', 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'],
    title: 'See who likes you',
    sub: 'Know who’s interested in you.',
  },
  {
    icon: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'],
    title: 'Get a reminder',
    sub: 'We’ll notify you before the plan renews.',
  },
];

const clean = (price: string) => price.replace(/\.00$/, '');

/** Hard paywall for male users without active premium. Rendered in place of the home tabs. */
export const MaleTrialScreen: React.FC = () => {
  const colors = useThemeColors();
  const styles = useStyles(getStyles);

  const [offer, setOffer] = useState<SubscriptionOfferInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);

  const loadOffer = useCallback(async () => {
    setLoading(true);
    setOffer(await getSubscriptionOffer());
    setLoading(false);
  }, []);

  useEffect(() => {
    loadOffer();
  }, [loadOffer]);

  // Prices come localized from Google Play (e.g. ₹9) per the user's Play country.
  const intro = clean(offer?.introPrice ?? '₹9');
  const base = clean(offer?.basePrice ?? '₹499');
  const hasTrial = offer?.hasTrial ?? true;

  const onStart = async () => {
    if (!offer) {
      AppAlert.alert('Plan unavailable', 'Could not load the plan from Google Play. Please install the app from the Play Store and try again.', [
        { text: 'Retry', onPress: loadOffer },
      ]);
      return;
    }
    setBuying(true);
    await buySubscription(offer.offerToken); // on success the store user turns premium and the gate opens
    setBuying(false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.brand}>
        <Image source={logo} style={styles.logo} />
        <Text style={styles.brandText}>Hemsely</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>
          {hasTrial ? 'Start Trial for ' : 'Go Premium for '}
          {hasTrial && <Text style={styles.strike}>{base}</Text>}
        </Text>
        <Text style={styles.bigPrice}>{hasTrial ? intro : base}</Text>
        <Text style={styles.subtitle}>
          Join 2 Lakh+ people finding meaningful connections on <Text style={styles.bold}>Hemsely</Text>
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Find real <Text style={{ color: colors.primary }}>connections</Text> on Hemsely
          </Text>
          <Text style={styles.cardSub}>Unlock premium features and meet people who’re looking for something real.</Text>
          <View style={styles.cardBar} />
        </View>

        {FEATURES.map((f) => (
          <View key={f.title} style={styles.feature}>
            <View style={styles.featureIcon}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.primary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                {f.icon.map((d) => (
                  <Path key={d} d={d} />
                ))}
              </Svg>
            </View>
            <View style={styles.featureText}>
              <Text style={styles.featureTitle}>{f.title}</Text>
              <Text style={styles.featureSub}>{f.sub}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <Text style={styles.disclosure}>
          {hasTrial
            ? `${intro} for ${offer?.trialDays ?? 7} days, then ${base}/month. Auto-renews via Google Play autopay.`
            : `${base}/month. Auto-renews via Google Play autopay.`}
        </Text>
        <TouchableOpacity style={styles.button} onPress={onStart} disabled={buying || loading} activeOpacity={0.85}>
          {buying || loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <View style={styles.buttonRow}>
              <Text style={styles.buttonText}>{hasTrial ? 'Start Trial' : `Subscribe ${base}/month`}</Text>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.white} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <Path d="M5 12h14M12 5l7 7-7 7" />
              </Svg>
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity onPress={() => Linking.openURL(MANAGE_SUBS_URL)}>
          <Text style={styles.cancel}>Cancel the plan anytime</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const getStyles = (c: typeof lightColors) =>
  StyleSheet.create({
    // Compact sizes so the whole paywall fits one ~720dp-tall phone screen without scrolling.
    safe: { flex: 1, backgroundColor: c.background },
    brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
    logo: { width: 28, height: 28, borderRadius: 7, marginRight: 8 },
    brandText: { fontSize: 22, fontWeight: '700', color: c.text },
    content: { paddingHorizontal: 20, paddingBottom: 8 },
    title: { fontSize: 26, fontWeight: '800', color: c.text, textAlign: 'center', marginTop: 8 },
    strike: { color: c.textMuted, textDecorationLine: 'line-through' },
    bigPrice: { fontSize: 70, fontWeight: '900', color: c.primary, textAlign: 'center', lineHeight: 82 },
    subtitle: { fontSize: 15, color: c.textSecondary, textAlign: 'center', lineHeight: 21, marginHorizontal: 12 },
    bold: { fontWeight: '700', color: c.text },
    card: { backgroundColor: c.primaryLight, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 18, marginTop: 18, marginBottom: 4 },
    cardTitle: { fontSize: 21, fontWeight: '800', color: c.text, lineHeight: 27 },
    cardSub: { fontSize: 14, color: c.textSecondary, marginTop: 6, lineHeight: 19 },
    cardBar: { width: 48, height: 4, borderRadius: 2, backgroundColor: c.primary, opacity: 0.6, marginTop: 12 },
    feature: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
    featureIcon: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: c.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 14,
    },
    featureText: { flex: 1 },
    featureTitle: { fontSize: 16, fontWeight: '700', color: c.text },
    featureSub: { fontSize: 13.5, color: c.textSecondary, marginTop: 2 },
    footer: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 6, backgroundColor: c.background },
    disclosure: { fontSize: 11, color: c.textMuted, textAlign: 'center', marginBottom: 8 },
    button: { backgroundColor: c.primary, borderRadius: 28, height: 52, alignItems: 'center', justifyContent: 'center' },
    buttonRow: { flexDirection: 'row', alignItems: 'center' },
    buttonText: { fontSize: 18, fontWeight: '700', color: c.white, marginRight: 8 },
    cancel: { fontSize: 13, color: c.textSecondary, textAlign: 'center', marginTop: 8 },
  });
