# Bắt đầu phát triển Về Cùng

1. [Cài và chạy ứng dụng](../README.md). Thử đăng nhập, tải lại trang rồi đăng xuất. Tài khoản mẫu chỉ có trên Supabase chạy trong Docker.
2. Xem [phân công](../ke-hoach/README.md) và [dữ liệu trao đổi giữa các module](contracts.md). Nếu cần sửa bảng hoặc hàm, làm theo [quy trình Supabase](supabase-workflow.md).
3. [Tạo nhánh từ dev](../ke-hoach/08-github-workflow.md), sửa và kiểm thử trên máy. Khi gửi yêu cầu ghép code vào dev, ghi cách thử và nhờ một người khác review.

## Kiểm tra trước khi gửi

Tại thư mục gốc, chạy

```bash
npm run typecheck
npm run build
npm test
```

Cả ba lệnh cần kết thúc không lỗi. Bước build cần [cấu hình Supabase trực tuyến](cloudflare-pages.md). Nếu đang dùng Docker và chỉ cần kiểm tra bản build, dùng các giá trị mẫu trong [cấu hình CI](../.github/workflows/ci.yml) cho riêng lệnh build.

Khi sửa backend, chạy thêm `npm run test:integration` với [Supabase trên máy](supabase-local.md). Không đưa khóa bí mật, tệp cấu hình cá nhân hay giấy tờ thật vào Git.
