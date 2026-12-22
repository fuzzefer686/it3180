import { z } from 'zod';
import { errorMessage } from '../../lib/errors';
import type { TripDetails } from '../../../../shared/trips';

// PostgreSQL chấp nhận cả UUID không có phiên bản RFC. Dùng guid để đọc được các mã cũ.
const uuid = z.guid();
const integer = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const bookingActions = ['confirmBooking', 'rejectBooking', 'cancelBooking', 'markPickup', 'markDropoff'] as const;
export type BookingAction = typeof bookingActions[number];
export const bookingSchema = z.object({
  id: uuid, tripId: uuid, passengerId: uuid, driverId: uuid, pickupStopId: uuid, dropoffStopId: uuid,
  pickupLabel: z.string(), dropoffLabel: z.string(), driverName: z.string(), passengerName: z.string(),
  status: z.enum(['WAITING', 'CONFIRMED', 'ONBOARD', 'COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED']),
  storedStatus: z.string(), tripStatus: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
  departureTimeMs: integer, createdAtMs: integer, confirmedAtMs: integer.nullable(),
  pickedUpAtMs: integer.nullable(), completedAtMs: integer.nullable(), distanceMeters: integer.nullable(),
  farePoints: integer.nullable(), feePoints: integer.nullable(), driverPoints: integer.nullable(),
  paymentMethod: z.literal('DEMO_WALLET'), cancellationReason: z.string().nullable(),
  contactPhone: z.string().nullable(), paymentId: uuid.nullable(), actions: z.array(z.enum(bookingActions)),
});
export type Booking = z.infer<typeof bookingSchema>;
export const bookingStatusLabels: Record<Booking['status'], string> = {
  WAITING: 'Đang chờ / dự phòng', CONFIRMED: 'Đã nhận', ONBOARD: 'Đã lên xe', COMPLETED: 'Đã trả khách',
  REJECTED: 'Đã từ chối', CANCELLED: 'Đã hủy', EXPIRED: 'Hết hạn',
};
const cursorSchema = z.object({ createdAt: z.string().min(1).max(64), id: uuid }).strict();
export type BookingCursor = z.infer<typeof cursorSchema>;
export type BookingGroup = 'ALL' | 'WAITING' | 'UPCOMING' | 'HISTORY';
const listSchema = z.object({ items: z.array(bookingSchema), nextCursor: cursorSchema.nullable() });
const listInput = z.object({ group: z.enum(['ALL', 'WAITING', 'UPCOMING', 'HISTORY']), cursor: cursorSchema.optional() }).strict();
export const requestRideSchema = z.object({
  tripId: uuid, pickupStopId: uuid, dropoffStopId: uuid, requestId: z.string().trim().min(1).max(128),
}).strict().refine(input => input.pickupStopId !== input.dropoffStopId, 'Điểm trả phải khác điểm đón.');
const idInput = z.object({ bookingId: uuid }).strict();

async function rpc<T>(name: string, input: unknown, output: z.ZodType<T>): Promise<T> {
  const { supabase } = await import('../../lib/supabase');
  const { data, error } = await supabase.rpc(name, { input });
  if (error) throw error;
  return output.parse(data);
}
export function requestRide(input: z.infer<typeof requestRideSchema>) {
  return rpc('request_ride', requestRideSchema.parse(input), bookingSchema);
}
export function getBooking(bookingId: string) {
  return rpc('get_booking', idInput.parse({ bookingId }), bookingSchema);
}
export function listMyBookings(input: z.infer<typeof listInput>) {
  return rpc('list_my_bookings', listInput.parse(input), listSchema);
}
export function listTripBookings(input: z.infer<typeof listInput> & { tripId: string }) {
  return rpc('list_trip_bookings', listInput.extend({ tripId: uuid }).parse(input), listSchema);
}
export type BookingTripState = Pick<TripDetails, 'status' | 'confirmedBookingId' | 'hasServedPassenger'>;
export async function getBookingTripState(tripId: string): Promise<BookingTripState> {
  const { callFunction } = await import('../../lib/callable');
  const { trip } = await callFunction('getTrip', { tripId: uuid.parse(tripId) });
  return { status: trip.status, confirmedBookingId: trip.confirmedBookingId, hasServedPassenger: trip.hasServedPassenger };
}
export function hasOtherPassenger(booking: Booking, trip?: BookingTripState): boolean {
  return booking.status === 'WAITING' && trip?.status === 'OPEN'
    && Boolean(trip.confirmedBookingId && trip.confirmedBookingId !== booking.id);
}
export function bookingNotice(booking: Booking, driverView: boolean, trip?: BookingTripState): string {
  if (hasOtherPassenger(booking, trip)) return driverView
    ? 'Bạn đã nhận khách khác. Yêu cầu này đang dự phòng.'
    : 'Tài xế đã nhận khách khác. Yêu cầu của bạn đang dự phòng.';
  if (booking.status === 'CONFIRMED') return driverView
    ? 'Đã nhận khách này.' : 'Tài xế đã nhận bạn. Hãy tới điểm đón đã chọn.';
  if (booking.status === 'EXPIRED') return 'Yêu cầu đã hết hạn. Chuyến không còn nhận yêu cầu chờ.';
  if (booking.status === 'WAITING' && trip?.status === 'OPEN' && !trip.confirmedBookingId)
    return driverView ? 'Có yêu cầu chờ.' : 'Yêu cầu đang chờ tài xế nhận.';
  return '';
}
export function changeBooking(action: BookingAction, bookingId: string, reason = '') {
  const names: Record<BookingAction, string> = {
    confirmBooking: 'confirm_booking', rejectBooking: 'reject_booking', cancelBooking: 'cancel_booking',
    markPickup: 'mark_pickup', markDropoff: 'mark_dropoff',
  };
  const input = action === 'cancelBooking'
    ? idInput.extend({ reason: z.string().trim().max(500) }).parse({ bookingId, reason })
    : idInput.parse({ bookingId });
  return rpc(names[action], input, bookingSchema);
}
export const placeSchema = z.object({ label: z.string(), latitude: z.number().min(8).max(24), longitude: z.number().min(102).max(110) });
export type BookingPlace = z.infer<typeof placeSchema>;
const suggestionsSchema = z.object({ items: z.array(z.object({ refId: z.string(), label: z.string() })) });
export type BookingSuggestion = z.infer<typeof suggestionsSchema>['items'][number];

export function bookingError(error: unknown): string {
  if (error instanceof z.ZodError) return 'Dữ liệu chưa đúng định dạng. Hãy kiểm tra hoặc tải lại.';
  if (error instanceof Error && error.message.startsWith('BOOKING:')) return error.message.slice(8);
  if (!error || typeof error !== 'object' || !('code' in error)) return errorMessage(error);
  if (error.code === 'PGRST202') return 'Chức năng đặt chuyến chưa được triển khai.';
  if (error.code === 'PT404') return 'Không tìm thấy yêu cầu hoặc chuyến đi này. Hãy tải lại danh sách.';
  if (error.code === 'PT403' && 'message' in error) {
    if (error.message === 'Not eligible') return 'Hồ sơ sinh viên chưa được xác minh. Hãy kiểm tra mục Tài khoản.';
    if (error.message === 'Driver required') return 'Hãy kiểm tra quyền tài xế và thông tin xe trong mục Tài khoản.';
    if (error.message === 'Account locked') return 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.';
  }
  return errorMessage(error);
}

const addressErrors: Record<string, string> = {
  MAP_NOT_CONFIGURED: 'Tìm địa chỉ chưa được cấu hình. Bạn vẫn có thể chọn điểm dừng bên dưới.',
  MAP_INVALID_KEY: 'Chưa thể tìm địa chỉ trên VietMap. Hãy chọn điểm dừng trên tuyến.',
  MAP_QUOTA: 'VietMap đang giới hạn lượt tìm địa chỉ. Hãy thử lại sau ít phút hoặc chọn điểm dừng.',
  AUTH_REQUIRED: 'Vui lòng đăng nhập lại.',
  ACCESS_DENIED: 'Tài khoản chưa đủ điều kiện tìm địa chỉ đặt chuyến.',
  NOT_IMPLEMENTED: 'Chức năng tìm địa chỉ chưa được triển khai.',
  PROFILE_REQUIRED: 'Cần tải hồ sơ trước khi tìm địa chỉ.',
  INVALID_INPUT: 'Địa chỉ tìm kiếm chưa hợp lệ.',
};

async function mapRequest<T>(body: Record<string, unknown>, output: z.ZodType<T>): Promise<T> {
  const { supabase } = await import('../../lib/supabase');
  const { data, error } = await supabase.functions.invoke('bookings', { body });
  if (error) {
    let code = '';
    if ('context' in error && error.context instanceof Response) {
      try {
        const parsed = z.object({ error: z.object({ code: z.string() }) }).parse(await error.context.json());
        code = parsed.error.code;
      } catch {
        // Phản hồi không phải JSON sẽ dùng thông báo chung bên dưới.
      }
    }
    throw new Error('BOOKING:' + (addressErrors[code] ?? 'Chưa tìm được địa chỉ. Hãy thử lại hoặc chọn điểm dừng trên tuyến.'));
  }
  return output.parse(data);
}
export function searchBookingPlaces(text: string) {
  return mapRequest({ action: 'search', text: z.string().trim().min(2).max(200).parse(text) }, suggestionsSchema);
}
export function getBookingPlace(refId: string) {
  return mapRequest({ action: 'place', refId: z.string().min(1).max(2000).parse(refId) }, z.object({ place: placeSchema }));
}
