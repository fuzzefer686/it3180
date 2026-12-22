// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WalletsPage } from '../../web/src/modules/wallets/WalletsPage';

const mocks = vi.hoisted(() => ({
  bookings: vi.fn(), topUp: vi.fn(), uid: 'passenger',
}));
vi.mock('../../web/src/modules/auth/SessionProvider', () => ({
  useSession: () => ({ user: { id: mocks.uid }, loading: false }),
}));
vi.mock('../../web/src/modules/bookings/booking-api', () => ({ listMyBookings: mocks.bookings }));
vi.mock('../../web/src/lib/callable', () => ({
  callFunction: async (name: string, input: unknown) => {
    if (name === 'topUpDemo') return mocks.topUp(input);
    if (name === 'getMyWallet') return { wallet: { uid: mocks.uid, balancePoints: 1_000_000 }, ledgerEntries: [] };
    throw new Error(name);
  },
}));

const ride = { id: 'ride', passengerId: 'passenger', status: 'COMPLETED', farePoints: 1000,
  pickupLabel: 'Bách Khoa', dropoffLabel: 'Giáp Bát', paymentId: null };
const cursor = { createdAt: '2026-12-01', id: 'ride' };
const firstPage = { items: [ride], nextCursor: cursor };

async function openWallet() {
  const view = render(<MemoryRouter><WalletsPage /></MemoryRouter>);
  await screen.findByText('1.000.000 điểm');
  return view;
}

beforeEach(() => {
  mocks.uid = 'passenger';
  mocks.bookings.mockResolvedValue({ items: [], nextCursor: null });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it('giữ chuyến đã tải khi trang sau lỗi và cho tải lại danh sách', async () => {
  mocks.bookings.mockResolvedValueOnce(firstPage).mockRejectedValueOnce(new Error('offline'));
  await openWallet();
  expect(mocks.bookings).toHaveBeenCalledWith({ group: 'HISTORY', cursor });
  expect(screen.getByRole('alert').textContent).toContain('Chưa tải đủ');
  expect(screen.getByText(/Bách Khoa/)).toBeTruthy();

  mocks.bookings.mockResolvedValueOnce(firstPage).mockResolvedValueOnce({
    items: [{ ...ride, id: 'next', pickupLabel: 'Hồ Tây' }, { ...ride, id: 'paid', paymentId: 'p' }],
    nextCursor: null,
  });
  fireEvent.click(screen.getByRole('button', { name: 'Tải lại danh sách' }));
  expect(await screen.findByText(/Hồ Tây/)).toBeTruthy();
  expect(screen.getByText('2 chuyến chờ thanh toán')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('mở lại ví sau khi mất phản hồi vẫn dùng mã cũ đến khi nạp thành công', async () => {
  mocks.topUp.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({
    balancePoints: 1_100_000,
    entry: { id: 'entry', kind: 'DEMO_TOP_UP', deltaPoints: 100000, createdAtMs: 1 },
  });
  const first = await openWallet();
  fireEvent.click(screen.getByRole('button', { name: /Thêm 100/ }));
  await screen.findByRole('alert');
  first.unmount();

  await openWallet();
  fireEvent.click(screen.getByRole('button', { name: /Thử lại lần nạp/ }));
  await screen.findByText('1.100.000 điểm');
  expect(mocks.topUp.mock.calls[1][0].requestId).toBe(mocks.topUp.mock.calls[0][0].requestId);
  fireEvent.click(screen.getByRole('button', { name: /Thêm 100/ }));
  await waitFor(() => expect(mocks.topUp).toHaveBeenCalledTimes(3));
  expect(mocks.topUp.mock.calls[2][0].requestId).not.toBe(mocks.topUp.mock.calls[0][0].requestId);
});

it('không dùng chung mã nạp giữa hai tài khoản', async () => {
  mocks.topUp.mockRejectedValue(new Error('offline'));
  for (const uid of ['passenger', 'driver', 'passenger']) {
    mocks.uid = uid;
    const view = await openWallet();
    fireEvent.click(screen.getByRole('button', { name: /Thêm 100|Thử lại lần nạp/ }));
    await screen.findByRole('alert');
    view.unmount();
  }
  const ids = mocks.topUp.mock.calls.map(([input]) => input.requestId);
  expect(ids[0]).not.toBe(ids[1]);
  expect(ids[0]).toBe(ids[2]);
});

it('không gửi yêu cầu nạp khi trình duyệt không lưu được mã', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  await openWallet();
  fireEvent.click(screen.getByRole('button', { name: /Thêm 100/ }));
  expect(screen.getByRole('alert').textContent).toContain('lưu mã');
  expect(mocks.topUp).not.toHaveBeenCalled();
});
