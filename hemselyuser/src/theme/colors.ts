export const lightColors = {
  primary: '#752dec', // Brand Purple
  primaryLight: '#F3EBFF',
  primaryDark: '#5E20C2',

  secondary: '#004E64', // Deep blue accent
  secondaryLight: '#E8F1F5',

  background: '#FFFFFF',
  surface: '#F7F9FA',
  card: '#FFFFFF',

  text: '#1E293B', // Slate-900 (highly readable)
  textSecondary: '#64748B', // Slate-500
  textMuted: '#94A3B8', // Slate-400

  border: '#E2E8F0', // Slate-200
  divider: '#F1F5F9', // Slate-100

  success: '#10B981', // Emerald-500
  error: '#EF4444', // Red-500
  warning: '#F59E0B', // Amber-500
  info: '#3B82F6', // Blue-500

  activeFilterBg: '#F4FBF7',
  activeFilterBorder: '#0FA55C',
  activeFilterText: '#0FA55C',

  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
  offerText: '#2563EB',
};

export const darkColors: typeof lightColors = {
  primary: '#752dec',
  primaryLight: '#2D1456',
  primaryDark: '#5E20C2',

  secondary: '#86C5D8',
  secondaryLight: '#152E35',

  background: '#000000', // Proper Black
  surface: '#121212',    // Dark surface
  card: '#000000',       // Dark card background (black)

  text: '#F8FAFC',       // Slate-50
  textSecondary: '#94A3B8', // Slate-400
  textMuted: '#64748B',   // Slate-500

  border: '#262626',     // Premium dark border
  divider: '#1A1A1A',    // Premium dark divider

  success: '#34D399',
  error: '#F87171',
  warning: '#FBBF24',
  info: '#60A5FA',

  activeFilterBg: 'rgba(52, 211, 153, 0.15)',
  activeFilterBorder: '#34D399',
  activeFilterText: '#34D399',

  white: '#121212',      // White becomes dark surface
  black: '#FFFFFF',      // Black becomes white
  transparent: 'transparent',
  offerText: '#FFFFFF',
};

export const colors = lightColors;

export type ColorsType = typeof lightColors;
