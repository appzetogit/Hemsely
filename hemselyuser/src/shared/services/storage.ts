import { createMMKV } from 'react-native-mmkv';

// Single shared MMKV instance for every persisted store in the app.
// The encryption key protects the file from casual reads on rooted devices.
// TODO(backend-integration): generate this key once and keep it in the
// platform Keystore/Keychain instead of shipping a constant in the bundle.
export const appStorage = createMMKV({
  id: 'hemsely-storage',
  encryptionKey: 'hemsely-9f4c1a7e-local-key',
});

// Adapter so Zustand's persist middleware can talk to MMKV
export const zustandStorage = {
  setItem: (name: string, value: string) => appStorage.set(name, value),
  getItem: (name: string) => appStorage.getString(name) ?? null,
  removeItem: (name: string) => appStorage.remove(name),
};
