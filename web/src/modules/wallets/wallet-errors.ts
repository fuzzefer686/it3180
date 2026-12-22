import { errorMessage } from '../../lib/errors';

export interface WalletErrorContext {
  balancePoints?: number;
  farePoints?: number | null;
}

export function walletError(error: unknown, context?: WalletErrorContext): string {
  const formatInsufficient = (required?: number | null, current?: number) => {
    if (typeof required === 'number' && typeof current === 'number' && required > current) {
      const missing = required - current;
      return `Không đủ điểm thanh toán. Chuyến này cần ${required.toLocaleString('vi-VN')} điểm, ví có ${current.toLocaleString('vi-VN')} điểm (thiếu ${missing.toLocaleString('vi-VN')} điểm).`;
    }
    return 'Không đủ điểm thanh toán. Hãy thêm điểm thử rồi thanh toán lại.';
  };

  if (error && typeof error === 'object' && 'message' in error) {
    const msg = String(error.message);
    if (msg.includes('Insufficient balance') || msg.includes('Số dư không đủ')) {
      const match = msg.match(/\(Cần\s+(\d+),\s*hiện có\s+(\d+)\)/i);
      if (match) {
        return formatInsufficient(Number(match[1]), Number(match[2]));
      }
      return formatInsufficient(context?.farePoints, context?.balancePoints);
    }
    if (msg === 'Booking not ready for payment' || msg.includes('COMPLETED')) {
      return 'Bạn có thể thanh toán sau khi tài xế xác nhận đã trả khách.';
    }
    if (msg === 'Only passenger can pay' || msg.includes('hành khách')) {
      return 'Chỉ hành khách của chuyến này mới được thanh toán.';
    }
    if (msg === 'Invalid booking ID' || msg === 'Invalid bookingId') {
      return 'Mã đặt chuyến không đúng định dạng.';
    }
    if (msg === 'Booking not found') {
      return 'Không tìm thấy chuyến đã đặt. Hãy kiểm tra lại mã đặt chuyến.';
    }
  }

  return errorMessage(error);
}
