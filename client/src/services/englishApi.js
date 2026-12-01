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

export default englishApi;
