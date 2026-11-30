import React, { useState, useEffect } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { supportService } from '../../services/supportService';
import { BackButton } from '../../components/BackButton';
import { colors } from '../../theme/colors';

export const SupportScreen: React.FC = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const [categories, setCategories] = useState<string[]>([
    'Account & Login',
    'Billing & Subscriptions',
    'Matches & Chat',
    'Safety & Reporting',
    'Other Issue',
  ]);
  const [selectedCategory, setSelectedCategory] = useState('Account & Login');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [myTickets, setMyTickets] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'create' | 'tickets'>('create');

  useEffect(() => {
    const loadSupport = async () => {
      try {
        const [configRes, ticketsRes] = await Promise.all([
          supportService.getConfig(),
          supportService.getMyTickets(),
        ]);
        if (configRes?.categories) {
          setCategories(configRes.categories);
        }
        if (ticketsRes?.tickets) {
          setMyTickets(ticketsRes.tickets);
        }
      } catch {
        // use defaults
      }
    };
    loadSupport();
  }, []);

  const handleSubmit = async () => {
    if (!subject.trim() || !message.trim()) {
      AppAlert.alert('Required', 'Please enter a subject and describe your issue.');
      return;
    }

    setSubmitting(true);

    try {
      await supportService.createTicket(
        selectedCategory,
        subject.trim(),
        message.trim()
      );
      AppAlert.alert(
        'Ticket Submitted',
        'Our support team will review your request and get back to you.'
      );
      setSubject('');
      setMessage('');
      setActiveTab('tickets');

      // Refresh tickets
      const res = await supportService.getMyTickets();
      if (res?.tickets) setMyTickets(res.tickets);
    } catch (err: any) {
      AppAlert.alert('Error', err?.data?.message || 'Failed to submit ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton variant="header" fallbackRoute="Settings" />
        <Text style={styles.pageTitle}>Help & Support</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'create' ? styles.tabActive : null]}
          onPress={() => setActiveTab('create')}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'create' ? styles.tabTextActive : null,
            ]}
          >
            Submit Request
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'tickets' ? styles.tabActive : null]}
          onPress={() => setActiveTab('tickets')}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'tickets' ? styles.tabTextActive : null,
            ]}
          >
            My Tickets ({myTickets.length})
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'create' ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionTitle}>Category</Text>
          <View style={styles.categoriesRow}>
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryChip, isSelected ? styles.categoryChipSelected : null]}
                  onPress={() => setSelectedCategory(cat)}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      isSelected ? styles.categoryTextSelected : null,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionTitle}>Subject</Text>
          <TextInput
            style={styles.subjectInput}
            placeholder="Brief summary of the issue"
            placeholderTextColor="#94A3B8"
            value={subject}
            onChangeText={setSubject}
          />

          <Text style={styles.sectionTitle}>Description</Text>
          <TextInput
            style={styles.messageInput}
            placeholder="Please provide details about what went wrong..."
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={5}
            value={message}
            onChangeText={setMessage}
          />

          <View style={[styles.bottomBtnArea, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
            <TouchableOpacity
              style={styles.submitBtn}
              disabled={submitting}
              onPress={handleSubmit}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Submit Ticket</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {myTickets.length > 0 ? (
            myTickets.map((t) => (
              <View key={t._id || t.id} style={styles.ticketCard}>
                <View style={styles.ticketHeader}>
                  <Text style={styles.ticketCategory}>{t.category}</Text>
                  <View
                    style={[
                      styles.statusPill,
                      t.status === 'resolved' ? styles.statusResolved : styles.statusOpen,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        t.status === 'resolved' ? styles.statusTextResolved : null,
                      ]}
                    >
                      {t.status || 'Open'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.ticketSubject}>{t.subject}</Text>
                <Text style={styles.ticketMessage}>{t.message}</Text>
                <Text style={styles.ticketDate}>
                  {new Date(t.createdAt).toLocaleDateString()}
                </Text>
              </View>
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyEmoji}>🎫</Text>
              <Text style={styles.emptyTitle}>No support tickets</Text>
              <Text style={styles.emptySubtitle}>
                You haven't submitted any support requests yet.
              </Text>
            </View>
          )}
        </ScrollView>
      )}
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
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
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
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  tab: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
    marginTop: 14,
  },
  categoriesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  categoryChipSelected: {
    backgroundColor: '#F3EBFF',
    borderColor: colors.primary,
  },
  categoryText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  categoryTextSelected: {
    color: colors.primary,
    fontWeight: '700',
  },
  subjectInput: {
    height: 50,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#0F172A',
  },
  messageInput: {
    minHeight: 120,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
    textAlignVertical: 'top',
    fontSize: 15,
    color: '#0F172A',
  },
  bottomBtnArea: {
    marginTop: 28,
  },
  submitBtn: {
    width: '100%',
    height: 54,
    backgroundColor: colors.primary,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  ticketCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  ticketCategory: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusOpen: {
    backgroundColor: '#FEF3C7',
  },
  statusResolved: {
    backgroundColor: '#D1FAE5',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  statusTextResolved: {
    color: '#047857',
  },
  ticketSubject: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  ticketMessage: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
  },
  ticketDate: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
});

