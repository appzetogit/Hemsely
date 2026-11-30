import React from 'react';
import { View, ActivityIndicator, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { colors, lightColors, darkColors } from '@theme/colors';
import { useStyles } from '@theme/useStyles';
import { useThemeStore } from '@theme/themeStore';

interface LoaderProps {
  size?: 'small' | 'large';
  color?: string;
  overlay?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const Loader: React.FC<LoaderProps> = ({
  size = 'large',
  color,
  overlay = false,
  style,
}) => {
  const styles = useStyles(getStyles);
  const theme = useThemeStore((state) => state.theme);
  const activeColors = theme === 'dark' ? darkColors : lightColors;
  const loaderColor = color || activeColors.primary;

  if (overlay) {
    return (
      <View style={[styles.overlay, style]}>
        <View style={styles.loadingBox}>
          <ActivityIndicator size={size} color={loaderColor} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.center, style]}>
      <ActivityIndicator size={size} color={loaderColor} />
    </View>
  );
};

const getStyles = (colors: typeof lightColors) => StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
  loadingBox: {
    padding: 24,
    backgroundColor: colors.card,
    borderRadius: 12,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
});
