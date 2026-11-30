import { create } from 'zustand';
import { appStorage } from '../shared/services/storage';
import { resolveUploadsUrls } from '../shared/services/apiClient';
import { UserProfile } from '../types';

interface AuthState {
  user: UserProfile | null;
  token: string | null;
  refreshToken: string | null;
  isLoading: boolean;
  isLoggedIn: boolean;
  isProfileComplete: boolean;

  setAuth: (token: string, refreshToken: string, user: UserProfile) => void;
  updateUser: (userUpdates: Partial<UserProfile>) => void;
  logout: () => void;
  loadStoredAuth: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  refreshToken: null,
  isLoading: true,
  isLoggedIn: false,
  isProfileComplete: false,

  setAuth: (token: string, refreshToken: string, user: UserProfile) => {
    const resolvedUser = resolveUploadsUrls(user);
    appStorage.set('user_token', token);
    appStorage.set('user_refresh_token', refreshToken);
    appStorage.set('user_data', JSON.stringify(resolvedUser));

    const isComplete = Boolean(resolvedUser.isProfileComplete);
    set({
      token,
      refreshToken,
      user: resolvedUser,
      isLoggedIn: true,
      isProfileComplete: isComplete,
      isLoading: false,
    });
  },

  updateUser: (userUpdates: Partial<UserProfile>) => {
    const currentUser = get().user;
    if (!currentUser) return;

    const resolvedUpdates = resolveUploadsUrls(userUpdates);
    const updatedUser = { ...currentUser, ...resolvedUpdates };
    appStorage.set('user_data', JSON.stringify(updatedUser));

    set({
      user: updatedUser,
      isProfileComplete: Boolean(updatedUser.isProfileComplete),
    });
  },

  logout: () => {
    appStorage.remove('user_token');
    appStorage.remove('user_refresh_token');
    appStorage.remove('user_data');

    set({
      user: null,
      token: null,
      refreshToken: null,
      isLoggedIn: false,
      isProfileComplete: false,
      isLoading: false,
    });
  },

  loadStoredAuth: () => {
    try {
      const token = appStorage.getString('user_token') || null;
      const refreshToken = appStorage.getString('user_refresh_token') || null;
      const userRaw = appStorage.getString('user_data');
      let user = userRaw ? JSON.parse(userRaw) : null;
      if (user) {
        user = resolveUploadsUrls(user);
      }

      if (token && user) {
        set({
          token,
          refreshToken,
          user,
          isLoggedIn: true,
          isProfileComplete: Boolean(user.isProfileComplete),
          isLoading: false,
        });
      } else {
        set({ isLoading: false, isLoggedIn: false });
      }
    } catch {
      set({ isLoading: false, isLoggedIn: false });
    }
  },
}));


/** Admin badges, or a paid premium whose expiry is still in the future. */
export const isPremiumActive = (user: UserProfile | null | undefined): boolean =>
  Boolean(
    user?.isSuperPremium ||
      user?.isSuperUser ||
      user?.isSuperSubscriber ||
      (user?.isPremium && (!user.premiumExpiry || new Date(user.premiumExpiry).getTime() > Date.now())),
  );
