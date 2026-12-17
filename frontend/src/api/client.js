import axios from 'axios';

// Спільний клієнт API: адреса бекенду і токен авторизації підставляються автоматично
const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Текст помилки від сервера, якщо він є
export const getErrorMessage = (err, fallback = 'Щось пішло не так') =>
  err.response?.data?.error || fallback;

export default api;
