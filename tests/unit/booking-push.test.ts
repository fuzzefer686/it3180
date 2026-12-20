import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';
import { bookingNotifications } from '../../shared/booking-notifications';

it.each(['WAITING', 'CONFIRMED'] as const)('hiển thị và mở đúng danh sách cho %s', async kind => {
  const showNotification = vi.fn();
  const openWindow = vi.fn();
  const origin = 'https://example.org';
  const events = new Map();
  const self = { location: { origin }, registration: { showNotification }, clients: { openWindow },
    addEventListener: events.set.bind(events) };
  runInNewContext(readFileSync('web/public/booking-sw.js', 'utf8'), { self, URL });
  const message = bookingNotifications[kind];
  events.get('push')({ data: { json: () => ({ ...message, tag: 'id' }) }, waitUntil: vi.fn() });
  expect(showNotification).toHaveBeenCalledWith(message.title, { body: message.body, tag: 'id', data: message.path });
  const click = (data: string) => events.get('notificationclick')({ notification: { close: vi.fn(), data }, waitUntil: vi.fn() });
  click('https://elsewhere.example/dat-chuyen');
  expect(openWindow).not.toHaveBeenCalled();
  click(message.path);
  expect(openWindow).toHaveBeenCalledWith(origin + '/dat-chuyen?notice=' + (kind === 'WAITING' ? 'driver' : 'passenger'));
});
