import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownUp, ArrowRight, Bike, CalendarDays, CheckCircle2, ChevronDown, MapPin, Plus, Route, Search, ShieldCheck } from 'lucide-react';
import type { ListTripsInput } from '../../../../shared/trips';
import { TripResults } from './TripResults';
import { useSession } from '../auth/SessionProvider';
import { isValidVietnamDate, toVietnamInput } from './format';

function today() {
  return toVietnamInput(Date.now()).slice(0, 10);
}
const destinations = ['Ninh Bình', 'Nam Định', 'Thanh Hóa', 'Hải Phòng'];

export function TripsPage() {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('');
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [swapSpun, setSwapSpun] = useState(false);
  const [filters, setFilters] = useState<ListTripsInput>({});
  const { user, profile } = useSession();
  const originInput = useRef<HTMLInputElement>(null);
  const dateInput = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLDivElement>(null);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearched(false);
    setError('');
    if (origin.trim() && destination.trim() && origin.trim().toLocaleLowerCase('vi') === destination.trim().toLocaleLowerCase('vi')) {
      setError('Điểm đi và điểm đến cần khác nhau.');
      return;
    }
    if (dateInput.current?.validity.badInput || (date && (!isValidVietnamDate(date) || date < today()))) {
      setError('Vui lòng chọn ngày hôm nay hoặc một ngày sắp tới.');
      return;
    }
    const next: ListTripsInput = { origin: origin.trim(), destination: destination.trim() };
    if (date) next.date = date;
    setFilters(next);
    setSearched(true);
    requestAnimationFrame(() => result.current?.focus());
  }

  return <div className="trip-discovery">
    <section className="search-hero" aria-labelledby="search-title">
      <div className="hero-copy">
        <span className="eyebrow"><Bike size={16}/> Ghép xe máy cho sinh viên</span>
        <h1 id="search-title">Cùng đường.<br/><span>Cùng về.</span></h1>
        <p>Bạn về quê ngày nào? Chọn ngày đi và nơi muốn đến để tìm người cùng đường.</p>
        <div className="hero-trust-row">
          <span><CheckCircle2 size={15}/> Một khách mỗi chuyến</span>
          <span><Route size={15}/> Bản đồ VietMap</span>
        </div>
        <a className="hero-link" href="#trip-search">Bạn muốn về đâu? <ArrowRight size={18}/></a>
      </div>
      <div className="hero-photo">
        <div className="hero-photo-frame">
          <img
            src="/images/ride-home.jpg"
            srcSet="/images/ride-home-small.jpg 720w, /images/ride-home-medium.jpg 960w, /images/ride-home.jpg 1400w"
            sizes="(min-width: 1280px) 620px, (min-width: 768px) 50vw, calc(100vw - 40px)"
            width="1400"
            height="933"
            alt="Hai bạn sinh viên đội mũ bảo hiểm đi cùng xe máy trên đường quê"
            fetchPriority="high"
          />
          <span className="hero-photo-badge"><ShieldCheck size={15}/> Có thể xuống giữa tuyến</span>
        </div>
        <div className="hero-photo-foot">
          <span>Tính điểm theo đoạn bạn đi</span>
          <span className="status-pill amber">5.000 điểm / km</span>
        </div>
      </div>
    </section>

    <section className="search-section" aria-label="Tìm chuyến theo tuyến và ngày">
      <form id="trip-search" className="search-form" noValidate onSubmit={search}>
        <div className="search-field">
          <label htmlFor="origin">Đi từ</label>
          <div className="input-with-icon">
            <MapPin size={19}/>
            <input ref={originInput} id="origin" name="origin" autoComplete="off" placeholder="Trường học / quận / tỉnh" value={origin} maxLength={120}
              onChange={e => { setOrigin(e.target.value); setSearched(false); setError(''); }}/>
          </div>
        </div>
        <button className={`icon-button swap-button${swapSpun ? ' spun' : ''}`} type="button" aria-label="Đổi điểm đi và điểm đến"
          onClick={() => { setSwapSpun(s => !s); setOrigin(destination); setDestination(origin); setSearched(false); setError(''); }}>
          <ArrowDownUp size={17}/>
        </button>
        <div className="search-field">
          <label htmlFor="destination">Đến</label>
          <div className="input-with-icon">
            <MapPin size={19}/>
            <input id="destination" name="destination" autoComplete="off" placeholder="Bạn muốn về đâu?" value={destination} maxLength={120}
              onChange={e => { setDestination(e.target.value); setSearched(false); setError(''); }}/>
          </div>
        </div>
        <div className="search-field date-field">
          <label htmlFor="departure-date">Ngày đi</label>
          <div className="input-with-icon">
            <CalendarDays size={19}/>
            <input ref={dateInput} id="departure-date" name="departureDate" aria-label="Ngày đi" type="date" value={date} min={today()}
              onChange={e => { setDate(e.target.value); setSearched(false); setError(''); }}/>
          </div>
        </div>
        <button className="button primary search-button" type="submit"><Search size={18}/> Tìm chuyến</button>
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="quick-destinations">
        <span>Chọn nhanh điểm đến</span>
        <div>
          {destinations.map(place => (
            <button key={place} type="button" className={`destination-chip${destination === place ? ' selected' : ''}`}
              aria-pressed={destination === place}
              onClick={() => { setDestination(place); setSearched(false); setError(''); originInput.current?.focus(); }}>
              {place}<ArrowRight size={13}/>
            </button>
          ))}
        </div>
      </div>
    </section>

    <div className="trip-toolbar">
      <div className="trip-toolbar-title">
        <h2>{searched ? 'Kết quả tìm chuyến' : 'Chuyến xe sắp khởi hành'}</h2>
        <p className="trip-muted">Mở một chuyến để xem bản đồ và chọn điểm đón, điểm trả.</p>
      </div>
      <div className="trip-toolbar-actions">
        {searched && (
          <button className="text-button" type="button" onClick={() => {
            setOrigin(''); setDestination(''); setDate(''); setError(''); setFilters({}); setSearched(false);
          }}>Xem tất cả chuyến sắp tới</button>
        )}
        {user && <Link className="button secondary" to="/chuyen-di/cua-toi">Chuyến tôi đăng</Link>}
        {profile?.eligibility.canDrive && (
          <Link className="button accent" to="/chuyen-di/dang"><Plus size={17}/> Đăng chuyến</Link>
        )}
      </div>
    </div>

    <div ref={result} tabIndex={-1}>
      <TripResults key={user?.id + JSON.stringify(filters)} filters={filters} />
    </div>

    <section className="ride-guide" aria-labelledby="guide-title">
      <div className="guide-intro">
        <div className="guide-icon"><ShieldCheck size={26}/></div>
        <h2 id="guide-title">Cách đặt chuyến</h2>
        <p>Sau khi gửi yêu cầu, bạn có thể theo dõi phản hồi của tài xế ở mục Chuyến của tôi.</p>
      </div>
      <div className="guide-details">
        <details open><summary>Không cần đi hết cả tuyến <ChevronDown size={18}/></summary><p>Ví dụ, với tuyến Hà Nội – Phủ Lý – Ninh Bình, bạn có thể lên xe ở Phủ Lý và xuống ở Ninh Bình.</p></details>
        <details><summary>Gửi yêu cầu có giữ chỗ không? <ChevronDown size={18}/></summary><p>Chưa. Tài xế chọn một người trong danh sách chờ. Bạn có chỗ khi tài xế xác nhận.</p></details>
        <details><summary>Có thể gửi yêu cầu đến khi nào? <ChevronDown size={18}/></summary><p>Chuyến ngừng nhận yêu cầu mới trước giờ đi 30 phút. Bạn có thể rút yêu cầu đang chờ mà không mất điểm.</p></details>
      </div>
    </section>
  </div>;
}
