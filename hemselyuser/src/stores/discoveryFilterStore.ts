import { create } from 'zustand';

// Shared so both the People feed and the Profile tab "Preferences" edit the same filters
export const DEFAULT_FILTERS = {
  interestedIn: 'Both',
  distanceKm: 3500, // "Whole country" chip in DiscoveryFilterPopup
  minAge: 18,
  maxAge: 60,
  relationshipGoal: '',
  religion: '',
  education: '',
  drinkingStatus: '',
  smokingStatus: '',
};

// Default "Interested in" = what the user picked during onboarding
export const onboardingInterest = (arr?: string[]) => {
  const a = (arr || []).map((g) => String(g).toLowerCase());
  if (a.length === 1 && (a[0] === 'male' || a[0] === 'female')) {
    return a[0] === 'male' ? 'Male' : 'Female';
  }
  return 'Both';
};

export const defaultFilters = (interestedIn?: string[]) => ({
  ...DEFAULT_FILTERS,
  interestedIn: onboardingInterest(interestedIn),
});

// null = user hasn't applied filters yet → use defaultFilters(user.interestedIn)
export const useDiscoveryFilterStore = create<{ filters: any | null; setFilters: (f: any) => void }>(
  (set) => ({ filters: null, setFilters: (filters) => set({ filters }) })
);
