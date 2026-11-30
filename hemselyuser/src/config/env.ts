// API and Socket Environment Configuration
import { Image } from 'react-native';

// Android (emulator + USB device) reaches host via `adb reverse tcp:5000 tcp:5000` (run by `npm run android`)
const DEV_API_HOST = 'http://localhost:5000';
const PROD_API_HOST = 'https://hemsely.com';

// Current active environment
export const IS_PRODUCTION = !__DEV__;

export const BASE_URL = IS_PRODUCTION ? PROD_API_HOST : DEV_API_HOST;
export const API_URL = `${BASE_URL}/api`;
export const SOCKET_URL = BASE_URL;

// Local placeholder shown when a user has no photo (replaces old stock/mock images)
export const DEFAULT_AVATAR = Image.resolveAssetSource(require('../assets/icons/profile.png')).uri;

// Dev-machine media URLs (localhost / LAN IP) that leaked into data or cache -> rebase onto BASE_URL
const LOCAL_MEDIA_RE = /^https?:\/\/(?:localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)(?::\d+)?(?=\/(?:api\/)?(?:uploads|hemsely)\/)/i;
export const rebaseLocalMediaUrl = (url: string): string => url.replace(LOCAL_MEDIA_RE, BASE_URL);

// Media & Upload base URL resolution
export const getFullMediaUrl = (url?: string | null): string => {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://')
  ) {
    return rebaseLocalMediaUrl(trimmed);
  }
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${BASE_URL}${cleanPath}`;
};

export const GOOGLE_MAPS_API_KEY = 'AIzaSyDmDAG7Jcq5kk1XxCJq_KEs3bzIy9VyKwk';

