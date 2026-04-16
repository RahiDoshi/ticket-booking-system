// Configures Axios for API calls
// Automatically injects auth tokens and handles 401 redirects globally

import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Inject JWT Bearer token into outgoing requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Detect expired tokens (401) and redirect to login automatically
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status  = error.response?.status;
    const code    = error.response?.data?.code;
    const url     = error.config?.url ?? '';
    const isAuthRoute = url.includes('/auth/');

    if (
      status === 401 &&
      (code === 'TOKEN_EXPIRED' || code === 'TOKEN_INVALID') &&
      !isAuthRoute
    ) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      const returnTo = encodeURIComponent(window.location.pathname);
      window.location.href = `/login?session=expired&returnTo=${returnTo}`;
    }

    return Promise.reject(error);
  }
);

export default api;
