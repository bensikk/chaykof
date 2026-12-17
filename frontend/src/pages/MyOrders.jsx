import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import usePolling from '../hooks/usePolling';
import { ORDER_STATUSES } from '../constants/labels';
import '../styles/ManagerPanel.css';
import '../styles/MyOrders.css';

const STEPS = ['pending', 'accepted', 'preparing', 'ready', 'completed'];
const REFRESH_MS = 10000;

// Замовлення користувача; статус оновлюється сам, поки сторінка відкрита
export default function MyOrders() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState(null);

  usePolling(() => {
    api.get('/orders')
      .then((response) => setOrders(response.data))
      .catch((err) => console.error('Error fetching orders:', err));
  }, REFRESH_MS, Boolean(user));

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="my-orders">
      <h1>Мої замовлення</h1>
      <p className="my-orders-hint">Статус оновлюється автоматично</p>

      {orders === null ? (
        <p className="loading">Завантаження...</p>
      ) : orders.length === 0 ? (
        <div className="empty-cart">
          <p>У вас ще немає замовлень</p>
          <Link to="/menu" className="btn btn-primary">Перейти в меню</Link>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => {
            const status = ORDER_STATUSES[order.status] || { label: order.status, className: '' };
            const step = STEPS.indexOf(order.status);
            return (
              <div key={order.id} className="order-card">
                <div className="order-header">
                  <div>
                    <h3>Замовлення #{order.id}</h3>
                    <p className="order-date">{new Date(order.created_at).toLocaleString('uk-UA')}</p>
                  </div>
                  <span className={`status-badge ${status.className}`}>{status.label}</span>
                </div>

                {order.status !== 'cancelled' && (
                  <ol className="order-progress">
                    {STEPS.slice(0, 4).map((s, index) => (
                      <li key={s} className={index <= step ? 'done' : ''}>{ORDER_STATUSES[s].label}</li>
                    ))}
                  </ol>
                )}

                <p className="order-type-line">
                  {order.order_type === 'dine_in' ? `В кафе, столик ${order.table_number}` : 'З собою'}
                </p>

                <div className="order-items">
                  {order.items.map((item) => (
                    <div key={item.id} className="order-item">
                      <span>{item.product_name}{item.variant_label ? ` (${item.variant_label})` : ''}</span>
                      <span>x{item.quantity}</span>
                      <span>{(item.price * item.quantity).toFixed(2)} ₴</span>
                    </div>
                  ))}
                </div>

                <div className="order-total">
                  <strong>Всього:</strong>
                  <strong>{Number(order.total_price).toFixed(2)} ₴</strong>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
