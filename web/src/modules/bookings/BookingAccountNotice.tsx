import { Link } from 'react-router-dom';
import { useSession } from '../auth/SessionProvider';

export function BookingAccountNotice({ driverView = false }: { driverView?: boolean }) {
  const { profile, profileLoading, refreshProfile } = useSession();
  if (!profile) return null;
  const ready = driverView ? profile.eligibility.canDrive : profile.eligibility.canBook;
  if (ready) return null;
  const missingVehicle = !profile.vehicleModel?.trim() || !profile.vehiclePlate?.trim();
  const message = profile.studentVerificationStatus !== 'VERIFIED'
    ? 'Hồ sơ sinh viên của bạn chưa được xác minh.'
    : driverView && missingVehicle
      ? 'Để nhận khách, hãy hoàn thiện hồ sơ tài xế với loại xe và biển số tại trang Tài khoản.'
      : driverView
        ? 'Tài khoản của bạn chưa có quyền nhận khách.'
        : 'Tài khoản hiện chưa đủ điều kiện gửi yêu cầu đi cùng.';
  return <aside className="notice" aria-label="Điều kiện đặt và nhận chuyến">
    <p>{message}</p>
    <p>Bạn vẫn xem được các yêu cầu trước đây. Sau khi cập nhật hồ sơ, hãy tải lại trạng thái tài khoản.</p>
    <div className="booking-actions">
      <Link className="button secondary" to="/tai-khoan">Kiểm tra hồ sơ</Link>
      <button type="button" className="button secondary" disabled={profileLoading} onClick={refreshProfile}>
        {profileLoading ? 'Đang tải trạng thái…' : 'Tải lại trạng thái tài khoản'}
      </button>
    </div>
  </aside>;
}
