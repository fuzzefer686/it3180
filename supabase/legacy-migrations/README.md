# Các migration cũ

Bốn tệp SQL ở đây chỉ dùng để tra cứu. Chúng tạo lại bảng `users` và `trips`, lưu tuyến dưới dạng JSON và dùng mã đặt chuyến kiểu văn bản. Cấu trúc này không tương thích với bộ bảng dùng mã UUID từ phiên bản `20261016000000_initial_schema`.

Supabase CLI đọc các tệp trong [supabase/migrations](../migrations/) khi cập nhật cơ sở dữ liệu. Không chép các tệp cũ sang đó, chạy thủ công hoặc đánh dấu chúng là đã áp dụng.

Nếu máy đã dùng cấu trúc cũ, hãy sao lưu dữ liệu cần giữ và tạo môi trường cục bộ riêng để thử phiên bản mới. Xem [thứ tự áp dụng migration](../../docs/trips.md) trước khi chuyển dữ liệu. Không reset máy chủ dùng chung.
