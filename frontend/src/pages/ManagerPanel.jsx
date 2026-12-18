import React, { useState, useEffect, useRef } from 'react';
import api, { getErrorMessage } from '../api/client';
import { useRequireRole } from '../context/AuthContext';
import usePolling from '../hooks/usePolling';
import { useOrdersEnabled } from '../hooks/useCafeInfo';
import FeedbackList from '../components/FeedbackList';
import { ORDER_STATUSES } from '../constants/labels';
import { unlockSound, playBeep } from '../utils/beep';
import '../styles/ManagerPanel.css';

const ORDERS_REFRESH_MS = 5000;
const FEEDBACK_REFRESH_MS = 30000;

export default function ManagerPanel() {
  const allowed = useRequireRole('manager', 'admin');
  const ordersEnabled = useOrdersEnabled();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('today');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ordersPerPage = 10;
  const [tab, setTab] = useState('orders');
  const [feedback, setFeedback] = useState([]);
  const [soundOn, setSoundOn] = useState(false);
  const [newOrderIds, setNewOrderIds] = useState(() => new Set());
  const knownOrderIds = useRef(null);
  const soundOnRef = useRef(soundOn);
  soundOnRef.current = soundOn;

  // Нові замовлення підтягуються самі: підсвічуємо їх і подаємо звуковий сигнал
  const fetchOrders = async () => {
    try {
      const response = await api.get('/orders/all');
      const data = response.data;

      if (knownOrderIds.current) {
        const fresh = data.filter((o) => !knownOrderIds.current.has(o.id) && o.status === 'pending');
        if (fresh.length > 0) {
          setNewOrderIds((prev) => new Set([...prev, ...fresh.map((o) => o.id)]));
          if (soundOnRef.current) playBeep();
        }
      }
      knownOrderIds.current = new Set(data.map((o) => o.id));
      setOrders(data);
    } catch (err) {
      console.error('Error fetching orders:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFeedback = () => {
    api.get('/feedback')
      .then((response) => setFeedback(response.data))
      .catch((err) => console.error('Error fetching feedback:', err));
  };

  usePolling(fetchOrders, ORDERS_REFRESH_MS, allowed && ordersEnabled);
  usePolling(fetchFeedback, FEEDBACK_REFRESH_MS, allowed);

  // Кількість замовлень, що чекають, видно у вкладці браузера
  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  useEffect(() => {
    const original = document.title;
    if (pendingCount > 0) document.title = `(${pendingCount}) Нові замовлення · ${original}`;
    return () => { document.title = original; };
  }, [pendingCount]);

  const toggleSound = () => {
    if (!soundOn && unlockSound()) {
      setSoundOn(true);
      playBeep();
    } else {
      setSoundOn(false);
    }
  };

  const markFeedbackRead = async (id) => {
    try {
      await api.patch(`/feedback/${id}/read`);
      setFeedback((prev) => prev.map((f) => (f.id === id ? { ...f, is_read: true } : f)));
    } catch (err) {
      alert('Помилка: ' + getErrorMessage(err));
    }
  };

  const deleteFeedback = async (id) => {
    if (!window.confirm('Видалити відгук? Його не можна буде відновити.')) return;
    try {
      await api.delete(`/feedback/${id}`);
      setFeedback((prev) => prev.filter((f) => f.id !== id));
    } catch (err) {
      alert('Помилка: ' + getErrorMessage(err));
    }
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: newStatus });
      setNewOrderIds((prev) => {
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
      fetchOrders();
    } catch (err) {
      alert('Помилка: ' + getErrorMessage(err));
    }
  };

  const getStatusBadge = (status) => {
    const badge = ORDER_STATUSES[status] || { label: status, className: '' };
    return <span className={`status-badge ${badge.className}`}>{badge.label}</span>;
  };

  const unreadFeedback = feedback.filter((f) => !f.is_read).length;

  const filterByDate = (order) => {
    const orderDate = new Date(order.created_at);
    const now = new Date();
    
    switch(dateFilter) {
      case 'today':
        return orderDate.toDateString() === now.toDateString();
      case 'week':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        return orderDate >= weekAgo;
      case 'month':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        return orderDate >= monthAgo;
      default:
        return true;
    }
  };

  const filteredOrders = orders.filter(order => {
    const statusMatch = filter === 'all' || order.status === filter;
    const dateMatch = filterByDate(order);
    const searchMatch = searchTerm === '' || 
      order.id.toString().includes(searchTerm) ||
      (order.user_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (order.user_login || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (order.user_phone || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    return statusMatch && dateMatch && searchMatch;
  });

  const indexOfLastOrder = currentPage * ordersPerPage;
  const indexOfFirstOrder = indexOfLastOrder - ordersPerPage;
  const currentOrders = filteredOrders.slice(indexOfFirstOrder, indexOfLastOrder);
  const totalPages = Math.ceil(filteredOrders.length / ordersPerPage);

  if (!allowed) return null;

  // Без онлайн-замовлень панель показує лише відгуки гостей
  if (!ordersEnabled) {
    return (
      <div className="manager-panel">
        <h1>💬 Відгуки гостей</h1>
        <FeedbackList feedback={feedback} onMarkRead={markFeedbackRead} onDelete={deleteFeedback} />
      </div>
    );
  }

  return (
    <div className="manager-panel">
      <h1>👨‍💼 Панель менеджера</h1>

      <div className="manager-toolbar">
        <div className="manager-tabs">
          <button className={`filter-btn ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
            Замовлення {pendingCount > 0 && <span className="tab-badge">{pendingCount}</span>}
          </button>
          <button className={`filter-btn ${tab === 'feedback' ? 'active' : ''}`} onClick={() => setTab('feedback')}>
            Відгуки {unreadFeedback > 0 && <span className="tab-badge">{unreadFeedback}</span>}
          </button>
        </div>
        <div className="live-indicator">
          <span className="live-dot" /> Оновлюється автоматично
          <button className="btn btn-sm btn-secondary" onClick={toggleSound}>
            {soundOn ? '🔔 Звук увімкнено' : '🔕 Увімкнути звук'}
          </button>
        </div>
      </div>

      {tab === 'feedback' ? (
        <FeedbackList feedback={feedback} onMarkRead={markFeedbackRead} onDelete={deleteFeedback} />
      ) : (
      <>

      <div className="search-bar">
        <input
          type="text"
          placeholder="🔍 Пошук за номером, ім'ям, логіном або телефоном..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setCurrentPage(1);
          }}
          className="search-input"
        />
      </div>

      <div className="date-filters">
        <button
          className={`date-btn ${dateFilter === 'today' ? 'active' : ''}`}
          onClick={() => { setDateFilter('today'); setCurrentPage(1); }}
        >
          Сьогодні
        </button>
        <button
          className={`date-btn ${dateFilter === 'all' ? 'active' : ''}`}
          onClick={() => { setDateFilter('all'); setCurrentPage(1); }}
        >
          Всі дати
        </button>
        <button
          className={`date-btn ${dateFilter === 'week' ? 'active' : ''}`}
          onClick={() => { setDateFilter('week'); setCurrentPage(1); }}
        >
          Тиждень
        </button>
        <button
          className={`date-btn ${dateFilter === 'month' ? 'active' : ''}`}
          onClick={() => { setDateFilter('month'); setCurrentPage(1); }}
        >
          Місяць
        </button>
      </div>

      <div className="filters">
        <button
          className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
          onClick={() => { setFilter('all'); setCurrentPage(1); }}
        >
          Всі ({orders.length})
        </button>
        <button
          className={`filter-btn ${filter === 'pending' ? 'active' : ''}`}
          onClick={() => { setFilter('pending'); setCurrentPage(1); }}
        >
          Очікують ({orders.filter(o => o.status === 'pending').length})
        </button>
        <button
          className={`filter-btn ${filter === 'accepted' ? 'active' : ''}`}
          onClick={() => { setFilter('accepted'); setCurrentPage(1); }}
        >
          Прийнято ({orders.filter(o => o.status === 'accepted').length})
        </button>
        <button
          className={`filter-btn ${filter === 'preparing' ? 'active' : ''}`}
          onClick={() => { setFilter('preparing'); setCurrentPage(1); }}
        >
          Готується ({orders.filter(o => o.status === 'preparing').length})
        </button>
        <button
          className={`filter-btn ${filter === 'ready' ? 'active' : ''}`}
          onClick={() => { setFilter('ready'); setCurrentPage(1); }}
        >
          Готово ({orders.filter(o => o.status === 'ready').length})
        </button>
      </div>

      <div className="results-info">
        Показано {currentOrders.length} з {filteredOrders.length} замовлень
      </div>

      {loading ? (
        <p className="loading">Завантаження...</p>
      ) : (
        <>
        <div className="orders-list">
          {currentOrders.length > 0 ? (
            currentOrders.map(order => (
              <div key={order.id} className={`order-card ${newOrderIds.has(order.id) ? 'order-new' : ''}`}>
                <div className="order-header">
                  <div>
                    <h3>Замовлення #{order.id}</h3>
                    <p className="order-date">
                      {new Date(order.created_at).toLocaleString('uk-UA')}
                    </p>
                  </div>
                  {getStatusBadge(order.status)}
                </div>

                <div className="order-customer">
                  <p><strong>Клієнт:</strong> {order.user_name}</p>
                  {order.user_phone && <p><strong>Телефон:</strong> {order.user_phone}</p>}
                  <p><strong>Тип:</strong> {order.order_type === 'dine_in' ? 'В кафе' : 'З собою'}</p>
                  {order.order_type === 'dine_in' && order.table_number && (
                    <p><strong>Столик:</strong> {order.table_number}</p>
                  )}
                </div>

                <div className="order-items">
                  <h4>Товари:</h4>
                  {order.items && order.items.map((item, idx) => (
                    <div key={idx} className="order-item">
                      <span>{item.product_name}{item.variant_label ? ` (${item.variant_label}${item.variant_grams ? ` • ${item.variant_grams} г` : ''})` : ''}</span>
                      <span>x{item.quantity}</span>
                      <span>{(item.price * item.quantity).toFixed(2)} ₴</span>
                    </div>
                  ))}
                </div>

                <div className="order-total">
                  <strong>Всього:</strong>
                  <strong>{parseFloat(order.total_price).toFixed(2)} ₴</strong>
                </div>

                <div className="order-actions">
                  {order.status === 'pending' && (
                    <>
                      <button
                        className="btn btn-success"
                        onClick={() => updateOrderStatus(order.id, 'accepted')}
                      >
                        ✓ Прийняти
                      </button>
                      <button
                        className="btn btn-danger"
                        onClick={() => updateOrderStatus(order.id, 'cancelled')}
                      >
                        ✗ Скасувати
                      </button>
                    </>
                  )}
                  {order.status === 'accepted' && (
                    <button
                      className="btn btn-primary"
                      onClick={() => updateOrderStatus(order.id, 'preparing')}
                    >
                      🍳 Почати готувати
                    </button>
                  )}
                  {order.status === 'preparing' && (
                    <button
                      className="btn btn-warning"
                      onClick={() => updateOrderStatus(order.id, 'ready')}
                    >
                      ✓ Готово
                    </button>
                  )}
                  {order.status === 'ready' && (
                    <button
                      className="btn btn-success"
                      onClick={() => updateOrderStatus(order.id, 'completed')}
                    >
                      ✓ Видано
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <p className="no-orders">Немає замовлень за обраними фільтрами</p>
          )}
        </div>

        {totalPages > 1 && (
          <div className="pagination">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="pagination-btn"
            >
              ← Попередня
            </button>
            
            <div className="pagination-pages">
              {[...Array(totalPages)].map((_, index) => (
                <button
                  key={index + 1}
                  onClick={() => setCurrentPage(index + 1)}
                  className={`pagination-page ${currentPage === index + 1 ? 'active' : ''}`}
                >
                  {index + 1}
                </button>
              ))}
            </div>

            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="pagination-btn"
            >
              Наступна →
            </button>
          </div>
        )}
        </>
      )}
      </>
      )}
    </div>
  );
}
