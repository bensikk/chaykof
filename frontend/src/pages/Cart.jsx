import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../api/client';
import '../styles/Cart.css';

export default function Cart() {
  const { cart, removeFromCart, updateQuantity, clearCart, getTotalPrice } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = React.useState(false);
  const [orderType, setOrderType] = React.useState('takeaway');
  const [tableNumber, setTableNumber] = React.useState('');
  const [orderError, setOrderError] = React.useState('');

  const handleCheckout = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    setOrderError('');
    if (orderType === 'dine_in' && !tableNumber.trim()) {
      setOrderError('Оберіть номер столика для замовлення в кафе');
      return;
    }

    setLoading(true);
    try {
      const items = cart.map(item => ({
        product_id: item.id,
        // Без варіанта сервер візьме варіант за замовчуванням
        variant_id: Number.isInteger(item.variant?.id) ? item.variant.id : null,
        quantity: item.quantity
      }));

      await api.post('/orders', {
        items,
        order_type: orderType,
        table_number: orderType === 'dine_in' ? tableNumber.trim() : null
      });

      alert('Замовлення успішно створено!');
      clearCart();
      setTableNumber('');
      setOrderType('takeaway');
    } catch (err) {
      setOrderError(getErrorMessage(err, 'Не вдалося оформити замовлення'));
    } finally {
      setLoading(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="cart-page">
        <h1>🛒 Ваш кошик</h1>
        <div className="empty-cart">
          <p>Кошик порожній</p>
          <Link to="/menu" className="btn btn-primary">Перейти в меню</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <h1>🛒 Ваш кошик</h1>

      <div className="cart-container">
        <div className="cart-items">
          {cart.map(item => (
            <div key={`${item.id}-${item.variant?.id ?? 'default'}`} className="cart-item">
              <div className="cart-item-info">
                <h3>{item.name}</h3>
                {item.variant && (
                  <p className="cart-item-variant">{item.variant.label}{item.variant.grams ? ` • ${item.variant.grams} г` : ''}</p>
                )}
                <p>{item.price} ₴</p>
              </div>

              <div className="cart-item-quantity">
                <button onClick={() => updateQuantity(item.id, item.variant?.id, item.quantity - 1)}>−</button>
                <input type="number" value={item.quantity} readOnly />
                <button onClick={() => updateQuantity(item.id, item.variant?.id, item.quantity + 1)}>+</button>
              </div>

              <div className="cart-item-total">
                {(item.price * item.quantity).toFixed(2)} ₴
              </div>

              <button 
                className="btn btn-danger"
                onClick={() => removeFromCart(item.id, item.variant?.id)}
              >
                Видалити
              </button>
            </div>
          ))}
        </div>

        <div className="cart-summary">
          <h2>Сумарна вартість</h2>
          <div className="summary-line">
            <span>Товари ({cart.length}):</span>
            <span>{getTotalPrice().toFixed(2)} ₴</span>
          </div>
          <div className="summary-total">
            <strong>Всього:</strong>
            <strong>{getTotalPrice().toFixed(2)} ₴</strong>
          </div>

          <div className="order-type">
            <p className="order-type-title">Тип замовлення</p>
            <div className="order-type-options">
              <label className={`order-type-option ${orderType === 'takeaway' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="orderType"
                  value="takeaway"
                  checked={orderType === 'takeaway'}
                  onChange={() => setOrderType('takeaway')}
                />
                З собою
              </label>
              <label className={`order-type-option ${orderType === 'dine_in' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="orderType"
                  value="dine_in"
                  checked={orderType === 'dine_in'}
                  onChange={() => setOrderType('dine_in')}
                />
                В кафе
              </label>
            </div>

            {orderType === 'dine_in' && (
              <div className="table-select">
                <label>Номер столика</label>
                <input
                  type="text"
                  placeholder="Напр. 5"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                />
              </div>
            )}

            {orderError && <div className="order-error">{orderError}</div>}
          </div>

          <button 
            className="btn btn-primary btn-block"
            onClick={handleCheckout}
            disabled={loading}
          >
            {!user ? 'Увійдіть, щоб оформити замовлення' : (loading ? 'Обробка...' : 'Оформити замовлення')}
          </button>

          <button 
            className="btn btn-secondary btn-block"
            onClick={clearCart}
          >
            Очистити кошик
          </button>
        </div>
      </div>
    </div>
  );
}
