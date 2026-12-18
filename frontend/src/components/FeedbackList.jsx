import React from 'react';
import '../styles/Feedback.css';

// Відгуки гостей для панелі менеджера
export default function FeedbackList({ feedback, onMarkRead, onDelete }) {
  if (feedback.length === 0) {
    return <p className="no-orders">Відгуків ще немає</p>;
  }

  return (
    <div className="feedback-list">
      {feedback.map((f) => (
        <div key={f.id} className={`feedback-item ${f.is_read ? '' : 'unread'}`}>
          <header>
            <span className="feedback-stars" aria-label={`${f.rating} з 5`}>
              {'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}
            </span>
            <span className="feedback-meta">
              {new Date(f.created_at).toLocaleString('uk-UA')}
              {' · '}
              {f.user_name || f.name || 'Гість'}
              {(f.user_phone || f.phone) && <> · <a href={`tel:${f.user_phone || f.phone}`}>{f.user_phone || f.phone}</a></>}
            </span>
          </header>
          {f.comment && <p>{f.comment}</p>}
          <div className="feedback-actions">
            {!f.is_read && (
              <button className="btn btn-sm btn-secondary" onClick={() => onMarkRead(f.id)}>
                ✓ Прочитано
              </button>
            )}
            <button className="btn btn-sm btn-danger" onClick={() => onDelete(f.id)}>
              🗑 Видалити
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
