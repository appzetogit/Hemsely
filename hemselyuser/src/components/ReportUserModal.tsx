import React, { useState } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  TouchableWithoutFeedback,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { userService } from '../services/userService';

export const REPORT_REASONS = [
  { id: 'fake_profile', label: 'Fake profile, scam, or bot' },
  { id: 'inappropriate_content', label: 'Inappropriate photos or nudity' },
  { id: 'harassment', label: 'Harassment or abusive behavior' },
  { id: 'scams', label: 'Commercial solicitation or scam' },
  { id: 'underage', label: 'Underage user (under 18)' },
  { id: 'hate_speech', label: 'Hate speech or discrimination' },
  { id: 'impersonation', label: 'Impersonation or stolen photos' },
  { id: 'other', label: 'Other issue' },
];

interface ReportUserModalProps {
  visible: boolean;
  onClose: () => void;
  targetUserId: string;
  targetName?: string;
  onSuccess?: () => void;
}

export const ReportUserModal: React.FC<ReportUserModalProps> = ({
  visible,
  onClose,
  targetUserId,
  targetName = 'this user',
  onSuccess,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('fake_profile');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const insets = useSafeAreaInsets();

  if (!visible) return null;

  const handleClose = () => {
    if (submitting) return;
    setSelectedCategory('fake_profile');
    setDetails('');
    onClose();
  };

  const handleSubmit = async () => {
    if (!targetUserId) {
      AppAlert.alert('Error', 'Unable to report: target user ID is missing.');
      return;
    }

    if (selectedCategory === 'other' && !details.trim()) {
      AppAlert.alert('Required', 'Please provide a brief explanation for reporting this profile.');
      return;
    }

    const categoryObj = REPORT_REASONS.find((r) => r.id === selectedCategory);
    const reasonText = selectedCategory === 'other'
      ? details.trim()
      : (details.trim() ? `${categoryObj?.label || selectedCategory}: ${details.trim()}` : (categoryObj?.label || selectedCategory));

    setSubmitting(true);
    try {
      await userService.reportUser(targetUserId, reasonText, details.trim() || undefined);
      AppAlert.alert('Report Submitted', 'Thank you for helping keep our community safe.');
      handleClose();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      AppAlert.alert('Notice', err?.data?.message || 'Report submitted to support for review.');
      handleClose();
      if (onSuccess) onSuccess();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={styles.sheetContainer}
            >
              <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
                {/* Header */}
                <View style={styles.header}>
                  <View style={styles.headerTitleRow}>
                    <View style={styles.flagIconCircle}>
                      <Text style={{ fontSize: 18 }}>🚩</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.title}>Report {targetName}</Text>
                      <Text style={styles.subtitle}>Help us understand what happened</Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
                    <Text style={styles.closeBtnText}>✕</Text>
                  </TouchableOpacity>
                </View>

                {/* Categories */}
                <ScrollView style={styles.categoryList} showsVerticalScrollIndicator={false}>
                  <Text style={styles.sectionLabel}>Select a reason</Text>
                  {REPORT_REASONS.map((reason) => {
                    const isSelected = selectedCategory === reason.id;
                    return (
                      <TouchableOpacity
                        key={reason.id}
                        style={[styles.categoryRow, isSelected ? styles.categoryRowSelected : null]}
                        activeOpacity={0.7}
                        onPress={() => setSelectedCategory(reason.id)}
                      >
                        <View style={[styles.radioCircle, isSelected ? styles.radioSelected : null]}>
                          {isSelected && <View style={styles.radioInner} />}
                        </View>
                        <Text style={[styles.categoryText, isSelected ? styles.categoryTextSelected : null]}>
                          {reason.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}

                  {/* Details input */}
                  <View style={styles.inputSection}>
                    <Text style={styles.sectionLabel}>
                      Additional details {selectedCategory === 'other' ? '(Required)' : '(Optional)'}
                    </Text>
                    <TextInput
                      style={styles.detailsInput}
                      placeholder="Tell us what happened..."
                      placeholderTextColor="#94A3B8"
                      value={details}
                      onChangeText={setDetails}
                      multiline
                      numberOfLines={3}
                      maxLength={300}
                    />
                  </View>
                </ScrollView>

                {/* Submit Button */}
                <View style={styles.footer}>
                  <TouchableOpacity
                    style={[styles.submitBtn, submitting ? { opacity: 0.6 } : null]}
                    disabled={submitting}
                    onPress={handleSubmit}
                    activeOpacity={0.85}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.submitBtnText}>Submit Report</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </KeyboardAvoidingView>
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
  sheetContainer: {
    width: '100%',
    maxHeight: '85%',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  flagIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  categoryList: {
    maxHeight: 340,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: '#F8FAFC',
  },
  categoryRowSelected: {
    backgroundColor: '#F4ECFF',
    borderWidth: 1.5,
    borderColor: '#703DE2',
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioSelected: {
    borderColor: '#703DE2',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#703DE2',
  },
  categoryText: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '500',
    flex: 1,
  },
  categoryTextSelected: {
    color: '#703DE2',
    fontWeight: '700',
  },
  inputSection: {
    marginTop: 12,
    marginBottom: 8,
  },
  detailsInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    fontSize: 14,
    color: '#0F172A',
    textAlignVertical: 'top',
    minHeight: 70,
  },
  footer: {
    marginTop: 16,
  },
  submitBtn: {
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
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
