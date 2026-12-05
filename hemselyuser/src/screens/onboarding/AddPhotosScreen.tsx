import React, { useState } from 'react';
import { AppAlert } from '@components/AppAlert';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Platform,
  Modal,
  TouchableWithoutFeedback,
  PermissionsAndroid,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { useAuthStore } from '../../stores/authStore';
import { userService } from '../../services/userService';
import { BackButton } from '../../components/BackButton';
import { colors } from '../../theme/colors';
import { getFullMediaUrl } from '../../config/env';

export const AddPhotosScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { photos: storedPhotos, setPhotos } = useOnboardingStore();
  const { user, updateUser } = useAuthStore();

  const [photos, setLocalPhotos] = useState<(string | null)[]>(
    storedPhotos && storedPhotos.length === 6
      ? storedPhotos
      : [null, null, null, null, null, null]
  );
  const [uploading, setUploading] = useState(false);

  // Bottom Sheet Modal State
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(null);

  const handleSelectSlot = (index: number) => {
    setActiveSlotIndex(index);
    setShowPickerModal(true);
  };

  const requestCameraPermission = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true;

    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CAMERA,
        {
          title: 'Camera Permission',
          message: 'Hemsely needs camera access so you can take a profile photo.',
          buttonPositive: 'Allow',
          buttonNegative: 'Deny',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (err) {
      console.warn('Camera permission request error:', err);
      return false;
    }
  };

  const openCamera = async (index: number) => {
    setShowPickerModal(false);

    // Short timeout allows the modal to smoothly dismiss before Android launches the Camera Intent
    setTimeout(async () => {
      try {
        const hasPermission = await requestCameraPermission();
        if (!hasPermission) {
          AppAlert.alert(
            'Permission Required',
            'Camera permission is required to capture photos. Please grant permission in your device Settings.'
          );
          return;
        }

        const result = await launchCamera({
          mediaType: 'photo',
          saveToPhotos: false,
          includeBase64: false,
          quality: 0.8,
          maxWidth: 1280,
          maxHeight: 1280,
        });

        if (!result || result.didCancel) return;

        if (result.errorCode) {
          if (result.errorCode === 'permission') {
            AppAlert.alert('Permission Denied', 'Camera permission was denied.');
          } else if (result.errorCode === 'camera_unavailable') {
            AppAlert.alert('Camera Unavailable', 'Camera is not available on this device.');
          } else {
            AppAlert.alert('Notice', result.errorMessage || 'Could not open camera.');
          }
          return;
        }

        const photoUri = result.assets?.[0]?.uri;
        if (photoUri) {
          setPhotoAt(index, photoUri);
        }
      } catch (err: any) {
        console.warn('Camera error:', err);
        AppAlert.alert('Error', 'Unable to capture photo. Please try choosing from gallery.');
      }
    }, 150);
  };

  const openGallery = async (index: number) => {
    setShowPickerModal(false);

    setTimeout(async () => {
      try {
        const result = await launchImageLibrary({
          mediaType: 'photo',
          selectionLimit: 1,
          includeBase64: false,
          quality: 0.8,
          maxWidth: 1280,
          maxHeight: 1280,
        });

        if (!result || result.didCancel) return;

        if (result.errorCode) {
          if (result.errorCode === 'permission') {
            AppAlert.alert('Permission Denied', 'Storage / gallery permission was denied.');
          } else {
            AppAlert.alert('Notice', result.errorMessage || 'Could not open photo library.');
          }
          return;
        }

        const photoUri = result.assets?.[0]?.uri;
        if (photoUri) {
          setPhotoAt(index, photoUri);
        }
      } catch (err: any) {
        console.warn('Gallery error:', err);
        AppAlert.alert('Error', 'Unable to select photo. Please try again.');
      }
    }, 150);
  };

  const setPhotoAt = (index: number, uri: string) => {
    const updated = [...photos];
    updated[index] = uri;
    setLocalPhotos(updated);
    setPhotos(updated);
  };

  const removePhotoAt = (index: number) => {
    const updated = [...photos];
    updated[index] = null;
    setLocalPhotos(updated);
    setPhotos(updated);
  };

  const handleContinue = async () => {
    const validPhotos = photos.filter((p): p is string => p !== null);
    if (validPhotos.length < 2) {
      AppAlert.alert('Photo Required', 'Please add at least 2 photos to proceed.');
      return;
    }

    setUploading(true);
    const userId = user?._id || user?.id;
    // Photos the server refused as nude/sexual (EXPLICIT_IMAGE); other failures still let the user continue
    const blocked: string[] = [];
    const collectBlocked = (err: any, uris: string[]) => {
      if (err?.data?.code === 'EXPLICIT_IMAGE') {
        (err.data.rejectedIndexes || []).forEach((i: number) => uris[i] && blocked.push(uris[i]));
      }
    };

    try {
      // 1. Upload first photo as profile picture in background if authenticated
      if (userId && validPhotos[0]) {
        try {
          const pRes = await userService.uploadProfilePicture(userId, validPhotos[0]);
          if (pRes?.user) {
            updateUser(pRes.user);
          }
        } catch (err) {
          collectBlocked(err, [validPhotos[0]]);
        }
      }

      // 2. Upload remaining gallery photos
      if (userId && validPhotos.length > 1) {
        try {
          const gRes = await userService.uploadGalleryImages(userId, validPhotos.slice(1), true);
          if (gRes?.user) {
            updateUser(gRes.user);
          }
        } catch (err) {
          collectBlocked(err, validPhotos.slice(1));
        }
      }

      if (blocked.length) {
        const cleaned = photos.map((p) => (p && blocked.includes(p) ? null : p));
        setLocalPhotos(cleaned);
        setPhotos(cleaned);
        AppAlert.alert(
          'Photo not allowed',
          'Nude or sexual photos are not allowed. We removed them — please add different photos.'
        );
        return;
      }

      setPhotos(photos);
      navigation.navigate('SelfieVerification');
    } catch {
      setPhotos(photos);
      navigation.navigate('SelfieVerification');
    } finally {
      setUploading(false);
    }
  };

  const uploadedCount = photos.filter(Boolean).length;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Bar with Back Button */}
      <View style={styles.topBar}>
        <BackButton fallbackRoute="GenderSelection" />
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Text style={styles.title}>Add your Photos</Text>
        <Text style={styles.subtitle}>
          Your first impression matters. Choose your best shots.
        </Text>

        {/* 6 Photo Grid (2 rows x 3 cols) */}
        <View style={styles.grid}>
          {photos.map((uri, idx) => (
            <View key={idx} style={styles.slotContainer}>
              {uri ? (
                <TouchableOpacity
                  style={styles.filledSlot}
                  activeOpacity={0.85}
                  onPress={() => handleSelectSlot(idx)}
                >
                  <Image source={{ uri: getFullMediaUrl(uri) || uri }} style={styles.photoImg} />
                  {idx === 0 && (
                    <View style={styles.mainBadge}>
                      <Text style={styles.mainBadgeText}>Main</Text>
                    </View>
                  )}
                  <TouchableOpacity
                    style={styles.removeBtn}
                    onPress={(e) => {
                      e.stopPropagation();
                      removePhotoAt(idx);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.removeBtnText}>✕</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.emptySlot, idx === 0 && uploadedCount === 0 && styles.emptySlotMain]}
                  onPress={() => handleSelectSlot(idx)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.plusCircle, idx === 0 && uploadedCount === 0 && styles.plusCircleMain]}>
                    <Text style={[styles.plusIcon, idx === 0 && uploadedCount === 0 && styles.plusIconMain]}>+</Text>
                  </View>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>
      </View>

      {/* Bottom Button above system nav */}
      <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <TouchableOpacity
          style={[
            styles.continueBtn,
            uploadedCount >= 2 ? styles.continueBtnActive : styles.continueBtnDisabled,
          ]}
          disabled={uploading || uploadedCount < 2}
          onPress={handleContinue}
          activeOpacity={0.85}
        >
          {uploading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.continueBtnText}>Continue</Text>
          )}
        </TouchableOpacity>

        <Text style={styles.hintText}>
          At least 2 photos required — add up to 6 to boost your profile
        </Text>
      </View>

      {/* Beautiful Photo Upload Bottom Sheet Modal */}
      <Modal
        visible={showPickerModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPickerModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowPickerModal(false)}>
          <View style={styles.sheetOverlay}>
            <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <View
                style={[
                  styles.sheetContent,
                  {
                    paddingBottom:
                      Platform.OS === 'android'
                        ? Math.max(insets.bottom, 48) + 36
                        : Math.max(insets.bottom, 24) + 20,
                  },
                ]}
              >
                {/* Drag handle */}
                <View style={styles.sheetHandle} />

                {/* Heading */}
                <Text style={styles.sheetTitle}>Upload Photo</Text>
                <Text style={styles.sheetSubtitle}>
                  Choose how you want to add your photo
                </Text>

                {/* Option 1: Take Photo */}
                <TouchableOpacity
                  style={styles.sheetOptionCard}
                  activeOpacity={0.7}
                  onPress={() => activeSlotIndex !== null && openCamera(activeSlotIndex)}
                >
                  <View style={styles.sheetOptionIconCircle}>
                    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
                        stroke="#6E36E4"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <Circle
                        cx="12"
                        cy="13"
                        r="4"
                        stroke="#6E36E4"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  </View>
                  <View style={styles.sheetOptionInfo}>
                    <Text style={styles.sheetOptionTitle}>Take Photo</Text>
                    <Text style={styles.sheetOptionDesc}>Use your camera to take a new picture</Text>
                  </View>
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M9 18l6-6-6-6"
                      stroke="#CBD5E1"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </TouchableOpacity>

                {/* Option 2: Choose from Gallery */}
                <TouchableOpacity
                  style={styles.sheetOptionCard}
                  activeOpacity={0.7}
                  onPress={() => activeSlotIndex !== null && openGallery(activeSlotIndex)}
                >
                  <View style={styles.sheetOptionIconCircle}>
                    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                      <Rect
                        x="3"
                        y="3"
                        width="18"
                        height="18"
                        rx="2"
                        ry="2"
                        stroke="#6E36E4"
                        strokeWidth="2"
                      />
                      <Circle cx="8.5" cy="8.5" r="1.5" fill="#6E36E4" />
                      <Path
                        d="M21 15l-5-5L5 21"
                        stroke="#6E36E4"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  </View>
                  <View style={styles.sheetOptionInfo}>
                    <Text style={styles.sheetOptionTitle}>Choose from Gallery</Text>
                    <Text style={styles.sheetOptionDesc}>Select from your photos library</Text>
                  </View>
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M9 18l6-6-6-6"
                      stroke="#CBD5E1"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </TouchableOpacity>

                {/* Option 3: Remove Photo (if slot already filled) */}
                {activeSlotIndex !== null && photos[activeSlotIndex] && (
                  <TouchableOpacity
                    style={[styles.sheetOptionCard, styles.sheetOptionCardDanger]}
                    activeOpacity={0.7}
                    onPress={() => {
                      removePhotoAt(activeSlotIndex);
                      setShowPickerModal(false);
                    }}
                  >
                    <View style={[styles.sheetOptionIconCircle, styles.sheetOptionIconCircleDanger]}>
                      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
                          stroke="#EF4444"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </View>
                    <View style={styles.sheetOptionInfo}>
                      <Text style={styles.sheetOptionTitleDanger}>Remove Photo</Text>
                      <Text style={styles.sheetOptionDesc}>Delete this photo from slot</Text>
                    </View>
                  </TouchableOpacity>
                )}

                {/* Cancel Button */}
                <TouchableOpacity
                  style={styles.sheetCancelBtn}
                  activeOpacity={0.8}
                  onPress={() => setShowPickerModal(false)}
                >
                  <Text style={styles.sheetCancelText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  content: {
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 20,
    lineHeight: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  slotContainer: {
    width: '30%',
    aspectRatio: 3 / 4,
  },
  emptySlot: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySlotMain: {
    borderColor: colors.primary,
    backgroundColor: '#FAF5FF',
  },
  plusCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusCircleMain: {
    backgroundColor: '#6E36E4',
  },
  plusIcon: {
    fontSize: 20,
    color: '#64748B',
    fontWeight: '600',
    marginTop: -2,
  },
  plusIconMain: {
    color: '#FFFFFF',
  },
  filledSlot: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  photoImg: {
    width: '100%',
    height: '100%',
  },
  mainBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  mainBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  removeBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  bottomContainer: {
    paddingHorizontal: 24,
  },
  continueBtn: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueBtnActive: {
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  continueBtnDisabled: {
    backgroundColor: '#E2E8F0',
  },
  continueBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  hintText: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 10,
    fontWeight: '400',
  },

  // Sheet Modal Styles
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  sheetContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 10,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  sheetSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 20,
    fontWeight: '400',
  },
  sheetOptionsContainer: {
    gap: 12,
    marginBottom: 18,
  },
  sheetOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  sheetOptionCardDanger: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FEE2E2',
  },
  sheetOptionIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3EAFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  sheetOptionIconCircleDanger: {
    backgroundColor: '#FEE2E2',
  },
  sheetOptionInfo: {
    flex: 1,
  },
  sheetOptionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  sheetOptionTitleDanger: {
    fontSize: 15,
    fontWeight: '700',
    color: '#DC2626',
    marginBottom: 2,
  },
  sheetOptionDesc: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '400',
  },
  sheetCancelBtn: {
    width: '100%',
    height: 50,
    borderRadius: 25,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: Platform.OS === 'android' ? 20 : 8,
  },
  sheetCancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#475569',
  },
});
