# Dữ liệu trao đổi giữa ứng dụng và Supabase

Ứng dụng kiểm tra dữ liệu gửi đi và nhận về bằng Zod. Tên trường của API có thể khác tên cột trong PostgreSQL. Ví dụ, `getMyProfile` nhận `{}` và trả về `uid` lấy từ phiên đăng nhập. Trong cơ sở dữ liệu, mã này là `users.id`.

## Tra cứu API

| Chức năng | Nơi khai báo và xử lý |
|---|---|
| Đăng nhập, hồ sơ, quản trị | [Kiểu dữ liệu](../shared/contracts.ts), [hướng dẫn phân quyền](auth-module.md) |
| Tìm, đăng và sửa chuyến | [Dữ liệu chuyến](../shared/trips.ts), [tuyến đường và quyền tài xế](trips.md) |
| Đặt chuyến, hàng chờ, đón trả khách | [Dữ liệu và hàm gọi đặt chuyến](../web/src/modules/bookings/booking-api.ts), [hàm trong PostgreSQL](../supabase/migrations/20261026000200_booking_rpc.sql) |
| Ví, lịch sử và thanh toán | [Kiểu dữ liệu](../shared/contracts.ts), [quy tắc tính điểm](../HUONG_DAN_NGUOI_5.md) |
| Thông báo đặt chuyến | [Nội dung thông báo](../shared/booking-notifications.ts), [cấu hình Web Push](booking-push.md) |

[callFunction](../web/src/lib/callable.ts) dùng [shared/api.ts](../shared/api.ts) để chọn hàm trong cơ sở dữ liệu (RPC) hoặc gọi hàm `trips` trên Supabase. Các RPC nhận tham số `{ input: … }`. Đặt chuyến có bộ kiểm tra riêng trong `booking-api.ts`.

`healthCheck` và `adminFoundationInfo` mới có khai báo. Khi máy chủ thiếu hàm, giao diện báo chức năng chưa được triển khai.

## Quy ước

- Mã người dùng, chuyến, điểm dừng và yêu cầu đi cùng là UUID. Supabase Auth dùng `user.id`, hồ sơ dùng `uid`.
- Các trường thời gian có đuôi `Ms` tính bằng mili giây. Chuyến đã lưu có thể thiếu giờ đến hoặc thời lượng. Giữ giá trị `null` khi chưa có dữ liệu.
- Khoảng cách tính bằng mét. Quãng đường của khách bằng khoảng cách từ đầu tuyến tới điểm trả trừ đi khoảng cách từ đầu tuyến tới điểm đón. `route.encodedPolyline` lưu đường đi của cả tuyến.
- Giá và phí là số điểm nguyên. Máy chủ chốt giá khi tài xế nhận khách. Ví lấy giá từ yêu cầu đã hoàn thành.

## Quyền và giao dịch

Supabase Auth quản lý mật khẩu và phiên đăng nhập. Máy chủ xác minh danh tính trước khi tạo hồ sơ. Hàm nghiệp vụ kiểm tra trạng thái `ACTIVE`, quyền và điều kiện tham gia từ dữ liệu trên máy chủ. Không lấy quyền từ `user_metadata` hoặc nhận số dư và giá do trình duyệt gửi.

Khi nhận khách hoặc chuyển điểm, các thay đổi liên quan phải cùng thành công hoặc cùng hủy trong một giao dịch. Gửi lại cùng yêu cầu không được tạo thêm lần đặt chuyến hoặc thanh toán. Gọi VietMap ngoài giao dịch.

Khi sửa dữ liệu dùng chung, kiểm tra các module liên quan, quyền truy cập và kiểm thử với tài khoản thường. Nếu thay đổi cả bảng hoặc hàm, thêm [migration](supabase-workflow.md) cho cơ sở dữ liệu.
