import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import '../styles/Auth.css';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const normalizePhone = (value) => {
    const trimmed = value.trim();
    if (/^0\d{9}$/.test(trimmed)) {
      return `+38${trimmed}`;
    }
    return trimmed;
  };

  const validate = ({ usernameValue, nameValue, phoneValue, passwordValue }) => {
    const nextErrors = {};
    const phoneRegex = /^(\+380\d{9}|0\d{9})$/;

    if (!usernameValue.trim()) {
      nextErrors.username = "Поле 'Логін' обов'язкове";
    }

    if (!nameValue.trim()) {
      nextErrors.name = "Поле 'Ім'я' обов'язкове";
    }

    const normalizedPhoneValue = normalizePhone(phoneValue);

    if (!phoneValue.trim()) {
      nextErrors.phone = "Поле 'Номер телефону' обов'язкове";
    } else if (!phoneRegex.test(normalizedPhoneValue)) {
      nextErrors.phone = 'Введіть коректний номер: +380XXXXXXXXX або 0XXXXXXXXX';
    }

    if (!passwordValue) {
      nextErrors.password = "Поле 'Пароль' обов'язкове";
    } else if (passwordValue.length < 6) {
      nextErrors.password = 'Мінімум 6 символів';
    }

    return nextErrors;
  };

  const updateFieldError = (field, value) => {
    const nextErrors = validate({
      usernameValue: field === 'username' ? value : username,
      nameValue: field === 'name' ? value : name,
      phoneValue: field === 'phone' ? value : phone,
      passwordValue: field === 'password' ? value : password
    });

    setFieldErrors(prev => ({
      ...prev,
      [field]: nextErrors[field]
    }));
  };
  const isPasswordValid = password.length >= 6;
  const normalizedPhone = normalizePhone(phone);
  const isPhoneValid = /^(\+380\d{9}|0\d{9})$/.test(normalizedPhone);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Перевірка валідності
    if (!username.trim()) {
      setError('Будь ласка, введіть логін');
      return;
    }
    if (!name.trim()) {
      setError('Будь ласка, введіть ім\'я');
      return;
    }
    if (!isPhoneValid) {
      setError('Формат номера: +380XXXXXXXXX або 0XXXXXXXXX (10 цифр)');
      return;
    }
    if (!isPasswordValid) {
      setError('Пароль не відповідає вимогам безпеки');
      return;
    }

    setLoading(true);
    try {
      const errors = validate({
        usernameValue: username,
        nameValue: name,
        phoneValue: phone,
        passwordValue: password
      });

      setFieldErrors(errors);

      if (Object.keys(errors).length > 0) {
        setLoading(false);
        return;
      }
      await register(username, password, name, normalizedPhone);
      alert('Реєстрація успішна! Тепер увійдіть.');
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.error || 'Помилка реєстрації');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>Реєстрація</h1>
        
        {error && (
          <div className="error-message">
            <strong>❌ Помилка:</strong> {error}
          </div>
        )}
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Логін</label>
            <input
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (fieldErrors.username) {
                  updateFieldError('username', e.target.value);
                }
              }}
              onBlur={(e) => updateFieldError('username', e.target.value)}
              className={fieldErrors.username ? 'input-error' : ''}
              required
            />
            {fieldErrors.username && <div className="field-error">{fieldErrors.username}</div>}
          </div>

          <div className="form-group">
            <label>Ім'я</label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) {
                  updateFieldError('name', e.target.value);
                }
              }}
              onBlur={(e) => updateFieldError('name', e.target.value)}
              className={fieldErrors.name ? 'input-error' : ''}
              required
            />
            {fieldErrors.name && <div className="field-error">{fieldErrors.name}</div>}
          </div>

          <div className="form-group">
            <label>Номер телефону</label>
            <input
              type="tel"
              inputMode="tel"
              placeholder="+380XXXXXXXXX або 0XXXXXXXXX"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (fieldErrors.phone) {
                  updateFieldError('phone', e.target.value);
                }
              }}
              onBlur={(e) => updateFieldError('phone', e.target.value)}
              pattern="^(\+380\d{9}|0\d{9})$"
              className={fieldErrors.phone ? 'input-error' : ''}
              required
            />
            {fieldErrors.phone && <div className="field-error">{fieldErrors.phone}</div>}
          </div>

          <div className="form-group">
            <label>Пароль</label>
            <input
              type="password"
              placeholder="Введіть пароль (мінімум 6 символів)"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  updateFieldError('password', e.target.value);
                }
              }}
              onBlur={(e) => updateFieldError('password', e.target.value)}
              minLength={6}
              className={fieldErrors.password ? 'input-error' : ''}
              required
            />
            {fieldErrors.password && <div className="field-error">{fieldErrors.password}</div>}
          </div>

          <button 
            type="submit" 
            className="btn btn-primary" 
            disabled={loading || !isPasswordValid || !isPhoneValid || !username.trim() || !name.trim()}
          >
            {loading ? 'Завантаження...' : 'Реєстрація'}
          </button>
        </form>

        <p className="auth-link">
          Вже маєте обліку? <a href="/login">Вхід</a>
        </p>
      </div>
    </div>
  );
}
