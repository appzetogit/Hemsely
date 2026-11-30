import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacityProps,
  StyleProp,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { colors, lightColors, darkColors } from '@theme/colors';
import { useStyles } from '@theme/useStyles';
import { useThemeStore } from '@theme/themeStore';
import { spacing } from '@theme/spacing';
import { fonts } from '@theme/fonts';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'text';
  isLoading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = 'primary',
  isLoading = false,
  disabled,
  style,
  textStyle,
  ...props
}) => {
  const styles = useStyles(getStyles);
  const theme = useThemeStore((state) => state.theme);
  const activeColors = theme === 'dark' ? darkColors : lightColors;
  const isBtnDisabled = disabled || isLoading;

  const getButtonStyle = () => {
    switch (variant) {
      case 'secondary':
        return styles.secondaryButton;
      case 'outline':
        return styles.outlineButton;
      case 'text':
        return styles.textButton;
      case 'primary':
      default:
        return styles.primaryButton;
    }
  };

  const getTextStyle = () => {
    switch (variant) {
      case 'outline':
        return styles.outlineText;
      case 'text':
        return styles.textVariantText;
      case 'secondary':
        return styles.secondaryText;
      case 'primary':
      default:
        return styles.primaryText;
    }
  };

  return (
    <TouchableOpacity
      style={[styles.baseButton, getButtonStyle(), isBtnDisabled && styles.disabledButton, style]}
      disabled={isBtnDisabled}
      activeOpacity={0.7}
      {...props}
    >
      {isLoading ? (
        <ActivityIndicator
          color={variant === 'outline' || variant === 'text' ? activeColors.primary : activeColors.white}
          size="small"
        />
      ) : (
        <Text style={[styles.baseText, getTextStyle(), textStyle]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
};

const getStyles = (colors: typeof lightColors) => StyleSheet.create({
  baseButton: {
    height: 48,
    borderRadius: spacing.borderRadius,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: spacing.xl,
  },
  baseText: {
    fontSize: fonts.sizes.md,
    fontFamily: fonts.families.medium,
    fontWeight: fonts.weights.medium,
  },
  primaryButton: {
    backgroundColor: colors.primary,
  },
  primaryText: {
    color: colors.white,
  },
  secondaryButton: {
    backgroundColor: colors.secondary,
  },
  secondaryText: {
    color: colors.white,
  },
  outlineButton: {
    backgroundColor: colors.transparent,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  outlineText: {
    color: colors.primary,
  },
  textButton: {
    backgroundColor: colors.transparent,
    height: 'auto',
    paddingHorizontal: 0,
  },
  textVariantText: {
    color: colors.primary,
  },
  disabledButton: {
    opacity: 0.6,
    backgroundColor: colors.border,
  },
});
