import { apiClient } from '../shared/services/apiClient';

export const supportService = {
  getConfig: async () => {
    const response = await apiClient.get('/support/config');
    return response.data;
  },

  getMyTickets: async () => {
    const response = await apiClient.get('/support/my-tickets');
    return response.data;
  },

  createTicket: async (category: string, subject: string, message: string) => {
    const response = await apiClient.post('/support/tickets', {
      category,
      subject,
      message,
    });
    return response.data;
  },
};

