import React from 'react';
import { Link } from 'react-router-dom';
import useCafeInfo from '../hooks/useCafeInfo';
import '../styles/Footer.css';

const DAY_NAMES = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

// «Пн-Нд: 07:45 - 22:00», якщо графік щодня однаковий, інакше по днях
const formatWorkTime = (workTime = []) => {
  const active = workTime.filter((d) => d.active);
  if (active.length === 0) return ['Зачинено'];
  const same = active.length === 7 && active.every((d) => d.from === active[0].from && d.till === active[0].till);
  if (same) return [`Пн-Нд: ${active[0].from} - ${active[0].till}`];
  // Понеділок першим
  return [...workTime]
    .sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7))
    .map((d) => `${DAY_NAMES[d.day]}: ${d.active ? `${d.from} - ${d.till}` : 'вихідний'}`);
};

export default function Footer() {
  const info = useCafeInfo();

  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-section">
          <h3>🏠 Контакти</h3>
          {info?.address && <p>{info.address}</p>}
          {info?.phone && <p>☎️ <a href={`tel:${info.phone}`}>{info.phone}</a></p>}
        </div>

        <div className="footer-section">
          <h3>🕐 Години роботи</h3>
          {info && (
            <p className={`footer-status ${info.openNow ? 'open' : 'closed'}`}>
              ● {info.openNow ? 'Зараз відкрито' : 'Зараз зачинено'}
            </p>
          )}
          {info && formatWorkTime(info.workTime).map((line) => <p key={line}>{line}</p>)}
          {info?.wifi && <p>📶 Wi-Fi: {info.wifi}</p>}
        </div>

        <div className="footer-section">
          <h3>📱 Соціальні мережі</h3>
          {info?.instagram && (
            <a href={info.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>
          )}
          <br />
          {info?.facebook && (
            <a href={info.facebook} target="_blank" rel="noopener noreferrer">Facebook</a>
          )}
        </div>

        {info?.mapUrl && (
          <div className="footer-section">
            <h3>📍 Локація</h3>
            <a href={info.mapUrl} target="_blank" rel="noopener noreferrer">На Google Maps</a>
          </div>
        )}
      </div>

      <div className="footer-bottom">
        <p>&copy; {new Date().getFullYear()} Сімейне кафе CHAYKOF & LOFT BAR. Усі права захищені.</p>
        <Link to="/login" className="footer-staff-link">Вхід для персоналу</Link>
      </div>
    </footer>
  );
}
