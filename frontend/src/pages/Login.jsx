import React, { useState } from 'react';
import { useOrdersEnabled } from '../hooks/useCafeInfo';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import '../styles/Auth.css';

export default function Login() {
  const ordersEnabled = useOrdersEnabled();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { user } = await login(username, password);
      // Персонал одразу потрапляє у свою панель
      const home = { admin: '/admin', manager: '/manager' };
      navigate(home[user?.role] || '/');
    } catch (err) {
      setError(err.response?.status === 401 ? 'Невірний логін або пароль' : (err.response?.data?.error || 'Не вдалося увійти'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>Вхід</h1>
        
        {error && (
          <div className="error-message">
            <strong>❌ Помилка:</strong> {error}
          </div>
        )}
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Логін або телефон</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={username && username.trim() ? 'success' : username ? 'error' : ''}
              required
            />
            {username && !username.trim() && (
              <small className="error-text">Логін не може бути порожнім</small>
            )}
          </div>

          <div className="form-group">
            <label>Пароль</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={password ? 'success' : ''}
              minLength={6}
              required
            />
            {password && password.length < 6 && (
              <small className="error-text">Пароль надто короткий</small>
            )}
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading || !username.trim() || !password}>
            {loading ? 'Завантаження...' : 'Вхід'}
          </button>
        </form>

        {ordersEnabled && (
          <p className="auth-link">
            Немаєте обліку? <Link to="/register">Реєстрація</Link>
          </p>
        )}

      </div>
    </div>
  );
}
