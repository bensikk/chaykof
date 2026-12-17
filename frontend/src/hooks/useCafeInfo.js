import { useEffect, useState } from 'react';
import api from '../api/client';

// Інформація про кафе (контакти, Wi-Fi, години, «відкрито зараз», чи працюють замовлення).
// Один запит на всю сторінку: усі компоненти отримують ту саму відповідь.
let cached = null;
let pending = null;
const listeners = new Set();

const load = () => {
  pending ??= api.get('/settings/cafe')
    .then((response) => {
      cached = response.data;
      listeners.forEach((notify) => notify(cached));
      return cached;
    })
    .finally(() => setTimeout(() => { pending = null; }, 60 * 1000));
  return pending;
};

// Після змін в адмінці: перечитати і оновити футер та інші місця
export function reloadCafeInfo() {
  pending = null;
  return load();
}

export default function useCafeInfo() {
  const [info, setInfo] = useState(cached);

  useEffect(() => {
    listeners.add(setInfo);
    load().catch((err) => console.error('Failed to load cafe info:', err));
    return () => { listeners.delete(setInfo); };
  }, []);

  return info;
}

// Поки відповідь не прийшла, вважаємо замовлення вимкненими: кошик не блимне на візитці
export function useOrdersEnabled() {
  return useCafeInfo()?.ordersEnabled === true;
}
