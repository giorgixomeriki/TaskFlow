import axios from 'axios';
import { TOKEN_KEY } from '../constants';

// Always the app's own origin: Vite's proxy (development) and vercel.json
// rewrites (production) forward /api/*. English Coach's session cookie only
// works that way, so a deployed build ignores VITE_API_URL on purpose.
const api = axios.create({
  baseURL: (import.meta.env.DEV && import.meta.env.VITE_API_URL) || '',
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 — token expired or invalid
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      // Only redirect if not already on auth pages
      if (!window.location.pathname.startsWith('/login') &&
          !window.location.pathname.startsWith('/register') &&
          !window.location.pathname.startsWith('/offline')) { // downloaded words can be studied signed out
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
