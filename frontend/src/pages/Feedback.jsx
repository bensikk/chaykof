import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import '../styles/Auth.css';
import '../styles/Feedback.css';

export default function Feedback() {
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rating) {
      setError('Оберіть оцінку');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await api.post('/feedback', { rating, comment, name: user ? undefined : name, phone: user ? undefined : phone });
      setSent(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Не вдалося надіслати відгук'));
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="auth-container">
        <div className="auth-card feedback-done">
          <h1>Дякуємо! 💚</h1>
          <p>Ваш відгук отримано, ми обов'язково його прочитаємо.</p>
          <Link to="/menu" className="btn btn-primary">До меню</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>Залишити відгук</h1>

        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Ваша оцінка</label>
            <div className="rating-stars" role="radiogroup" aria-label="Оцінка">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={`${value} з 5`}
                  className={value <= rating ? 'active' : ''}
                  onClick={() => setRating(value)}
                >
                  ★
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Коментар</label>
            <textarea
              rows="4"
              maxLength={1000}
              placeholder="Що сподобалось, а що варто покращити?"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          {!user && (
            <>
              <div className="form-group">
                <label>Ім'я (необов'язково)</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Телефон (необов'язково, щоб ми могли відповісти)</label>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </>
          )}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Надсилаємо...' : 'Надіслати'}
          </button>
        </form>
      </div>
    </div>
  );
}
