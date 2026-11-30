import React, { useState } from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  TextInputProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { colors, lightColors, darkColors } from '@theme/colors';
import { useStyles } from '@theme/useStyles';
import { useThemeStore } from '@theme/themeStore';
import { spacing } from '@theme/spacing';
import { fonts } from '@theme/fonts';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  containerStyle,
  onFocus,
  onBlur,
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const styles = useStyles(getStyles);
  const theme = useThemeStore((state) => state.theme);
  const activeColors = theme === 'dark' ? darkColors : lightColors;

  return (
    <View style={[styles.container, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View
        style={[
          styles.inputContainer,
          isFocused && styles.focusedInput,
          !!error && styles.errorInput,
        ]}
      >
        <TextInput
          style={styles.textInput}
          placeholderTextColor={activeColors.textMuted}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus && onFocus(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur && onBlur(e);
          }}
          {...props}
        />
      </View>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
};

const getStyles = (colors: typeof lightColors) => StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
    width: '100%',
  },
  label: {
    fontSize: fonts.sizes.sm,
    fontFamily: fonts.families.medium,
    fontWeight: fonts.weights.medium,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  inputContainer: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: spacing.borderRadius,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  focusedInput: {
    borderColor: colors.primary,
    backgroundColor: colors.card,
  },
  errorInput: {
    borderColor: colors.error,
  },
  textInput: {
    flex: 1,
    height: '100%',
    color: colors.text,
    fontSize: fonts.sizes.md,
    fontFamily: fonts.families.regular,
  },
  errorText: {
    fontSize: fonts.sizes.xs,
    color: colors.error,
    marginTop: spacing.xs,
    fontFamily: fonts.families.regular,
  },
});
