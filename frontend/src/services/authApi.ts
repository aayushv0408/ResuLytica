import { apiClient } from './apiClient';
import { AuthResponse, User } from '../types';

export const authApi = {
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const response = await apiClient.post<AuthResponse>('/auth/login', { email, password });
    localStorage.setItem('talentlens_token', response.data.access_token);
    localStorage.setItem('talentlens_user', JSON.stringify(response.data));
    return response.data;
  },

  register: async (email: string, password: string): Promise<User> => {
    const response = await apiClient.post<User>('/auth/register', { email, password });
    return response.data;
  },

  getMe: async (): Promise<User> => {
    const response = await apiClient.get<User>('/auth/me');
    return response.data;
  },

  logout: () => {
    localStorage.removeItem('talentlens_token');
    localStorage.removeItem('talentlens_user');
  },

  getCurrentUser: (): AuthResponse | null => {
    const stored = localStorage.getItem('talentlens_user');
    return stored ? JSON.parse(stored) : null;
  },
};
