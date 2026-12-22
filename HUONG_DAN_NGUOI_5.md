# Ví điểm demo và thanh toán

Ví dùng điểm mô phỏng, không sử dụng tiền thật. Mỗi tài khoản được cấp
1.000.000 điểm lần đầu. Nút thêm điểm cấp 100.000 điểm cho mỗi yêu cầu mới.
Khi gửi lại cùng requestId, hệ thống trả kết quả của lần nạp trước.

Khách thanh toán sau khi Booking hoàn thành. RPC kiểm tra người trả và số dư,
trừ điểm khách, cộng điểm tài xế sau phí 10% và ghi lịch sử trong một giao dịch.
Mỗi Booking chỉ được thanh toán một lần.

## Chạy thử

Tại thư mục gốc, cài thư viện bằng `npm ci`, rồi chạy `npm run dev:web`.
Xem README.md để cấu hình Supabase. Đăng nhập và mở trang Ví điểm.

## Kiểm tra và bàn giao

Chạy `npm test` để kiểm tra RPC trên PostgreSQL trong bộ test. Với Supabase
local và Docker, chạy thêm `npm run test:integration` theo docs/supabase-local.md.
Migration nằm trong supabase/migrations. Lead cập nhật server sau khi review
theo docs/supabase-workflow.md. Không chạy lại SQL cũ trực tiếp trên Dashboard.
