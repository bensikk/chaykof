import axios from 'axios';

// Спільний клієнт API: адреса бекенду і токен авторизації підставляються автоматично.
// Локально запити йдуть на /api (Vite пересилає їх на бекенд),
// на Netlify — на адресу бекенду з VITE_API_URL, наприклад https://chaykof-api.vercel.app
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const api = axios.create({ baseURL: `${API_URL}/api` });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Адреса фото. Фото з хостингу (Vercel Blob, choiceqr) мають повну адресу,
// а локальні /uploads/... лежать на бекенді, тож додаємо його адресу.
export const imageUrl = (url) => {
  if (!url) return url;
  if (/^https?:\/\//.test(url)) return url;
  return `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

// Текст помилки від сервера, якщо він є
export const getErrorMessage = (err, fallback = 'Щось пішло не так') =>
  err.response?.data?.error || fallback;

export default api;
