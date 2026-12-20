import { useEffect } from 'react';

// Keep polling as a fallback if Realtime disconnects.
export function useBookingRefresh(refresh: () => void) {
  useEffect(() => {
    const update = () => { if (document.visibilityState === 'visible') refresh(); };
    const timer = window.setInterval(update, 30000);
    window.addEventListener('focus', update);
    window.addEventListener('booking-update', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
      window.removeEventListener('booking-update', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [refresh]);
}
