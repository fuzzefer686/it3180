# Ví điểm demo và thanh toán

Mỗi tài khoản nhận 1.000.000 điểm khi tạo ví. Nút **Thêm 100.000 điểm thử** cấp điểm cho chính tài khoản đang đăng nhập. Điểm không có giá trị tiền tệ.

## Thử ví trên máy

1. [Cài đặt ứng dụng](README.md), mở Docker Desktop và chạy `npm run dev` tại thư mục gốc.
2. Đăng nhập và mở [Ví điểm](http://127.0.0.1:5173/vi-diem). Nếu ví vừa tạo, lịch sử có một lần cấp điểm ban đầu.
3. Bấm **Thêm 100.000 điểm thử** rồi tải lại trang. Số dư tăng 100.000 điểm và lịch sử có thêm một dòng.
4. Sau khi tài xế xác nhận đã trả khách, đăng nhập bằng tài khoản hành khách và chọn chuyến cần thanh toán. Ví dụ, với chuyến 10.000 điểm, khách trả 10.000 điểm, tài xế nhận 9.000 điểm và phí là 1.000 điểm.

## Xử lý giao dịch

Các [hàm của ví](supabase/migrations/20261028000100_wallet_rpc.sql) lấy danh tính từ phiên đăng nhập. `top_up_demo` dùng `requestId` để nhận ra lần nạp đã xử lý. `pay_booking` dùng mã đặt chuyến để tránh trừ điểm lần thứ hai.

Nếu mất kết nối khi nạp, mở lại ví trong cùng trình duyệt và chọn **Thử lại lần nạp**. Trình duyệt lưu mã yêu cầu riêng cho từng tài khoản đến khi nhận được phản hồi thành công. Nếu đã xóa dữ liệu trang hoặc đổi thiết bị, hãy kiểm tra lịch sử trước khi nạp thêm.

Chỉ hành khách của chuyến đã hoàn thành được thanh toán. Việc trừ điểm, cộng điểm, thu phí và ghi lịch sử diễn ra trong cùng một giao dịch. Nếu thiếu điểm, số dư của các bên giữ nguyên. [Migration ngày 22/12](supabase/migrations/20261222000100_wallet_lock_order.sql) khóa hai ví theo thứ tự mã người dùng để tránh hai giao dịch chờ nhau.

Tại thư mục gốc, chạy `npm test -- wallets` để kiểm tra giao diện và các hàm ví trên PostgreSQL nhúng. Khi thay đổi cơ sở dữ liệu, làm theo [quy trình Supabase](docs/supabase-workflow.md).
