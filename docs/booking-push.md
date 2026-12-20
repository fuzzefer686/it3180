# Thông báo chuyến đi

Sau khi cập nhật frontend và áp dụng migration, người đang mở ứng dụng nhận thông báo qua Supabase Realtime. Để nhận cả khi đã đóng tab, mỗi người vào **Chuyến của tôi → Bật thông báo đẩy** và cho phép trình duyệt gửi thông báo. Dùng HTTPS hoặc localhost trên trình duyệt hỗ trợ Web Push.

## Dự án it3180

Khóa công khai nằm trong `web/.env.production`. Vite tự nạp khóa này khi build Pages. Khóa riêng chỉ có ở Edge Secrets. Sau khi duyệt và áp dụng migration thông báo, triển khai hàm booking-push rồi chạy một lần `supabase/ops/booking-push-webhook.sql` trên it3180. Script dùng pg_net để gửi HTTP sau commit và đọc bí mật `booking_push_secret` từ Supabase Vault. Không tạo thêm webhook trong Dashboard vì sẽ báo trùng. Không chạy script này trên dự án khác vì URL trỏ tới it3180.

## Cấu hình cho lead khi dùng dự án khác

1. Áp dụng migration `20261220000100_booking_notifications.sql` theo [quy trình Supabase](supabase-workflow.md). Kiểm tra publication `supabase_realtime` có bảng `public.booking_notifications`. Chỉ tài khoản nhận được đọc sự kiện của mình. Bảng thiết bị có chỉ mục theo chủ thiết bị. Edge Function dùng quyền service_role đọc thiết bị và hai cột id, status của users để lọc tài khoản ACTIVE. Không đổi API đặt chuyến hay ví.
2. Từ thư mục gốc chạy hai lệnh dưới đây. Lệnh đầu tạo cặp khóa VAPID để máy chủ ký yêu cầu gửi đẩy. Lệnh sau tạo mã bí mật để xác thực webhook. Giữ kín khóa riêng và mã bí mật, không đưa vào Git.

   ```sh
   npx web-push@3.6.7 generate-vapid-keys
   openssl rand -hex 32
   ```

3. Trong Supabase Edge Function Secrets, đặt VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (dạng `mailto:dia-chi-lien-he@example.org`) và BOOKING_PUSH_SECRET (kết quả lệnh thứ hai). Triển khai hàm `booking-push` bằng quy trình của nhóm. Hàm kiểm tra header bí mật thay cho JWT người dùng.
4. Trong Supabase Database Webhooks, tạo **một** webhook cho INSERT trên public.booking_notifications. Chọn HTTP POST tới `https://<project-ref>.supabase.co/functions/v1/booking-push`, dùng payload mặc định, Content-Type là application/json, header `x-booking-secret` bằng BOOKING_PUSH_SECRET. Đặt timeout 15000 ms. Webhook chạy sau khi giao dịch thành công. Nếu gửi lỗi, kiểm tra log webhook và hàm. Chưa có hàng đợi tự gửi lại.
5. Đặt VITE_VAPID_PUBLIC_KEY bằng VAPID_PUBLIC_KEY trong Cloudflare Pages rồi build lại frontend. Khi chạy local, dùng web/.env.local và khởi động lại Vite. Thiếu khóa công khai hoặc trình duyệt không hỗ trợ thì nút bật sẽ ẩn.

## Kiểm tra với hai trình duyệt

- Đăng nhập tài xế và khách bằng hai hồ sơ trình duyệt khác nhau. Bật thông báo trên cả hai.
- Tài xế đăng chuyến còn hơn 30 phút mới đi rồi đóng tab. Khách gửi yêu cầu. Bấm thông báo của tài xế phải mở **Tôi cầm lái → Đang chờ**.
- Đóng tab của khách. Tài xế nhận khách. Bấm thông báo của khách phải mở **Tôi đi cùng → Sắp đi**.
- Tắt thông báo đẩy rồi thử lại với chuyến khác khi đang mở ứng dụng để kiểm tra Realtime. Đăng xuất sẽ hủy đăng ký đẩy của trình duyệt hiện tại.
