import axios from 'axios';
import { EN_TOKEN_KEY } from '../constants';

// Personal English Coach's .NET API, proxied under /api/v1 (PEC's own route
// prefix, unchanged) so its httpOnly refresh cookie — scoped to path=/api/v1/auth
// by the server — lives on this app's own origin and keeps matching later
// requests. See vite.config.js for why the path can't be rewritten.
const englishApi = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true, // send/receive the refresh-token cookie
});

englishApi.interceptors.request.use((config) => {
  const token = localStorage.getItem(EN_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// The access token lives 15 minutes; a study session is longer. On a 401, renew
// it once from the refresh cookie and replay the request, so an answer given
// after the token expired is still saved. The refresh token rotates on use, so
// parallel 401s must share one refresh call rather than each sending their own.
let refreshing = null;

function refreshEnglishSession() {
  refreshing ??= englishApi
    .post('/auth/refresh')
    .then(({ data }) => {
      localStorage.setItem(EN_TOKEN_KEY, data.accessToken);
      return data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

englishApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    if (response?.status !== 401 || !config || config._retried || config.url?.startsWith('/auth/')) {
      throw error;
    }
    config._retried = true;
    try {
      await refreshEnglishSession();
    } catch {
      throw error;
    }
    return englishApi(config);
  }
);

export default englishApi;
