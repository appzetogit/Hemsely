import React, { useEffect, useRef, useState } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  ScrollView,
  Modal,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { launchImageLibrary } from 'react-native-image-picker';
import { useAuthStore } from '../../stores/authStore';
import { userService } from '../../services/userService';
import {
  RELATIONSHIP_GOALS,
  DRINKING_OPTIONS,
  SMOKING_OPTIONS,
  RELIGION_OPTIONS,
  EDUCATION_OPTIONS,
  LANGUAGE_OPTIONS,
} from '../../utils/constants';
import { colors } from '../../theme/colors';
import { BackButton } from '../../components/BackButton';
import { VerifiedBadge } from '../../components/VerifiedBadge';
import { getFullMediaUrl } from '../../config/env';
import { OptionPickerModal, Option } from '../../components/OptionPickerModal';
import { DiscoveryProfileCard } from '../../components/DiscoveryProfileCard';
import { HeightPickerModal, heightToInches, inchesLabel } from '../../components/HeightPickerModal';

const DEFAULT_QUESTIONS = [
  { question: 'My favorite way to do nothing is', answer: '' },
  { question: "I'll never forget the time I", answer: '' },
  { question: 'The last note i wrote on my phone says', answer: '' },
];

const toOpt = (v: string): Option => ({ value: v, label: v });
type PickerKey = 'education' | 'languages' | 'goal' | 'religion' | 'drinking' | 'smoking';

// Single-select pickers open one after another until an empty one is filled
const PICKER_CHAIN: PickerKey[] = ['education', 'goal', 'religion', 'drinking', 'smoking'];

const INTERESTED_OPTIONS = [
  { id: 'male', label: 'Men' },
  { id: 'female', label: 'Women' },
];

export const EditProfileScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { user, updateUser } = useAuthStore();
  const insets = useSafeAreaInsets();

  // Form Fields
  const [bio, setBio] = useState(user?.bio || '');
  const [interestedIn, setInterestedIn] = useState<string>(() => {
    const arr = (user?.interestedIn || []).map((g: string) => String(g).toLowerCase());
    // Legacy 'both' / multi values show nothing selected until the user picks one
    return arr.length === 1 && (arr[0] === 'male' || arr[0] === 'female') ? arr[0] : '';
  });
  const [profession, setProfession] = useState(user?.profession || '');
  const [company, setCompany] = useState(user?.company || '');
  const [heightIn, setHeightIn] = useState<number | null>(heightToInches(user?.height));
  const [heightPickerOpen, setHeightPickerOpen] = useState(false);
  const [languages, setLanguages] = useState<string[]>(
    Array.isArray(user?.languages)
      ? user.languages
      : user?.languages
        ? String(user.languages).split(',').map((l) => l.trim()).filter(Boolean)
        : []
  );
  const [relationshipGoal, setRelationshipGoal] = useState(
    user?.relationshipGoal || 'Long term partner'
  );
  const [drinkingStatus, setDrinkingStatus] = useState(user?.drinkingStatus || '');
  const [smokingStatus, setSmokingStatus] = useState(user?.smokingStatus || '');
  const [religion, setReligion] = useState(user?.religion || '');
  const [education, setEducation] = useState(user?.education || '');
  const [interests, setInterests] = useState<string[]>(user?.interests || []);
  const [picker, setPicker] = useState<PickerKey | null>(null);

  // Interests come back from the Interests screen via route params
  const route = useRoute<any>();
  useEffect(() => {
    if (route.params?.interests) setInterests(route.params.interests);
  }, [route.params?.interests]);

  const pickers: Record<PickerKey, { title: string; options: Option[]; selected: string[]; multi?: boolean; set: (v: string[]) => void }> = {
    education: { title: 'Education', options: EDUCATION_OPTIONS.map(toOpt), selected: [education], set: (v) => setEducation(v[0] || '') },
    languages: {
      title: 'Languages',
      multi: true,
      options: [...new Set([...LANGUAGE_OPTIONS, ...languages])].map(toOpt),
      selected: languages,
      set: setLanguages,
    },
    goal: {
      title: 'Looking for',
      options: RELATIONSHIP_GOALS.map((g) => ({ value: g.id, label: `${g.emoji}  ${g.title}` })),
      selected: [relationshipGoal],
      set: (v) => v[0] && setRelationshipGoal(v[0]),
    },
    religion: { title: 'Religion', options: RELIGION_OPTIONS.map(toOpt), selected: [religion], set: (v) => setReligion(v[0] || '') },
    drinking: { title: 'Drinking', options: DRINKING_OPTIONS.map(toOpt), selected: [drinkingStatus], set: (v) => setDrinkingStatus(v[0] || '') },
    smoking: { title: 'Smoking', options: SMOKING_OPTIONS.map(toOpt), selected: [smokingStatus], set: (v) => setSmokingStatus(v[0] || '') },
  };

  const renderSelect = (key: PickerKey, display: string) => (
    <TouchableOpacity style={[styles.textInput, styles.selectField]} onPress={() => setPicker(key)} activeOpacity={0.8}>
      <Text style={[styles.selectText, !display && styles.selectPlaceholder]} numberOfLines={1}>
        {display || `Select ${pickers[key].title.toLowerCase()}`}
      </Text>
      <Text style={styles.selectChevron}>›</Text>
    </TouchableOpacity>
  );

  // Prompts / Questions
  const [prompts, setPrompts] = useState<{ question: string; answer: string }[]>(() => {
    if (user?.prompts && Array.isArray(user.prompts) && user.prompts.length > 0) {
      return DEFAULT_QUESTIONS.map((dq) => {
        const saved = user.prompts?.find((p: any) => p.question === dq.question);
        return saved ? { question: dq.question, answer: saved.answer || '' } : dq;
      });
    }
    return DEFAULT_QUESTIONS;
  });

  // Photos
  const [photos, setPhotos] = useState<(string | null)[]>(() => {
    const list: (string | null)[] = [null, null, null, null, null, null];
    let idx = 0;
    if (user?.profilePicture) {
      list[idx++] = getFullMediaUrl(user.profilePicture);
    }
    if (user?.galleryImages && Array.isArray(user.galleryImages)) {
      user.galleryImages.forEach((img: any) => {
        if (idx < 6) {
          const u = typeof img === 'string' ? img : img?.url;
          if (u) {
            const resolved = getFullMediaUrl(u);
            if (!list.includes(resolved)) {
              list[idx++] = resolved;
            }
          }
        }
      });
    }
    return list;
  });

  const handlePickPhoto = async (index: number) => {
    try {
      const res = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.8,
        maxWidth: 1280,
        maxHeight: 1280,
      });
      const uri = res.assets?.[0]?.uri;
      const userId = user?._id || user?.id;
      if (!uri || !userId) return;
      setPhotoAt(index, uri);
      try {
        const up =
          index === 0
            ? await userService.uploadProfilePicture(userId, uri)
            : await userService.uploadGalleryImages(userId, [uri]);
        if (up?.user) {
          updateUser(up.user);
          // Swap the local file uri for the server url so a later remove can match it
          const serverUrl =
            index === 0 ? up.user.profilePicture : up.user.galleryImages?.[up.user.galleryImages.length - 1]?.url;
          if (serverUrl) setPhotoAt(index, getFullMediaUrl(serverUrl));
        }
      } catch {
        setPhotoAt(index, null);
        AppAlert.alert('Error', 'Photo upload failed. Please try again.');
      }
    } catch {
      // picker cancelled / failed
    }
  };

  const setPhotoAt = (index: number, value: string | null) =>
    setPhotos((prev) => {
      const copy = [...prev];
      copy[index] = value;
      return copy;
    });

  const handleRemovePhoto = async (index: number) => {
    const uri = photos[index];
    const current: any = useAuthStore.getState().user;
    const userId = current?._id || current?.id;
    if (!uri || !userId) return;
    setPhotoAt(index, null);
    try {
      let res: any;
      if (current.profilePicture && getFullMediaUrl(current.profilePicture) === uri) {
        res = await userService.updateProfile({ profilePicture: '' } as any);
      } else {
        const img = (current.galleryImages || []).find(
          (g: any) => g?._id && getFullMediaUrl(g.url) === uri
        );
        if (img) res = await userService.deleteGalleryImage(userId, img._id);
      }
      if (res?.user) updateUser(res.user);
    } catch {
      setPhotoAt(index, uri);
      AppAlert.alert('Error', 'Could not remove photo. Please try again.');
    }
  };

  const updatePromptAnswer = (index: number, answerText: string) => {
    setPrompts((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], answer: answerText };
      return copy;
    });
  };

  const handleSave = async () => {
    try {
      const payload: any = {
        bio: bio.trim(),
        ...(interestedIn ? { interestedIn: [interestedIn] } : {}),
        profession: profession.trim(),
        company: company.trim(),
        relationshipGoal,
        drinkingStatus,
        smokingStatus,
        religion,
        education,
        interests,
        languages,
        prompts: prompts.map(({ question, answer }) => ({
          question,
          answer: answer.trim(),
        })),
      };

      if (heightIn) {
        payload.height = { value: Number((heightIn / 12).toFixed(4)), unit: 'ft' };
      }

      const res = await userService.updateProfile(payload);
      if (res?.user) {
        updateUser(res.user);
      } else {
        updateUser(payload);
      }
    } catch (err: any) {
      AppAlert.alert('Error', err?.data?.message || err?.message || 'Failed to update profile.');
    }
  };

  // Auto-save: debounce edits, flush a pending save when leaving the screen
  const saveRef = useRef(handleSave);
  saveRef.current = handleSave;
  const pendingSave = useRef(false);
  const isFirstRun = useRef(true);
  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    pendingSave.current = true;
    const t = setTimeout(() => {
      pendingSave.current = false;
      saveRef.current();
    }, 800);
    return () => clearTimeout(t);
  }, [bio, interestedIn, profession, company, heightIn, languages, relationshipGoal, drinkingStatus, smokingStatus, religion, education, interests, prompts]);
  useEffect(() => () => {
    if (pendingSave.current) saveRef.current();
  }, []);

  const pickerValues: Record<PickerKey, string> = {
    education,
    languages: languages.join(','),
    goal: relationshipGoal,
    religion,
    drinking: drinkingStatus,
    smoking: smokingStatus,
  };

  const handlePicked = (key: PickerKey, v: string[]) => {
    pickers[key].set(v);
    if (pickers[key].multi) return;
    const idx = PICKER_CHAIN.indexOf(key);
    const next = PICKER_CHAIN.slice(idx + 1).find((k) => !pickerValues[k]);
    setPicker(next || null);
  };

  // Preview: how others see this profile on the People (home) feed, using unsaved edits too
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewKey, setPreviewKey] = useState(0); // remount card if it gets swiped away
  const previewUser: any = {
    ...user,
    bio,
    profession,
    company,
    relationshipGoal,
    drinkingStatus,
    smokingStatus,
    religion,
    education,
    interests,
    languages,
    prompts,
    ...(heightIn ? { height: { value: heightIn / 12, unit: 'ft' } } : {}),
    profilePicture: photos[0] || '',
    galleryImages: photos.slice(1).filter(Boolean).map((url) => ({ url })),
  };

  const isVerified = user?.isVerified || user?.selfieStatus === 'approved';
  const isPendingVerification = user?.selfieStatus === 'pending';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <BackButton variant="header" fallbackRoute="MainTabs" />

        <Text style={styles.pageTitle}>Edit Profile</Text>

        <TouchableOpacity
          style={styles.saveHeaderBtn}
          onPress={() => setPreviewOpen(true)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.saveHeaderText}>Preview</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Verification Status Banner */}
        {isVerified ? (
          <View style={styles.verifiedBanner}>
            <VerifiedBadge size={20} />
            <Text style={styles.verifiedBannerText}>
              Profile Verified with Blue Tick
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.verifyCtaBanner}
            onPress={() => navigation.navigate('SelfieVerification', { fromProfile: true })}
            activeOpacity={0.85}
          >
            <View style={styles.verifyCtaLeft}>
              <Text style={styles.verifyCtaTitle}>Get Verified Badge 🛡️</Text>
              <Text style={styles.verifyCtaDesc}>
                {isPendingVerification
                  ? '⏳ Selfie under review — tap to retake'
                  : 'Take a quick 5-second selfie to get verified!'}
              </Text>
            </View>
            <Text style={styles.verifyCtaBtn}>Verify ›</Text>
          </TouchableOpacity>
        )}

        {/* Photo Slots */}
        <Text style={styles.sectionHeading}>Photos (up to 6)</Text>
        <View style={styles.photosGrid}>
          {photos.map((uri, idx) => (
            <View key={idx} style={styles.photoSlot}>
              {uri ? (
                <View style={styles.filledPhoto}>
                  <Image
                    source={{ uri: getFullMediaUrl(uri) || uri }}
                    style={styles.photoImg}
                  />
                  {idx === 0 && (
                    <View style={styles.mainBadge}>
                      <Text style={styles.mainBadgeText}>Main</Text>
                    </View>
                  )}
                  <TouchableOpacity
                    style={styles.removePhotoBtn}
                    onPress={() => handleRemovePhoto(idx)}
                  >
                    <Text style={styles.removePhotoText}>✕</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.emptyPhoto}
                  onPress={() => handlePickPhoto(idx)}
                >
                  <Text style={styles.plusIcon}>+</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>

        {/* Basic Information */}
        <Text style={styles.sectionHeading}>Basic Information</Text>

        {/* Interested In */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Interested in</Text>
          <View style={styles.chipsRow}>
            {INTERESTED_OPTIONS.map((g) => (
              <TouchableOpacity
                key={g.id}
                style={[
                  styles.chip,
                  interestedIn === g.id ? styles.chipSelected : null,
                ]}
                onPress={() => setInterestedIn(g.id)}
              >
                <Text
                  style={[
                    styles.chipText,
                    interestedIn === g.id ? styles.chipTextSelected : null,
                  ]}
                >
                  {g.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Bio */}
        <Text style={styles.sectionHeading}>About me</Text>
        <TextInput
          style={styles.bioInput}
          placeholder="Write a short bio to introduce yourself..."
          placeholderTextColor="#94A3B8"
          multiline
          maxLength={500}
          value={bio}
          onChangeText={setBio}
        />
        <Text style={styles.charCounter}>{bio.length} / 500</Text>

        {/* Work & Education */}
        <Text style={styles.sectionHeading}>Work & Education</Text>
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Profession / Job Title</Text>
          <TextInput
            style={styles.textInput}
            placeholder="e.g. Software Engineer"
            placeholderTextColor="#94A3B8"
            value={profession}
            onChangeText={setProfession}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Company</Text>
          <TextInput
            style={styles.textInput}
            placeholder="e.g. Google"
            placeholderTextColor="#94A3B8"
            value={company}
            onChangeText={setCompany}
          />
        </View>

        {/* Education options */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Education</Text>
          {renderSelect('education', education)}
        </View>

        {/* Height */}
        <Text style={styles.sectionHeading}>Height</Text>
        <TouchableOpacity style={styles.textInput} onPress={() => setHeightPickerOpen(true)}>
          <Text style={{ fontSize: 15, color: heightIn ? '#1E293B' : '#94A3B8' }}>
            {heightIn ? inchesLabel(heightIn) : 'Select height'}
          </Text>
        </TouchableOpacity>
        <HeightPickerModal
          visible={heightPickerOpen}
          inches={heightIn}
          onClose={() => setHeightPickerOpen(false)}
          onSelect={setHeightIn}
        />

        {/* Languages */}
        <Text style={styles.sectionHeading}>Languages</Text>
        {renderSelect('languages', languages.join(', '))}

        {/* Prompts / Profile Questions */}
        <Text style={styles.sectionHeading}>Personality Prompts</Text>
        <Text style={styles.subHeadingText}>
          Answer these 3 prompts to let matches get to know you better.
        </Text>
        {prompts.map((p, idx) => (
          <View key={idx} style={styles.promptInputBlock}>
            <Text style={styles.promptLabel}>“{p.question}”</Text>
            <TextInput
              style={styles.promptTextInput}
              placeholder="Write your answer..."
              placeholderTextColor="#94A3B8"
              multiline
              maxLength={200}
              value={p.answer}
              onChangeText={(txt) => updatePromptAnswer(idx, txt)}
            />
          </View>
        ))}

        {/* Relationship Goal */}
        <Text style={styles.sectionHeading}>Looking for</Text>
        {renderSelect('goal', ((g) => (g ? `${g.emoji}  ${g.title}` : ''))(RELATIONSHIP_GOALS.find((g) => g.id === relationshipGoal)))}

        {/* Religion */}
        <Text style={styles.sectionHeading}>Religion</Text>
        {renderSelect('religion', religion)}

        {/* Drinking & Smoking */}
        <Text style={styles.sectionHeading}>Lifestyle Habits</Text>
        <Text style={styles.inputLabel}>Drinking</Text>
        {renderSelect('drinking', drinkingStatus)}

        <Text style={[styles.inputLabel, { marginTop: 12 }]}>Smoking</Text>
        {renderSelect('smoking', smokingStatus)}

        {/* Interests */}
        <Text style={styles.sectionHeading}>Interests</Text>
        <TouchableOpacity
          style={[styles.textInput, styles.selectField]}
          activeOpacity={0.8}
          onPress={() => navigation.navigate('Interests', { fromProfile: true, selected: interests })}
        >
          <Text style={[styles.selectText, !interests.length && styles.selectPlaceholder]} numberOfLines={2}>
            {interests.length ? interests.join(', ') : 'Select interests'}
          </Text>
          <Text style={styles.selectChevron}>›</Text>
        </TouchableOpacity>

        {picker && (
          <OptionPickerModal
            key={picker}
            visible
            title={pickers[picker].title}
            options={pickers[picker].options}
            selected={pickers[picker].selected.filter(Boolean)}
            multi={pickers[picker].multi}
            onClose={() => setPicker(null)}
            onDone={(v) => handlePicked(picker, v)}
          />
        )}
      </ScrollView>

      <Modal visible={previewOpen} animationType="slide" onRequestClose={() => setPreviewOpen(false)}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <SafeAreaView style={styles.container}>
            <View style={styles.topBar}>
              <TouchableOpacity
                onPress={() => setPreviewOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.previewBack}>‹</Text>
              </TouchableOpacity>
              <Text style={styles.pageTitle}>Profile Preview</Text>
              <View style={{ width: 24 }} />
            </View>
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }}>
              <DiscoveryProfileCard
                key={previewKey}
                user={previewUser}
                onSwipeLeft={() => setPreviewKey((k) => k + 1)}
                onSwipeRight={() => setPreviewKey((k) => k + 1)}
              />
            </ScrollView>
          </SafeAreaView>
        </GestureHandlerRootView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  selectField: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectText: { flex: 1, fontSize: 15, color: '#1E293B' },
  selectPlaceholder: { color: '#94A3B8' },
  selectChevron: { fontSize: 22, color: '#94A3B8', marginLeft: 8 },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  saveHeaderBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  previewBack: {
    fontSize: 32,
    lineHeight: 32,
    color: '#0F172A',
    width: 24,
  },
  saveHeaderText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },
  verifiedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  verifiedBannerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  pendingBanner: {
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  pendingBannerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
  },
  verifyCtaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F3EBFF',
    padding: 14,
    borderRadius: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E9D5FF',
  },
  verifyCtaLeft: {
    flex: 1,
  },
  verifyCtaTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#6F3BCE',
  },
  verifyCtaDesc: {
    fontSize: 12,
    color: '#7C3AED',
    marginTop: 2,
  },
  verifyCtaBtn: {
    fontSize: 16,
    fontWeight: '800',
    color: '#6F3BCE',
    paddingLeft: 10,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 20,
    marginBottom: 10,
  },
  subHeadingText: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
  },
  photosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  photoSlot: {
    width: '31%',
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  filledPhoto: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  photoImg: {
    width: '100%',
    height: '100%',
  },
  mainBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  mainBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePhotoText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  emptyPhoto: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusIcon: {
    fontSize: 24,
    color: '#94A3B8',
  },
  bioInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: '#0F172A',
    minHeight: 90,
    textAlignVertical: 'top',
    backgroundColor: '#FFFFFF',
  },
  charCounter: {
    textAlign: 'right',
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 4,
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipSmall: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipSelected: {
    backgroundColor: '#F3EBFF',
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  chipSmallText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
  },
  chipTextSelected: {
    color: colors.primary,
    fontWeight: '700',
  },
  promptInputBlock: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  promptLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  promptTextInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: '#0F172A',
    minHeight: 50,
    textAlignVertical: 'top',
  },
  bottomContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 28,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
