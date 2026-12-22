import { PushButton } from './BookingNotifications';
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bike, CheckCircle2, Clock3, ShieldAlert, Ticket } from 'lucide-react';
import { useSession } from '../auth/SessionProvider';
import { BookingList } from './BookingList';
import { DriverBookingList } from './DriverBookingList';
import type { BookingGroup } from './booking-api';

const filters = ['Đang chờ', 'Sắp đi', 'Lịch sử'] as const;
const bookingGroups: Record<typeof filters[number], BookingGroup> = { 'Đang chờ': 'WAITING', 'Sắp đi': 'UPCOMING', 'Lịch sử': 'HISTORY' };

export function BookingsPage() {
  const { user, loading } = useSession();
  const notice = new URLSearchParams(useLocation().search).get('notice');
  const [driverView, setDriverView] = useState(notice === 'driver');
  const [filter, setFilter] = useState<typeof filters[number]>(notice === 'passenger' ? 'Sắp đi' : 'Đang chờ');
  const historyView = !driverView && filter === 'Lịch sử';

  return <div className="inner-page">
    <header className="page-heading">
      <div>
        <h1>Chuyến của tôi</h1>
        <p>{driverView ? 'Xem yêu cầu và chọn người đi cùng.' : 'Theo dõi yêu cầu đã gửi và xem lại các chuyến đã đi.'}</p>
      </div>
      <span className="status-pill teal">{driverView ? 'Yêu cầu gửi tới chuyến của tôi' : 'Yêu cầu đi cùng'}</span>
    </header>

    <div className="journey-toolbar">
      <div className="segmented-control" role="group" aria-label="Vai trò đi xe">
        <button type="button" aria-pressed={!driverView} className={!driverView ? 'selected' : ''} onClick={() => setDriverView(false)}><Ticket size={17}/> Tôi đi cùng</button>
        <button type="button" aria-pressed={driverView} className={driverView ? 'selected' : ''} onClick={() => setDriverView(true)}><Bike size={17}/> Tôi cầm lái</button>
      </div>
      {user && <PushButton key={user.id} uid={user.id}/>}
    </div>

    <div className={historyView ? 'journey-layout journey-layout-history' : 'journey-layout'}>
      <section className="journey-panel" aria-label={driverView ? 'Yêu cầu gửi tới chuyến của tôi' : 'Yêu cầu đi cùng'}>
        <div className="filter-bar" role="group" aria-label="Lọc trạng thái chuyến">
          {filters.map(value => (
            <button key={value} type="button" aria-pressed={filter === value}
              className={filter === value ? 'selected' : ''} onClick={() => setFilter(value)}>
              {value}
            </button>
          ))}
        </div>

        {loading || !user ? (
          <div className="content-skeleton" role="status" aria-label="Đang tải phiên đăng nhập"><div/><div/><div/></div>
        ) : driverView ? (
          <DriverBookingList key={user.id + ':' + filter} group={bookingGroups[filter]} />
        ) : (
          <BookingList key={user.id + ':' + filter} group={bookingGroups[filter]} embedded />
        )}
      </section>

      <aside className="journey-aside" aria-label="Hướng dẫn đi cùng">
        <div className="journey-help">
          <span className="help-icon"><Clock3 size={20}/></span>
          <h2>{historyView && <Clock3 size={17} aria-hidden="true"/>} {driverView ? 'Nhận khách' : 'Chờ tài xế xác nhận'}</h2>
          <p>{driverView
            ? 'Mỗi chuyến chỉ nhận một khách. Các yêu cầu còn lại ở danh sách dự phòng.'
            : 'Gửi yêu cầu trước giờ đi hơn 30 phút. Khi tài xế nhận bạn, chuyến sẽ xuất hiện ở mục Sắp đi.'}</p>
          <div className="help-divider"/>
          <h3>{driverView ? 'Nếu khách hủy chuyến' : 'Nếu bạn đổi kế hoạch'}</h3>
          <p>{driverView
            ? 'Bạn có thể chọn người khác trong danh sách chờ nếu chưa đến giờ đi và chuyến chưa bắt đầu.'
            : 'Bạn có thể rút yêu cầu đang chờ miễn phí. Nếu tài xế đã nhận, hãy hủy trước khi lên xe và ghi lý do.'}</p>
        </div>
        <div className="journey-help">
          <span className="help-icon"><ShieldAlert size={20}/></span>
          <h3>{historyView && <ShieldAlert size={17} aria-hidden="true"/>} Lưu ý an toàn khi đi cùng</h3>
          <ul className="etiquette-list">
            <li><CheckCircle2 size={15}/><span>{driverView ? 'Xác nhận tên khách và điểm hẹn trước khi đón.' : 'Xác nhận tên tài xế và điểm hẹn trước khi lên xe.'}</span></li>
            <li><CheckCircle2 size={15}/><span>Luôn đội mũ bảo hiểm đạt chuẩn suốt chặng đường.</span></li>
          </ul>
        </div>
      </aside>
    </div>
  </div>;
}
