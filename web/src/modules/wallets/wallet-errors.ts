import { errorMessage } from '../../lib/errors';

export interface WalletErrorContext {
  balancePoints?: number;
  farePoints?: number | null;
}

export function walletError(error: unknown, context?: WalletErrorContext): string {
  const message = error && typeof error === 'object' && 'message' in error
    ? String(error.message) : '';

  if (message === 'Insufficient balance' || message === 'Insufficient balance') {
    const { farePoints, balancePoints } = context ?? {};
    if (typeof farePoints === 'number' && typeof balancePoints === 'number' && farePoints > balancePoints) {
      return `Không đủ điểm thanh toán. Cần ${farePoints.toLocaleString('vi-VN')} điểm, ví có ${balancePoints.toLocaleString('vi-VN')} điểm (thiếu ${(farePoints - balancePoints).toLocaleString('vi-VN')}).`;
    }
    return 'Không đủ điểm thanh toán. Vui lòng thêm điểm thử rồi thanh toán lại.';
  }

  const messages: Record<string, string> = {
    'Booking not ready for payment': 'Chuyến chưa hoàn thành nên chưa thể thanh toán.',
    'Only passenger can pay': 'Chỉ hành khách của chuyến này mới được thanh toán.',
    'Invalid booking ID': 'Mã đặt chuyến không đúng định dạng.',
    'Booking not found': 'Không tìm thấy thông tin đặt chuyến này.',
  };
  return messages[message] ?? errorMessage(error);
}
