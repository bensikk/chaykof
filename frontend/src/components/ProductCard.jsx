import React from 'react';
import { useCart } from '../context/CartContext';
import '../styles/ProductCard.css';

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const [quantity, setQuantity] = React.useState(1);
  const isAvailable = product.available !== false;

  const variants = Array.isArray(product.variants) && product.variants.length > 0
    ? product.variants
    : [{ id: null, label: 'Стандарт', price: product.price, is_default: true }];

  const defaultVariant = variants.find(v => v.is_default) || variants[0];
  const [selectedVariantId, setSelectedVariantId] = React.useState(defaultVariant?.id);

  const selectedVariant = variants.find(v => String(v.id) === String(selectedVariantId)) || defaultVariant;

  const handleAddToCart = () => {
    if (!isAvailable) return;
    addToCart(product, selectedVariant, quantity);
    setQuantity(1);
  };

  const handleImageError = (e) => {
    e.target.style.display = 'none';
    const placeholder = e.target.parentElement?.querySelector('.product-image-placeholder');
    if (placeholder) {
      placeholder.style.display = 'flex';
    }
  };

  // Зовнішні посилання лишаємо як є, файли з /uploads віддає бекенд через проксі Vite
  const imageSrc = product.image_url && !/^(https?:)?\//.test(product.image_url)
    ? `/${product.image_url}`
    : product.image_url;

  return (
    <div className={`product-card ${!isAvailable ? 'unavailable' : ''}`}>
      <div className="product-image-container">
        {product.image_url ? (
          <img 
            src={imageSrc}
            alt={product.name} 
            className="product-image" 
            onError={handleImageError}
          />
        ) : null}
        <div className="product-image-placeholder">
          Немає фото
        </div>
        {!isAvailable && (
          <div className="availability-badge">Недоступно</div>
        )}
      </div>
      
      <div className="product-info">
        <h3 className="product-name">{product.name}</h3>
        <p className="product-description">{product.description}</p>

        <div className="variant-select">
          <label htmlFor={`variant-${product.id}`}>Виберіть вагу/порцію</label>
          <select
            id={`variant-${product.id}`}
            value={selectedVariantId ?? ''}
            onChange={(e) => setSelectedVariantId(e.target.value)}
            disabled={!isAvailable}
          >
            {variants.map(v => (
              <option key={v.id ?? 'default'} value={v.id ?? ''}>
                {v.label}{v.grams ? ` • ${v.grams} г` : ''} — {v.price} ₴
              </option>
            ))}
          </select>
        </div>
        
        <div className="product-footer">
          <div className="price-section">
            <span className="price">{selectedVariant?.price ?? product.price} ₴</span>
          </div>
          
          <div className="quantity-section">
            <button 
              className="qty-btn"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              disabled={!isAvailable}
            >
              −
            </button>
            <input 
              type="number" 
              value={quantity} 
              onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
              min="1"
              className="qty-input"
              disabled={!isAvailable}
            />
            <button 
              className="qty-btn"
              onClick={() => setQuantity(quantity + 1)}
              disabled={!isAvailable}
            >
              +
            </button>
          </div>
          
          <button className="add-to-cart-btn" onClick={handleAddToCart} disabled={!isAvailable}>
            {isAvailable ? 'До кошика' : 'Недоступно'}
          </button>
        </div>
      </div>
    </div>
  );
}
