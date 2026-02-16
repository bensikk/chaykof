import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext();

export function CartProvider({ children }) {
  const auth = useAuth();
  const user = auth?.user ?? null;
  const loading = auth?.loading ?? false;
  const [cart, setCart] = useState([]);
  const hydratedKeyRef = useRef(null);

  const storageKey = user ? `cart_user_${user.id}` : 'cart_guest';

  useEffect(() => {
    if (loading) return;

    try {
      const saved = localStorage.getItem(storageKey);
      setCart(saved ? JSON.parse(saved) : []);
    } catch (err) {
      console.error('Failed to load cart from storage:', err);
      setCart([]);
    }

    hydratedKeyRef.current = storageKey;
  }, [storageKey, loading]);

  useEffect(() => {
    if (loading) return;
    if (hydratedKeyRef.current !== storageKey) return;

    try {
      localStorage.setItem(storageKey, JSON.stringify(cart));
    } catch (err) {
      console.error('Failed to save cart to storage:', err);
    }
  }, [cart, storageKey, loading]);

  const addToCart = (product, variant, quantity = 1) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(
        item => item.id === product.id && item.variant?.id === variant?.id
      );
      if (existingItem) {
        return prevCart.map(item =>
          item.id === product.id && item.variant?.id === variant?.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prevCart, { ...product, variant, price: variant?.price ?? product.price, quantity }];
    });
  };

  const removeFromCart = (productId, variantId) => {
    setCart(prevCart => prevCart.filter(item => !(item.id === productId && item.variant?.id === variantId)));
  };

  const updateQuantity = (productId, variantId, quantity) => {
    if (quantity <= 0) {
      removeFromCart(productId, variantId);
    } else {
      setCart(prevCart =>
        prevCart.map(item =>
          item.id === productId && item.variant?.id === variantId
            ? { ...item, quantity }
            : item
        )
      );
    }
  };

  const clearCart = () => {
    setCart([]);
  };

  const getTotalPrice = () => {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  return (
    <CartContext.Provider value={{ 
      cart, 
      addToCart, 
      removeFromCart, 
      updateQuantity, 
      clearCart,
      getTotalPrice
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
