import { apiClient } from '../shared/services/apiClient';

export interface SendMessagePayload {
  message: string;
  replyTo?: string;
  replyToMessage?: any;
  imageUri?: string;
  audioUri?: string;
  audioDuration?: number;
}

export const messageService = {
  getConversations: async (filters: any = {}) => {
    const params = new URLSearchParams();
    if (filters.gender) params.append('gender', filters.gender);
    if (filters.distanceKm) params.append('distanceKm', String(filters.distanceKm));
    if (filters.ageMin) params.append('ageMin', String(filters.ageMin));
    if (filters.ageMax) params.append('ageMax', String(filters.ageMax));

    const response = await apiClient.get(`/messages/conversations?${params.toString()}`);
    return response.data;
  },

  getConversationMessages: async (userId: string) => {
    const response = await apiClient.get(`/messages/conversation/${userId}`);
    return response.data;
  },

  sendMessage: async (receiverId: string, payload: SendMessagePayload) => {
    if (payload.imageUri || payload.audioUri) {
      const formData = new FormData();
      formData.append('message', payload.message || ' ');
      if (payload.replyTo) formData.append('replyTo', payload.replyTo);
      if (payload.replyToMessage) {
        formData.append('replyToMessage', JSON.stringify(payload.replyToMessage));
      }

      if (payload.imageUri) {
        formData.append('image', {
          uri: payload.imageUri,
          type: 'image/jpeg',
          name: `chat_${Date.now()}.jpg`,
        } as any);
      }

      if (payload.audioUri) {
        formData.append('audio', {
          uri: payload.audioUri,
          type: 'audio/m4a',
          name: `audio_${Date.now()}.m4a`,
        } as any);
        if (payload.audioDuration) {
          formData.append('audioDuration', String(payload.audioDuration));
        }
      }

      const response = await apiClient.post(`/messages/send/${receiverId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    }

    const response = await apiClient.post(`/messages/send/${receiverId}`, {
      message: payload.message,
      replyTo: payload.replyTo,
      replyToMessage: payload.replyToMessage,
    });
    return response.data;
  },

  markAsRead: async (senderId: string) => {
    const response = await apiClient.put(`/messages/read/${senderId}`);
    return response.data;
  },

  deleteConversation: async (userId: string) => {
    const response = await apiClient.delete(`/messages/conversation/${userId}`);
    return response.data;
  },
};

