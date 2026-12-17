import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  // Поки перевіряємо збережений токен, ще невідомо, хто увійшов
  const [loading, setLoading] = useState(Boolean(token));

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    api.get('/auth/profile')
      .then((response) => setUser(response.data))
      .catch((err) => {
        console.error('Token verification failed:', err);
        logout();
      })
      .finally(() => setLoading(false));
  }, [token]);

  const login = async (username, password) => {
    const response = await api.post('/auth/login', { username: username.trim(), password });
    localStorage.setItem('token', response.data.token);
    setUser(response.data.user);
    setToken(response.data.token);
    return response.data;
  };

  const register = async ({ username, password, name, phone }) => {
    const response = await api.post('/auth/register', { username, password, name, phone });
    return response.data;
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

// Пускає на сторінку лише користувачів з однією з ролей, інших відправляє на головну.
// Чекає, поки перевірка токена завершиться, щоб не викидати адміна при оновленні сторінки.
export function useRequireRole(...roles) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const allowed = !loading && roles.includes(user?.role);

  useEffect(() => {
    if (!loading && !allowed) {
      navigate('/');
    }
  }, [loading, allowed, navigate]);

  return allowed;
}
