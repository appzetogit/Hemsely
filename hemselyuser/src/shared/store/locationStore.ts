import { create } from 'zustand';

export interface SelectedLocation {
  title: string;
  address: string;
}

export interface LocationState {
  selectedLocation: SelectedLocation;
  setSelectedLocation: (location: SelectedLocation) => void;
}

export const useLocationStore = create<LocationState>((set) => ({
  selectedLocation: {
    title: 'Home',
    address: '172 , Nousrabad Ram Mandir Ke Pass, Dewas',
  },
  setSelectedLocation: (location: SelectedLocation) =>
    set({ selectedLocation: location }),
}));
