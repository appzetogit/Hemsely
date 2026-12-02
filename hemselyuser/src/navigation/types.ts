import { UserProfile } from '../types';

export type RootStackParamList = {
  Splash: undefined;
  Welcome: undefined;
  PhoneInput: undefined;
  VerifyOTP: { phoneNumber: string; provider?: 'firebase' };
  ProfileDetails: undefined;
  GenderSelection: undefined;
  AddPhotos: undefined;
  SelfieVerification: { fromProfile?: boolean } | undefined;
  EnableLocation: undefined;
  Interests: { fromProfile?: boolean; selected?: string[] } | undefined;
  RelationshipGoals: undefined;
  ReviewProfile: undefined;
  MainTabs: undefined;
  ChatScreen: { user: UserProfile };
  ProfileDetail: { userId: string; user?: UserProfile };
  EditProfile: { interests?: string[] } | undefined;
  Settings: undefined;
  BlockedAccounts: undefined;
  Support: undefined;
  Premium: undefined;
  Membership: undefined;
  MatchSuccess: { matchedUser: UserProfile };
  MeasurementUnits: undefined;
  PrivacyPolicy: undefined;
  TermsOfService: undefined;
};

export type MainTabParamList = {
  Discovery: undefined;
  Likes: undefined;
  Chats: undefined;
  Profile: undefined;
};
