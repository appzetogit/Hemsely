import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton } from '../../components/BackButton';

export const TermsOfServiceScreen: React.FC = () => {

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <BackButton variant="header" fallbackRoute="Settings" />
        <Text style={styles.pageTitle}>Terms of Service</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.heading}>1. Eligibility</Text>
        <Text style={styles.paragraph}>
          You must be at least 18 years of age to create an account on Hemsely and use the Service. By creating an account, you represent and warrant that you are at least 18 years old.
        </Text>

        <Text style={styles.heading}>2. Community Rules & Safety</Text>
        <Text style={styles.paragraph}>
          You agree to treat all members with respect. Hate speech, harassment, impersonation, unsolicited commercial messages, and abusive behavior will result in immediate and permanent account suspension.
        </Text>

        <Text style={styles.heading}>3. Subscriptions & Purchases</Text>
        <Text style={styles.paragraph}>
          In-app purchases including Hemsely Gold subscriptions and Profile Boosts are processed through Google Play In-App Billing and are subject to Google Play Terms of Service.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: { padding: 6 },
  backArrow: { fontSize: 22, color: '#334155', fontWeight: '600' },
  pageTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  content: { padding: 24, paddingBottom: 40 },
  heading: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginTop: 16, marginBottom: 8 },
  paragraph: { fontSize: 14, color: '#64748B', lineHeight: 22, marginBottom: 12 },
});

