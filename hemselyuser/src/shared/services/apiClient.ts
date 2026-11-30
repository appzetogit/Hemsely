import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { API_URL, BASE_URL, rebaseLocalMediaUrl } from '../../config/env';
import { appStorage } from './storage';

/**
 * Recursively scans any API response payload and resolves relative /uploads paths
 * to absolute backend URLs (matching web frontend behavior).
 */
export const resolveUploadsUrls = (obj: any, origin: string = BASE_URL): any => {
  if (obj === null || obj === undefined) return obj;

  if (typeof obj === 'string') {
    const isUploadPath =
      (obj.startsWith('/uploads/') ||
        obj.startsWith('uploads/') ||
        obj.startsWith('/api/uploads/') ||
        obj.startsWith('api/uploads/') ||
        obj.startsWith('/hemsely/') ||
        obj.startsWith('hemsely/')) &&
      !obj.startsWith('//') &&
      !obj.startsWith('data:');

    if (isUploadPath) {
      const cleanPath = obj.startsWith('/') ? obj : `/${obj}`;
      const baseOrigin = origin.endsWith('/') ? origin.slice(0, -1) : origin;
      return `${baseOrigin}${cleanPath}`;
    }
    return rebaseLocalMediaUrl(obj);
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => resolveUploadsUrls(item, origin));
  }

  if (typeof obj === 'object') {
    // Avoid mutating file upload descriptors
    if (typeof (obj as any).uri === 'string' && (obj as any).type) {
      return obj;
    }
    const newObj: Record<string, any> = {};
    for (const key of Object.keys(obj)) {
      newObj[key] = resolveUploadsUrls(obj[key], origin);
    }
    return newObj;
  }

  return obj;
};

export const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

export class ApiError extends Error {
  status?: number;
  data?: any;

  constructor(message: string, status?: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// Request Interceptor: Attach JWT Token from MMKV
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    try {
      const token = appStorage.getString('user_token');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Ignore MMKV error
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Flag to prevent infinite refresh loops
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Response Interceptor: Auto Token Refresh on 401 & Uploads URL resolution
apiClient.interceptors.response.use(
  (response) => {
    if (response.data) {
      response.data = resolveUploadsUrls(response.data, BASE_URL);
    }
    return response;
  },
  async (error: AxiosError<any>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = appStorage.getString('user_refresh_token');

      if (!refreshToken) {
        isRefreshing = false;
        appStorage.remove('user_token');
        appStorage.remove('user_refresh_token');
        appStorage.remove('user_data');
        return Promise.reject(
          new ApiError('Session expired. Please log in again.', 401, error.response?.data)
        );
      }

      try {
        const refreshResponse = await axios.post(`${API_URL}/auth/refresh`, {
          refreshToken,
        });

        const newToken = refreshResponse.data?.token || refreshResponse.data?.accessToken;
        if (newToken) {
          appStorage.set('user_token', newToken);
          if (refreshResponse.data?.refreshToken) {
            appStorage.set('user_refresh_token', refreshResponse.data.refreshToken);
          }

          apiClient.defaults.headers.common.Authorization = `Bearer ${newToken}`;
          processQueue(null, newToken);

          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
          }
          return apiClient(originalRequest);
        }
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        appStorage.remove('user_token');
        appStorage.remove('user_refresh_token');
        appStorage.remove('user_data');
        return Promise.reject(
          new ApiError('Session expired. Please log in again.', 401)
        );
      } finally {
        isRefreshing = false;
      }
    }

    const message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      'Something went wrong. Please try again.';

    return Promise.reject(new ApiError(message, error.response?.status, error.response?.data));
  }
);
