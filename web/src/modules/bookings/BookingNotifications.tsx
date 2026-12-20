import { useEffect, useState } from 'react';
import { Bell, BellOff, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { bookingNotifications } from '../../../../shared/booking-notifications';

const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
const storageKey = 'vecung-push-owner';

async function subscription() {
  const registration = await navigator.serviceWorker.getRegistration('/');
  return registration?.pushManager.getSubscription();
}

export async function disablePush() {
  if ('serviceWorker' in navigator && 'PushManager' in window) {
    const current = await subscription();
    if (current) {
      await current.unsubscribe();
      const { supabase } = await import('../../lib/supabase');
      await supabase.rpc('unregister_booking_push', { input: { endpoint: current.endpoint } });
    }
  }
  localStorage.removeItem(storageKey);
}

export function PushButton({ uid }: { uid: string }) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const supported = key && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  useEffect(() => {
    if (!supported) return;
    let active = true;
    subscription().then(current => {
      if (active) setEnabled(Boolean(current && localStorage.getItem(storageKey) === uid));
    }).catch(() => {});
    return () => { active = false; };
  }, [uid, supported]);
  if (!supported) return null;

  async function toggle() {
    setBusy(true);
    setError('');
    try {
      if (enabled) {
        await disablePush();
        setEnabled(false);
        return;
      }
      if (await Notification.requestPermission() !== 'granted') {
        setError('Hãy cho phép thông báo trong cài đặt trình duyệt.');
        return;
      }
      await navigator.serviceWorker.register('/booking-sw.js');
      const registration = await navigator.serviceWorker.ready;
      if (localStorage.getItem(storageKey) !== uid) await disablePush();
      const device = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const { supabase } = await import('../../lib/supabase');
      const { error } = await supabase.rpc('register_booking_push', { input: device.toJSON() });
      if (error) throw error;
      localStorage.setItem(storageKey, uid);
      setEnabled(true);
    } catch {
      setError('Không thể cập nhật thông báo. Vui lòng thử lại.');
    } finally { setBusy(false); }
  }

  return <div>
    <button type="button" className="button secondary" disabled={busy} aria-pressed={enabled} onClick={toggle}>
      {enabled ? <BellOff size={17}/> : <Bell size={17}/>}
      {enabled ? 'Tắt thông báo đẩy' : 'Bật thông báo đẩy'}
    </button>
    {error && <p role="alert">{error}</p>}
  </div>;
}

export function BookingNotifications({ uid }: { uid: string }) {
  const [notice, setNotice] = useState<typeof bookingNotifications.WAITING | null>(null);
  useEffect(() => {
    let active = true;
    let close: (() => void) | undefined;
    let timer: number | undefined;
    import('../../lib/supabase').then(({ supabase }) => {
      if (!active) return;
      const channel = supabase.channel('booking-notifications-' + uid)
        .on('postgres_changes', {
          event: 'INSERT', schema: 'public', table: 'booking_notifications', filter: 'recipient_id=eq.' + uid,
        }, ({ new: row }) => {
          if (!active || row.recipient_id !== uid) return;
          window.dispatchEvent(new Event('booking-update'));
          if (document.hidden) return;
          setNotice(bookingNotifications[row.kind as keyof typeof bookingNotifications]);
          clearTimeout(timer);
          timer = window.setTimeout(() => setNotice(null), 10000);
        }).subscribe();
      close = () => { void supabase.removeChannel(channel); };
    });
    return () => { active = false; clearTimeout(timer); close?.(); };
  }, [uid]);

  return notice && <aside className="booking-toast" role="status">
    <Bell size={20}/>
    <Link to={notice.path} onClick={() => setNotice(null)}><strong>{notice.title}</strong><br/>{notice.body}</Link>
    <button className="icon-button" aria-label="Đóng thông báo" onClick={() => setNotice(null)}><X size={17}/></button>
  </aside>;
}
