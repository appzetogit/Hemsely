import React, { useState, useEffect } from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';

// Splash Screen
import { SplashScreen } from '@components/SplashScreen';

// Auth Flow
import { PhoneInputScreen } from '../screens/auth/PhoneInputScreen';
import { WelcomeScreen } from '../screens/auth/WelcomeScreen';
import { VerifyOTPScreen } from '../screens/auth/VerifyOTPScreen';

// Onboarding Flow
import { ProfileDetailsScreen } from '../screens/onboarding/ProfileDetailsScreen';
import { GenderSelectionScreen } from '../screens/onboarding/GenderSelectionScreen';
import { AddPhotosScreen } from '../screens/onboarding/AddPhotosScreen';
import { SelfieVerificationScreen } from '../screens/onboarding/SelfieVerificationScreen';
import { EnableLocationScreen } from '../screens/onboarding/EnableLocationScreen';
import { InterestsScreen } from '../screens/onboarding/InterestsScreen';
import { RelationshipGoalsScreen } from '../screens/onboarding/RelationshipGoalsScreen';
import { ReviewProfileScreen } from '../screens/onboarding/ReviewProfileScreen';

// Main Tab Navigator
import { MainTabNavigator } from './MainTabNavigator';

// Main App Modals & Screens
import { ChatScreen } from '../screens/main/ChatScreen';
import { ProfileDetailScreen } from '../screens/main/ProfileDetailScreen';
import { EditProfileScreen } from '../screens/main/EditProfileScreen';
import { SettingsScreen } from '../screens/main/SettingsScreen';
import { BlockedAccountsScreen } from '../screens/main/BlockedAccountsScreen';
import { SupportScreen } from '../screens/main/SupportScreen';
import { PremiumScreen } from '../screens/main/PremiumScreen';
import { MembershipScreen } from '../screens/main/MembershipScreen';
import { MatchSuccessScreen } from '../screens/main/MatchSuccessScreen';
import { MeasurementUnitsScreen } from '../screens/main/MeasurementUnitsScreen';
import { PrivacyPolicyScreen } from '../screens/main/PrivacyPolicyScreen';
import { TermsOfServiceScreen } from '../screens/main/TermsOfServiceScreen';

import { useThemeStore } from '@theme/themeStore';
import { useAuthStore } from '../stores/authStore';
import { socketService } from '../services/socketService';
import { restorePurchases } from '../services/billingService';
import { userService } from '../services/userService';
import { lightColors, darkColors } from '@theme/colors';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const AppNavigator: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);
  const theme = useThemeStore((state) => state.theme);
  const { isLoggedIn, isProfileComplete, loadStoredAuth, updateUser } = useAuthStore();

  useEffect(() => {
    loadStoredAuth();
  }, [loadStoredAuth]);

  useEffect(() => {
    if (isLoggedIn) {
      socketService.connect();
      restorePurchases(); // grant any paid-but-unprocessed Google Play purchases + re-sync subscription expiry
      // Fresh isPremium/premiumExpiry (autopay renewals, expiries) for the male paywall gate.
      userService
        .getCurrentUser()
        .then((res) => res?.user && updateUser(res.user))
        .catch(() => {});
      // Admin toggled premium/free — apply instantly without a refetch.
      return socketService.on('user:premium_updated', (data) => updateUser(data));
    }
  }, [isLoggedIn, updateUser]);

  const activeColors = theme === 'dark' ? darkColors : lightColors;

  const navigationTheme = {
    ...DefaultTheme,
    dark: theme === 'dark',
    colors: {
      ...DefaultTheme.colors,
      primary: activeColors.primary,
      background: activeColors.background,
      card: activeColors.card,
      text: activeColors.text,
      border: activeColors.border,
      notification: activeColors.primary,
    },
  };

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  // Determine initial route based on authentication and onboarding completion
  const initialRouteName = isLoggedIn
    ? isProfileComplete
      ? 'MainTabs'
      : 'ProfileDetails'
    : 'Welcome';

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        initialRouteName={initialRouteName}
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      >
        {/* Auth Screens */}
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="PhoneInput" component={PhoneInputScreen} />
        <Stack.Screen name="VerifyOTP" component={VerifyOTPScreen} />

        {/* Onboarding Screens */}
        <Stack.Screen name="ProfileDetails" component={ProfileDetailsScreen} />
        <Stack.Screen name="GenderSelection" component={GenderSelectionScreen} />
        <Stack.Screen name="AddPhotos" component={AddPhotosScreen} />
        <Stack.Screen name="SelfieVerification" component={SelfieVerificationScreen} />
        <Stack.Screen name="EnableLocation" component={EnableLocationScreen} />
        <Stack.Screen name="Interests" component={InterestsScreen} />
        <Stack.Screen name="RelationshipGoals" component={RelationshipGoalsScreen} />
        <Stack.Screen name="ReviewProfile" component={ReviewProfileScreen} />

        {/* Main Tab Application */}
        <Stack.Screen name="MainTabs" component={MainTabNavigator} />

        {/* Additional Screens */}
        <Stack.Screen name="ChatScreen" component={ChatScreen} />
        <Stack.Screen name="ProfileDetail" component={ProfileDetailScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="BlockedAccounts" component={BlockedAccountsScreen} />
        <Stack.Screen name="Support" component={SupportScreen} />
        <Stack.Screen name="Premium" component={PremiumScreen} />
        <Stack.Screen name="Membership" component={MembershipScreen} />
        <Stack.Screen name="MatchSuccess" component={MatchSuccessScreen} />
        <Stack.Screen name="MeasurementUnits" component={MeasurementUnitsScreen} />
        <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
        <Stack.Screen name="TermsOfService" component={TermsOfServiceScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
