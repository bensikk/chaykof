import { useEffect, useRef } from 'react';

// Викликає callback одразу і потім кожні intervalMs, поки enabled.
// Поки вкладка прихована, не опитує, а при поверненні оновлює одразу.
export default function usePolling(callback, intervalMs, enabled = true) {
  const savedCallback = useRef(callback);
  savedCallback.current = callback;

  useEffect(() => {
    if (!enabled) return undefined;

    const tick = () => {
      if (!document.hidden) savedCallback.current();
    };
    const onVisible = () => {
      if (!document.hidden) savedCallback.current();
    };

    savedCallback.current();
    const id = setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [intervalMs, enabled]);
}
