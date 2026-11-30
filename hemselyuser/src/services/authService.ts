import {
  getAuth,
  signInWithPhoneNumber,
  signOut,
  getIdToken,
  type ConfirmationResult,
  type User as FirebaseUser,
} from '@react-native-firebase/auth';
import { apiClient } from '../shared/services/apiClient';

// Firebase confirmation is not serializable, so it lives here instead of in navigation params.
let firebaseConfirmation: ConfirmationResult | null = null;

const firebaseVerify = async (user: FirebaseUser) => {
  const idToken = await getIdToken(user, true);
  const response = await apiClient.post('/auth/firebase-verify', { idToken });
  return response.data;
};

export const authService = {
  sendOtp: async (phoneNumber: string) => {
    const response = await apiClient.post('/auth/send-otp', { phoneNumber });
    return response.data;
  },

  verifyOtp: async (phoneNumber: string, otp: string) => {
    const response = await apiClient.post('/auth/verify-otp', {
      phoneNumber,
      otp,
    });
    return response.data;
  },

  // Non-India numbers (UK, US, Canada, Australia): Firebase sends the SMS.
  sendFirebaseOtp: async (e164Phone: string) => {
    const current = getAuth().currentUser;
    if (current && current.phoneNumber !== e164Phone) await signOut(getAuth());
    firebaseConfirmation = await signInWithPhoneNumber(getAuth(), e164Phone);
  },

  confirmFirebaseOtp: async (code: string) => {
    if (!firebaseConfirmation) {
      throw new Error('Verification session expired. Please resend the code.');
    }
    const credential = await firebaseConfirmation.confirm(code);
    // On Android the number may already be auto-verified, in which case currentUser is set.
    const user = credential?.user || getAuth().currentUser;
    if (!user) throw new Error('Verification failed. Please try again.');
    firebaseConfirmation = null;
    return firebaseVerify(user);
  },

  // Android instant / auto-retrieval verification path.
  firebaseVerify,

  getMe: async () => {
    const response = await apiClient.get('/auth/me');
    return response.data;
  },

  logout: async () => {
    try {
      await apiClient.post('/auth/logout', {});
    } catch {
      // ignore
    }
    try {
      if (getAuth().currentUser) await signOut(getAuth());
    } catch {
      // ignore
    }
  },
};
