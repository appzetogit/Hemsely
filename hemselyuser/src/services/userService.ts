import { apiClient } from '../shared/services/apiClient';
import { UserProfile } from '../types';

export const userService = {
  getProfile: async (userId: string) => {
    const response = await apiClient.get(`/users/${userId}`);
    return response.data;
  },

  getCurrentUser: async () => {
    const response = await apiClient.get('/auth/me');
    return response.data;
  },

  updateProfile: async (updateData: Partial<UserProfile>) => {
    const response = await apiClient.put('/users/me', updateData);
    return response.data;
  },

  // Save one onboarding step to the server right away (fire-and-forget) so details aren't lost
  // if the user drops off before "Activate". Profile stays incomplete until ReviewProfile.
  saveOnboardingStep: (data: Record<string, unknown>) => {
    apiClient.put('/users/me', { ...data, isProfileComplete: false }).catch(() => {});
  },

  uploadProfilePicture: async (userId: string, imageUri: string) => {
    const formData = new FormData();
    formData.append('profilePicture', {
      uri: imageUri,
      type: 'image/jpeg',
      name: `profile_${Date.now()}.jpg`,
    } as any);

    const response = await apiClient.post(`/users/${userId}/profile-picture`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // replace=true swaps the whole gallery instead of appending (used by onboarding)
  uploadGalleryImages: async (userId: string, imageUris: string[], replace = false) => {
    const formData = new FormData();
    imageUris.forEach((uri, idx) => {
      formData.append('galleryImages', {
        uri,
        type: 'image/jpeg',
        name: `gallery_${idx}_${Date.now()}.jpg`,
      } as any);
    });

    const response = await apiClient.post(`/users/${userId}/gallery${replace ? '?replace=true' : ''}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  deleteGalleryImage: async (userId: string, imageId: string) => {
    const response = await apiClient.delete(`/users/${userId}/gallery/${imageId}`);
    return response.data;
  },

  // AWS Rekognition Facial Recognition Verification
  verifySelfieAWS: async (imageUri: string) => {
    const formData = new FormData();
    formData.append('selfie', {
      uri: imageUri,
      type: 'image/jpeg',
      name: `selfie_${Date.now()}.jpg`,
    } as any);

    const response = await apiClient.post('/users/selfie-verify-aws', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000, // Rekognition can take a few seconds
    });
    return response.data;
  },

  getBlockedUsers: async (userId: string) => {
    const response = await apiClient.get(`/users/${userId}/blocked`);
    return response.data;
  },

  blockUser: async (blockedUserId: string) => {
    const response = await apiClient.post(`/users/block/${blockedUserId}`);
    return response.data;
  },

  unblockUser: async (blockedUserId: string) => {
    const response = await apiClient.post(`/users/unblock/${blockedUserId}`);
    return response.data;
  },

  reportUser: async (reportedUserId: string, reason: string, details?: string) => {
    const response = await apiClient.post(`/users/report/${reportedUserId}`, {
      reason,
      details,
    });
    return response.data;
  },

  deleteAccount: async (userId: string) => {
    const response = await apiClient.delete(`/users/${userId}`);
    return response.data;
  },

  getPlans: async () => {
    const response = await apiClient.get('/users/plans');
    return response.data;
  },

  getBoostPlans: async () => {
    const response = await apiClient.get('/users/boost-plans');
    return response.data;
  },

  activateBoost: async () => {
    const response = await apiClient.post('/users/boost/activate');
    return response.data;
  },
};

