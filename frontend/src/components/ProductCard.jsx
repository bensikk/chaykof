import React from 'react';
import { useCart } from '../context/CartContext';
import { useOrdersEnabled } from '../hooks/useCafeInfo';
import { PRODUCT_LABELS } from '../constants/labels';
import '../styles/ProductCard.css';

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const ordersEnabled = useOrdersEnabled();
  const [quantity, setQuantity] = React.useState(1);
  const [imageFailed, setImageFailed] = React.useState(false);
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

  // Зовнішні посилання лишаємо як є, файли з /uploads віддає бекенд через проксі Vite
  const imageSrc = product.image_url && !/^(https?:)?\//.test(product.image_url)
    ? `/${product.image_url}`
    : product.image_url;

  return (
    <div className={`product-card ${!isAvailable ? 'unavailable' : ''}`}>
      {/* Фото показуємо, лише якщо воно є: більшість страв на choiceqr без фото */}
      {product.image_url && !imageFailed && (
        <div className="product-image-container">
          <img
            src={imageSrc}
            alt={product.name}
            className="product-image"
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        </div>
      )}

      <div className="product-info">
        <div className="product-title-row">
          <h3 className="product-name">{product.name}</h3>
          {!isAvailable && <span className="availability-badge">Недоступно</span>}
        </div>

        {product.labels?.length > 0 && (
          <div className="product-labels">
            {product.labels.filter(l => PRODUCT_LABELS[l]).map(l => (
              <span key={l} className={`product-label label-${l}`}>
                {PRODUCT_LABELS[l].icon} {PRODUCT_LABELS[l].text}
              </span>
            ))}
          </div>
        )}

        {product.description && <p className="product-description">{product.description}</p>}

        {variants.length > 1 ? (
          <div className="variant-select">
            <label htmlFor={`variant-${product.id}`}>Порція</label>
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
        ) : (
          selectedVariant?.label && selectedVariant.label !== 'Стандарт' && (
            <p className="product-weight">{selectedVariant.label}{selectedVariant.grams ? ` • ${selectedVariant.grams} г` : ''}</p>
          )
        )}
        
        <div className="product-footer">
          <div className="price-section">
            <span className="price">{selectedVariant?.price ?? product.price} ₴</span>
          </div>
          
          {ordersEnabled && (
          <>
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
          </>
          )}
        </div>
      </div>
    </div>
  );
}
