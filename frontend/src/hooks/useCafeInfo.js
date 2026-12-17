import { useEffect, useState } from 'react';
import api from '../api/client';

// Інформація про кафе (контакти, Wi-Fi, години, «відкрито зараз»).
// Один запит на всю сторінку: компоненти, що просять одночасно, отримують ту саму відповідь.
let pending = null;

export default function useCafeInfo() {
  const [info, setInfo] = useState(null);

  useEffect(() => {
    let active = true;
    pending ??= api.get('/settings/cafe')
      .then((response) => response.data)
      .finally(() => setTimeout(() => { pending = null; }, 60 * 1000));

    pending
      .then((data) => active && setInfo(data))
      .catch((err) => console.error('Failed to load cafe info:', err));

    return () => { active = false; };
  }, []);

  return info;
}
