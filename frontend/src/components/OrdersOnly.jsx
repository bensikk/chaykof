import React from 'react';
import { Navigate } from 'react-router-dom';
import useCafeInfo from '../hooks/useCafeInfo';

// Сторінки замовлень (кошик, мої замовлення, реєстрація) відкриваються, лише коли замовлення увімкнені
export default function OrdersOnly({ children }) {
  const info = useCafeInfo();
  if (!info) return null;
  return info.ordersEnabled ? children : <Navigate to="/menu" replace />;
}
