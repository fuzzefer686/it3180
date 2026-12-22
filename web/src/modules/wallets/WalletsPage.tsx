import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ArrowUpDown,
  CheckCircle2,
  CircleAlert,
  CircleHelp,
  CreditCard,
  Loader2,
  Plus,
  RefreshCw,
  WalletCards,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import type { LedgerEntry, Wallet } from '../../../../shared/contracts';
import { callFunction } from '../../lib/callable';
import { useSession } from '../auth/SessionProvider';
import { listMyBookings, type Booking, type BookingCursor } from '../bookings/booking-api';
import { walletError } from './wallet-errors';

type FeedbackNotice = {
  scope: 'wallet' | 'payment';
  tone: 'success' | 'warning';
  text: string;
};

const entryLabels: Record<LedgerEntry['kind'], string> = {
  INITIAL_GRANT: 'Cấp điểm ban đầu',
  DEMO_TOP_UP: 'Thêm điểm thử',
  RIDE_PAYMENT: 'Thanh toán chuyến đi',
  DRIVER_INCOME: 'Thu nhập tài xế',
  APP_FEE: 'Phí dịch vụ demo',
};

export function WalletsPage() {
  const { user, loading: authLoading } = useSession();
  const [searchParams] = useSearchParams();

  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [unpaidBookings, setUnpaidBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [isToppingUp, setIsToppingUp] = useState(false);
  const topUpKey = `vecung:pending-top-up:${user?.id}`;
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
  const topUpInFlight = useRef(false);
  const [historyIncomplete, setHistoryIncomplete] = useState(false);
  const loadRevision = useRef(0);
  const [feedback, setFeedback] = useState<FeedbackNotice | null>(null);

  const [bookingIdInput, setBookingIdInput] = useState(searchParams.get('payBookingId') || '');
  const [isPaying, setIsPaying] = useState(false);

  const fetchWallet = async (preserveFeedback = false) => {
    if (!user) return;
    const revision = ++loadRevision.current;
    setLoading(true);
    setHistoryIncomplete(false);
    if (!preserveFeedback) setFeedback(null);

    try {
      const data = await callFunction('getMyWallet', {});
      if (revision !== loadRevision.current) return;
      setWallet(data.wallet);
      setLedgerEntries(data.ledgerEntries);
    } catch (err) {
      if (revision !== loadRevision.current) return;
      setFeedback({ scope: 'wallet', tone: 'warning', text: walletError(err) });
    }
    setLoading(false);

    const unpaid: Booking[] = [];
    let cursor: BookingCursor | null = null;
    try {
      do {
        const history = await listMyBookings({ group: 'HISTORY', ...(cursor ? { cursor } : {}) });
        if (revision !== loadRevision.current) return;
        unpaid.push(...history.items.filter(
          (item) => item.status === 'COMPLETED' && !item.paymentId && item.passengerId === user.id,
        ));
        cursor = history.nextCursor;
      } while (cursor);
    } catch {
      if (revision !== loadRevision.current) return;
      setHistoryIncomplete(true);
    }
    setUnpaidBookings(unpaid);
  };

  useEffect(() => {
    const paramId = searchParams.get('payBookingId');
    if (paramId) setBookingIdInput(paramId);
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      try {
        setPendingRequestId(localStorage.getItem(topUpKey));
      } catch {
        setPendingRequestId(null);
      }
      void fetchWallet();
    } else {
      setWallet(null);
      setLedgerEntries([]);
      setUnpaidBookings([]);
      setFeedback(null);
    }
    return () => { loadRevision.current++; };
  }, [user?.id, topUpKey]);

  const handleTopUp = async () => {
    if (!user || topUpInFlight.current) return;
    // Lưu trước khi gửi để lần thử lại sau khi đóng tab vẫn dùng đúng mã.
    let requestId: string;
    try {
      const stored = localStorage.getItem(topUpKey);
      requestId = pendingRequestId || stored || crypto.randomUUID();
      if (!stored) localStorage.setItem(topUpKey, requestId);
    } catch {
      setFeedback({ scope: 'wallet', tone: 'warning', text: 'Không thể lưu mã nạp điểm. Hãy cho phép trang lưu dữ liệu rồi thử lại.' });
      return;
    }
    topUpInFlight.current = true;
    setIsToppingUp(true);
    setFeedback(null);

    try {
      const res = await callFunction('topUpDemo', { requestId });
      setWallet((prev) =>
        prev ? { ...prev, balancePoints: res.balancePoints } : { uid: user.id, balancePoints: res.balancePoints },
      );
      setLedgerEntries((prev) => [res.entry, ...prev.filter((e) => e.id !== res.entry.id)]);
      try {
        if (localStorage.getItem(topUpKey) === requestId) localStorage.removeItem(topUpKey);
      } catch {
        setFeedback({ scope: 'wallet', tone: 'warning', text: 'Đã xác nhận nạp điểm nhưng chưa xóa được mã lưu trên máy. Hãy tải lại ví.' });
        return;
      }
      setPendingRequestId(null);
      setFeedback({
        scope: 'wallet',
        tone: 'success',
        text: 'Đã xác nhận lần nạp 100.000 điểm thử.',
      });
    } catch (err) {
      setPendingRequestId(requestId);
      setFeedback({ scope: 'wallet', tone: 'warning', text: walletError(err) });
    } finally {
      topUpInFlight.current = false;
      setIsToppingUp(false);
    }
  };

  const executePayBooking = async (bookingId: string) => {
    const id = bookingId.trim();
    if (!id || isPaying || !user) return;

    const matchedBooking = unpaidBookings.find((b) => b.id === id);
    if (
      wallet &&
      matchedBooking &&
      typeof matchedBooking.farePoints === 'number' &&
      wallet.balancePoints < matchedBooking.farePoints
    ) {
      setFeedback({
        scope: 'payment',
        tone: 'warning',
        text: walletError(
          { message: 'Insufficient balance' },
          { balancePoints: wallet.balancePoints, farePoints: matchedBooking.farePoints },
        ),
      });
      return;
    }

    setIsPaying(true);
    setFeedback(null);

    try {
      const res = await callFunction('payBooking', { bookingId: id });
      setBookingIdInput('');
      await fetchWallet(true);
      setFeedback({
        scope: 'payment',
        tone: 'success',
        text: `Đã trả ${res.payment.farePoints.toLocaleString('vi-VN')} điểm cho chuyến #${res.payment.bookingId}.`,
      });
    } catch (err) {
      setFeedback({
        scope: 'payment',
        tone: 'warning',
        text: walletError(err, {
          balancePoints: wallet?.balancePoints,
          farePoints: matchedBooking?.farePoints,
        }),
      });
    } finally {
      setIsPaying(false);
    }
  };

  const handlePayBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    await executePayBooking(bookingIdInput);
  };

  return (
    <div className="inner-page">
      <header className="page-heading">
        <div>
          <h1>Ví điểm</h1>
          <p>Xem số điểm demo và thanh toán các chuyến đã hoàn thành.</p>
        </div>
        <span className="status-pill amber">Không dùng tiền thật</span>
      </header>

      {feedback?.scope === 'wallet' && (
        <div
          className={`notice ${feedback.tone === 'warning' ? 'warning' : 'success'}`}
          style={{ marginBottom: 20 }}
          role={feedback.tone === 'warning' ? 'alert' : 'status'}
        >
          {feedback.tone === 'warning' ? <CircleAlert size={18} /> : <CheckCircle2 size={18} />}
          <span>{feedback.text}</span>
          <button type="button" className="text-button" onClick={() => setFeedback(null)}>
            Đóng
          </button>
        </div>
      )}

      <div className="wallet-layout">
        <section className="balance-panel" aria-labelledby="balance-title">
          <div>
            <div className="balance-top">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="balance-icon-box">
                  <WalletCards size={24} />
                </span>
                <span className="balance-badge">Điểm demo</span>
              </div>
              {user && (
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => void fetchWallet()}
                  disabled={loading}
                  title="Làm mới số dư"
                  aria-label="Làm mới số dư"
                >
                  <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                </button>
              )}
            </div>

            <h2 id="balance-title">Số điểm của bạn</h2>

            {authLoading || (loading && !wallet) ? (
              <p className="balance-value">Đang tải...</p>
            ) : !user ? (
              <>
                <p className="balance-value">Chưa đăng nhập</p>
                <p className="balance-caption">
                  Đăng nhập tài khoản để nhận 1.000.000 điểm khởi tạo và quản lý ví.
                </p>
                <Link className="button primary" to="/tai-khoan">
                  Đăng nhập ngay <ArrowRight size={17} />
                </Link>
              </>
            ) : (
              <>
                <p className="balance-value">
                  {wallet ? `${wallet.balancePoints.toLocaleString('vi-VN')} điểm` : '0 điểm'}
                </p>
                <p className="balance-caption">
                  <strong>{user.email || user.id}</strong>
                </p>
                <button
                  type="button"
                  className="button accent"
                  onClick={() => void handleTopUp()}
                  disabled={isToppingUp}
                >
                  {isToppingUp ? <Loader2 size={17} className="animate-spin" /> : <Plus size={17} />}
                  {pendingRequestId ? 'Thử lại lần nạp 100.000 điểm' : 'Thêm 100.000 điểm thử'}
                </button>
              </>
            )}
          </div>
          <p className="wallet-footnote">
            Điểm demo chỉ dùng trong Về Cùng và không thể đổi thành tiền.
          </p>
        </section>

        <section className="wallet-explainer">
          <div className="wallet-explainer-head">
            <CircleHelp size={22} />
            <h2>Cách tính điểm</h2>
          </div>
          <p>
            Ví dụ, nếu bạn đi 2 km, bạn trả 10.000 điểm. Tài xế nhận 9.000 điểm sau khi trừ phí.
          </p>
          <div className="wallet-rules">
            <div className="wallet-rule">
              <span>Đơn giá</span>
              <strong>5.000 điểm / km</strong>
            </div>
            <div className="wallet-rule">
              <span>Thanh toán</span>
              <strong>Sau khi tài xế xác nhận trả khách</strong>
            </div>
            <div className="wallet-rule">
              <span>Phí dịch vụ demo</span>
              <strong>10%, làm tròn xuống</strong>
            </div>
          </div>
          {!user && (
            <Link className="text-link" to="/tai-khoan">
              Đăng nhập để liên kết tài khoản
              <ArrowRight size={17} />
            </Link>
          )}
        </section>
      </div>

      {user && (
        <section className="payment-box">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <CreditCard size={22} color="var(--accent-text)" />
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Thanh toán chuyến đi bằng điểm</h2>
            </div>
            {unpaidBookings.length > 0 && (
              <span className="status-pill teal">
                {unpaidBookings.length} chuyến chờ thanh toán
              </span>
            )}
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--muted)', marginBottom: 18 }}>
            Chọn một chuyến bên dưới hoặc nhập mã đặt chuyến.
          </p>

          {historyIncomplete && (
            <div className="notice warning" role="alert">
              <span>Chưa tải đủ danh sách chuyến cần thanh toán.</span>
              <button type="button" className="text-button" onClick={() => void fetchWallet(true)}>
                Tải lại danh sách
              </button>
            </div>
          )}

          {unpaidBookings.length > 0 && (
            <div className="unpaid-booking-list" role="region" aria-label="Danh sách chuyến cần thanh toán">
              {unpaidBookings.map((b) => (
                <div key={b.id} className="unpaid-booking-item">
                  <div>
                    <strong style={{ fontSize: 14 }}>
                      {b.pickupLabel} → {b.dropoffLabel}
                    </strong>
                    <p style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
                      Tài xế: {b.driverName} · Cần thanh toán:{' '}
                      <strong>{(b.farePoints ?? 0).toLocaleString('vi-VN')} điểm</strong> · Mã: {b.id}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button accent compact"
                    disabled={isPaying}
                    onClick={() => void executePayBooking(b.id)}
                  >
                    {isPaying ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} />}
                    Thanh toán {(b.farePoints ?? 0).toLocaleString('vi-VN')} điểm
                  </button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => void handlePayBooking(e)}
            style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}
          >
            <div className="form-input" style={{ flex: '1 1 260px', minHeight: 48 }}>
              <input
                type="text"
                aria-label="Mã đặt chuyến"
                placeholder="Nhập mã đặt chuyến"
                value={bookingIdInput}
                onChange={(e) => setBookingIdInput(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              className="button primary"
              disabled={isPaying || !bookingIdInput.trim()}
              style={{ minHeight: 48 }}
            >
              {isPaying ? <Loader2 size={17} className="animate-spin" /> : <CreditCard size={17} />}
              Thanh toán ngay
            </button>
          </form>

          {feedback?.scope === 'payment' && (
            <div
              className={`notice ${feedback.tone === 'warning' ? 'warning' : 'success'}`}
              style={{ marginTop: 14 }}
              role={feedback.tone === 'warning' ? 'alert' : 'status'}
            >
              {feedback.tone === 'warning' ? <CircleAlert size={16} /> : <CheckCircle2 size={16} />}
              <span>{feedback.text}</span>
              <button type="button" className="text-button" onClick={() => setFeedback(null)}>
                Đóng
              </button>
            </div>
          )}
        </section>
      )}

      <section className="transactions" aria-labelledby="transactions-title">
        <div className="transactions-head">
          <h2 id="transactions-title">Lịch sử điểm</h2>
          {user && ledgerEntries.length > 0 && (
            <span className="status-pill neutral">{ledgerEntries.length} giao dịch</span>
          )}
        </div>

        {!user ? (
          <div className="transaction-empty">
            <span className="transaction-empty-icon">
              <ArrowUpDown size={22} />
            </span>
            <div>
              <h3>Vui lòng đăng nhập để xem lịch sử</h3>
              <p>Lịch sử biến động điểm ví của bạn sẽ xuất hiện tại đây.</p>
            </div>
          </div>
        ) : ledgerEntries.length === 0 ? (
          <div className="transaction-empty">
            <span className="transaction-empty-icon">
              <ArrowUpDown size={22} />
            </span>
            <div>
              <h3>Chưa có giao dịch nào</h3>
              <p>Các lần nhận và trả điểm sẽ hiện ở đây.</p>
            </div>
          </div>
        ) : (
          <div className="transaction-list" role="region" aria-label="Lịch sử giao dịch điểm">
            {ledgerEntries.map((entry) => {
              const isPositive = entry.deltaPoints > 0;
              return (
                <div key={entry.id} className="transaction-item">
                  <div className="transaction-details">
                    <div className={`transaction-icon-box ${isPositive ? 'positive' : 'negative'}`}>
                      {isPositive ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
                    </div>
                    <div className="transaction-text">
                      <h3>{entryLabels[entry.kind]}</h3>
                      <p>
                        {new Date(entry.createdAtMs).toLocaleString('vi-VN')} &bull; Mã tham chiếu: {entry.referenceId}
                      </p>
                    </div>
                  </div>

                  <div className="transaction-amount">
                    <div className={`delta ${isPositive ? 'positive' : 'negative'}`}>
                      {isPositive
                        ? `+${entry.deltaPoints.toLocaleString('vi-VN')}`
                        : entry.deltaPoints.toLocaleString('vi-VN')}{' '}
                      điểm
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
