import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton } from '../../components/BackButton';

export const PrivacyPolicyScreen: React.FC = () => {

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <BackButton variant="header" fallbackRoute="Settings" />
        <Text style={styles.pageTitle}>Privacy Policy</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.heading}>1. Information We Collect</Text>
        <Text style={styles.paragraph}>
          We collect your phone number, name, date of birth, photos, gender preferences, and location data in order to provide our match-making discovery service and connect you with compatible singles nearby.
        </Text>

        <Text style={styles.heading}>2. Facial Recognition & Verification</Text>
        <Text style={styles.paragraph}>
          When you submit a live selfie for identity verification, we use Amazon Web Services (AWS) Rekognition to compare facial geometry against your uploaded profile picture. Verification data is strictly used for safety and preventing impersonation.
        </Text>

        <Text style={styles.heading}>3. Location Data</Text>
        <Text style={styles.paragraph}>
          Your location coordinates are stored to calculate distance between potential matches. Your precise exact coordinates are never shown to other users.
        </Text>

        <Text style={styles.heading}>4. Data Security</Text>
        <Text style={styles.paragraph}>
          All communications and media transmissions are encrypted in transit using industry-standard SSL/TLS protocols.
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

