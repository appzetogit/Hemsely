import React from 'react';
import { View, Text, StyleSheet, SafeAreaView } from 'react-native';
import { useThemeStore } from '@theme/themeStore';
import { lightColors, darkColors } from '@theme/colors';

export const HomeScreen: React.FC = () => {
  const theme = useThemeStore((state) => state.theme);
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>Welcome</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Clean workspace ready for your new screens and models.
        </Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
  },
});
