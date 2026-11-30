import { apiClient } from '../shared/services/apiClient';

export interface DiscoveryFilters {
  gender?: string;
  distanceKm?: number;
  minAge?: number;
  maxAge?: number;
  lat?: number;
  lng?: number;
  relationshipGoal?: string;
  religion?: string;
  education?: string;
  drinkingStatus?: string;
  smokingStatus?: string;
  page?: number;
  limit?: number;
}

export const matchService = {
  getDiscoveryFeed: async (filters: DiscoveryFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.page) params.append('page', String(filters.page));
    if (filters.limit) params.append('limit', String(filters.limit));
    if (filters.gender) params.append('interestedIn', filters.gender);
    if (filters.distanceKm) params.append('distanceKm', String(filters.distanceKm));
    if (filters.minAge) params.append('minAge', String(filters.minAge));
    if (filters.maxAge) params.append('maxAge', String(filters.maxAge));
    if (filters.lat) params.append('lat', String(filters.lat));
    if (filters.lng) params.append('lng', String(filters.lng));
    if (filters.relationshipGoal) params.append('relationshipGoal', filters.relationshipGoal);
    if (filters.religion) params.append('religion', filters.religion);
    if (filters.education) params.append('education', filters.education);
    if (filters.drinkingStatus) params.append('drinkingStatus', filters.drinkingStatus);
    if (filters.smokingStatus) params.append('smokingStatus', filters.smokingStatus);

    const response = await apiClient.get(`/users/discovery?${params.toString()}`);
    return response.data;
  },

  likeUser: async (userId: string) => {
    const response = await apiClient.post(`/matches/like/${userId}`);
    return response.data;
  },

  passUser: async (userId: string) => {
    const response = await apiClient.post(`/matches/pass/${userId}`);
    return response.data;
  },

  getMatches: async (withoutChat: boolean = false) => {
    const response = await apiClient.get(`/matches${withoutChat ? '?withoutChat=true' : ''}`);
    return response.data;
  },

  getLikesReceived: async () => {
    const response = await apiClient.get('/matches/likes/received');
    return response.data;
  },

  unmatchUser: async (userId: string) => {
    const response = await apiClient.post(`/matches/unmatch/${userId}`);
    return response.data;
  },
};

