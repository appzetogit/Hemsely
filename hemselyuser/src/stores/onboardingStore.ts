import { create } from 'zustand';

interface OnboardingState {
  name: string;
  dob: string;
  gender: string;
  interestedIn: string[];
  photos: (string | null)[];
  selfieUri: string | null;
  location: {
    lat: number | null;
    lng: number | null;
    address: string;
    city: string;
    state: string;
  };
  interests: string[];
  relationshipGoal: string;

  setProfileDetails: (name: string, dob: string) => void;
  setGenderDetails: (gender: string, interestedIn: string[]) => void;
  setPhotos: (photos: (string | null)[]) => void;
  setSelfieUri: (uri: string | null) => void;
  setLocation: (location: {
    lat: number;
    lng: number;
    address: string;
    city: string;
    state: string;
  }) => void;
  setInterests: (interests: string[]) => void;
  setRelationshipGoal: (goal: string) => void;
  resetOnboarding: () => void;
}

const initialPhotos: (string | null)[] = [null, null, null, null, null, null];

export const useOnboardingStore = create<OnboardingState>((set) => ({
  name: '',
  dob: '',
  gender: '',
  interestedIn: [],
  photos: initialPhotos,
  selfieUri: null,
  location: {
    lat: null,
    lng: null,
    address: '',
    city: '',
    state: '',
  },
  interests: [],
  relationshipGoal: '',

  setProfileDetails: (name, dob) => set({ name, dob }),
  setGenderDetails: (gender, interestedIn) => set({ gender, interestedIn }),
  setPhotos: (photos) => set({ photos }),
  setSelfieUri: (selfieUri) => set({ selfieUri }),
  setLocation: (location) => set({ location }),
  setInterests: (interests) => set({ interests }),
  setRelationshipGoal: (relationshipGoal) => set({ relationshipGoal }),

  resetOnboarding: () =>
    set({
      name: '',
      dob: '',
      gender: '',
      interestedIn: [],
      photos: [null, null, null, null, null, null],
      selfieUri: null,
      location: { lat: null, lng: null, address: '', city: '', state: '' },
      interests: [],
      relationshipGoal: '',
    }),
}));

