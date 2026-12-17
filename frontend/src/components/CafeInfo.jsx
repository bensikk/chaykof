import React from 'react';
import useCafeInfo from '../hooks/useCafeInfo';
import '../styles/CafeInfo.css';

// Картка з інформацією про кафе: відкрито чи ні, години, Wi-Fi, адреса, телефон
export default function CafeInfo() {
  const info = useCafeInfo();
  if (!info) return null;

  return (
    <aside className="cafe-info">
      <div className={`cafe-status ${info.openNow ? 'open' : 'closed'}`}>
        <span className="cafe-status-dot" />
        {info.openNow ? 'Зараз відкрито' : 'Зараз зачинено'}
        {info.today && <span className="cafe-status-hours">{info.today.from}–{info.today.till}</span>}
      </div>

      {info.wifi && (
        <div className="cafe-info-item">
          <span className="cafe-info-label">📶 Wi-Fi</span>
          <span>{info.wifi}</span>
        </div>
      )}
      {info.phone && (
        <div className="cafe-info-item">
          <span className="cafe-info-label">☎️ Телефон</span>
          <a href={`tel:${info.phone}`}>{info.phone}</a>
        </div>
      )}
      {info.address && (
        <div className="cafe-info-item cafe-info-address">
          <span className="cafe-info-label">📍 Адреса</span>
          {info.mapUrl
            ? <a href={info.mapUrl} target="_blank" rel="noopener noreferrer">{info.address}</a>
            : <span>{info.address}</span>}
        </div>
      )}
    </aside>
  );
}
