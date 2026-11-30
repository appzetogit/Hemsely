import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainTabParamList } from './types';
import { DiscoveryScreen } from '../screens/main/DiscoveryScreen';
import { LikesYouScreen } from '../screens/main/LikesYouScreen';
import { ChatListScreen } from '../screens/main/ChatListScreen';
import { ProfilePreviewScreen } from '../screens/main/ProfilePreviewScreen';
import { MaleTrialScreen } from '../screens/main/MaleTrialScreen';
import { useAuthStore, isPremiumActive } from '../stores/authStore';

const coupleIcon = require('../assets/icons/couple.png');
const heartIcon = require('../assets/icons/heart.png');
const messageIcon = require('../assets/icons/message.png');
const profileIcon = require('../assets/icons/profile.png');

const Tab = createBottomTabNavigator<MainTabParamList>();

export const MainTabNavigator: React.FC = () => {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);

  // Hemsely is paid for men: no home until they start the trial / have active premium.
  if (user?.gender === 'male' && !isPremiumActive(user)) return <MaleTrialScreen />;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: '#000000',
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarStyle: {
          height: 60 + Math.max(insets.bottom, 6),
          paddingBottom: Math.max(insets.bottom, 6) + 4,
          paddingTop: 8,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#F3F4F6',
          elevation: 12,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarButton: (props) => (
          <TouchableOpacity
            onPress={props.onPress}
            onLongPress={props.onLongPress ?? undefined}
            style={props.style}
            activeOpacity={0.75}
          >
            {props.children}
          </TouchableOpacity>
        ),
      }}
    >
      <Tab.Screen
        name="Discovery"
        component={DiscoveryScreen}
        options={{
          tabBarLabel: 'People',
          tabBarIcon: ({ focused }) => (
            <View style={styles.iconContainer}>
              <Image
                source={coupleIcon}
                style={[
                  styles.tabIcon,
                  focused ? styles.tabIconFocused : styles.tabIconInactive,
                ]}
                resizeMode="contain"
              />
            </View>
          ),
        }}
      />

      <Tab.Screen
        name="Likes"
        component={LikesYouScreen}
        options={{
          tabBarLabel: 'Likes',
          tabBarIcon: ({ focused }) => (
            <View style={styles.iconContainer}>
              <Image
                source={heartIcon}
                style={[
                  styles.tabIcon,
                  focused ? styles.tabIconFocused : styles.tabIconInactive,
                ]}
                resizeMode="contain"
              />
            </View>
          ),
        }}
      />

      <Tab.Screen
        name="Chats"
        component={ChatListScreen}
        options={{
          tabBarLabel: 'Chats',
          tabBarIcon: ({ focused }) => (
            <View style={styles.iconContainer}>
              <Image
                source={messageIcon}
                style={[
                  styles.tabIcon,
                  focused ? styles.tabIconFocused : styles.tabIconInactive,
                ]}
                resizeMode="contain"
              />
            </View>
          ),
        }}
      />

      <Tab.Screen
        name="Profile"
        component={ProfilePreviewScreen}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ focused }) => (
            <View style={styles.iconContainer}>
              <Image
                source={profileIcon}
                style={[
                  styles.tabIcon,
                  focused ? styles.tabIconFocused : styles.tabIconInactive,
                ]}
                resizeMode="contain"
              />
            </View>
          ),
        }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
  },
  tabIcon: {
    width: 22,
    height: 22,
  },
  tabIconFocused: {
    opacity: 1,
    tintColor: '#000000',
  },
  tabIconInactive: {
    opacity: 0.38,
    tintColor: '#9CA3AF',
  },
});
