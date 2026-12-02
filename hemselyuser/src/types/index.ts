export interface GalleryImage {
  _id?: string;
  url: string;
  uploadedAt?: string;
}

export interface Prompt {
  question: string;
  answer: string;
}

export interface UserLocation {
  address?: string;
  city?: string;
  state?: string;
  coordinates?: {
    type: string;
    coordinates: [number, number]; // [longitude, latitude]
  };
}

export interface UserProfile {
  _id: string;
  id?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  phoneNumber: string;
  profilePicture?: string;
  bio?: string;
  age?: number;
  dob?: string;
  gender?: 'male' | 'female' | 'other' | '';
  interestedIn?: ('male' | 'female' | 'both')[];
  interests?: string[];
  relationshipGoal?: string;
  location?: UserLocation;
  height?: {
    value?: number;
    unit?: string;
  };
  languages?: string[];
  prompts?: Prompt[];
  bodyType?: string;
  religion?: string;
  education?: string;
  profession?: string;
  company?: string;
  smokingStatus?: string;
  drinkingStatus?: string;
  galleryImages?: GalleryImage[];
  isProfileComplete?: boolean;
  isPremium?: boolean;
  boostCount?: number;
  premiumExpiry?: string;
  isVerified?: boolean;
  isActive?: boolean;
  isPaused?: boolean;
  showActiveStatus?: boolean;
  pushNotifications?: boolean;
  isBanned?: boolean;
  banReason?: string;
  lastSeen?: string;
  blockedUsers?: string[];
  isSuperPremium?: boolean;
  isSuperUser?: boolean;
  isSuperSubscriber?: boolean;
  selfiePhoto?: string;
  selfieStatus?: 'not_submitted' | 'pending' | 'approved' | 'rejected';
  selfieRejectionReason?: string;
  accessStatus?: 'active' | 'queued';
  distanceKm?: number;
}

export interface MessageReplyTo {
  id?: string;
  senderName?: string;
  message?: string;
  image?: string;
  audio?: string;
}

export interface MessageItem {
  _id: string;
  conversationId: string;
  sender: string | UserProfile;
  receiver: string | UserProfile;
  message: string;
  image?: string;
  audio?: string;
  audioDuration?: number;
  replyTo?: string;
  replyToMessage?: MessageReplyTo;
  isRead?: boolean;
  readAt?: string;
  createdAt: string;
}

export interface ConversationItem {
  _id: string;
  otherUser: UserProfile;
  lastMessage?: MessageItem;
  unreadCount: number;
  updatedAt: string;
}

export interface MatchItem {
  _id: string;
  user: UserProfile;
  matchedAt: string;
}

