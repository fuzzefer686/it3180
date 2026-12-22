# Về Cùng

Về Cùng giúp bạn tìm người đi chung xe máy khi đến trường hoặc về quê. Tài xế đăng tuyến đường, các điểm dừng và giờ khởi hành. Hành khách tìm chuyến theo ngày, chọn điểm đón và điểm xuống trên tuyến rồi gửi yêu cầu đi cùng.

Mỗi chuyến nhận một hành khách. Tài xế chọn người đi cùng trong danh sách chờ. Sau khi xuống xe, hành khách thanh toán theo quãng đường đã đi bằng điểm demo. Điểm không quy đổi thành tiền.

## Cài đặt

Cài Node.js 22 (từ bản 22.12) và Git. Mở terminal ở thư mục muốn lưu mã nguồn rồi chạy

```bash
git clone https://github.com/fuzzefer686/it3180.git
cd it3180
npm ci
```

Chạy các lệnh tiếp theo tại thư mục `it3180`. Chọn một trong hai cách dưới đây.

### Chạy cả ứng dụng trên máy

Cài và mở Docker Desktop. Nếu đã dùng máy chủ Supabase trực tuyến, hãy [sao lưu cấu hình](docs/supabase-local.md#2-nếu-env-đang-trỏ-server-lưu-lại-trước). Khi Docker sẵn sàng, chạy

```bash
npm run dev
```

Lệnh này khởi động Supabase, áp dụng các thay đổi cơ sở dữ liệu, tạo `web/.env.local` và mở máy chủ web.

Mở [trang đăng nhập](http://127.0.0.1:5173/tai-khoan). Tài khoản mẫu trên máy là `user@vecung.test`, mật khẩu `12345678`.

### Dùng máy chủ Supabase có sẵn

Cách này không cần Docker. Máy chủ cần bật đăng nhập bằng email và có sẵn các bảng, hàm trong `supabase/migrations/`. Tạo tệp `web/.env.local` với địa chỉ dự án và khóa công khai lấy từ mục **Connect** của Supabase.

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

Thay hai giá trị mẫu bằng thông tin của dự án. Chỉ dùng khóa công khai trong `web/`. Sau đó chạy

```bash
npm run dev:web
```

Mở [trang đăng nhập](http://127.0.0.1:5173/tai-khoan) và dùng tài khoản trên máy chủ đã chọn. Nếu bật xác minh email, thêm địa chỉ trang đăng nhập vào **Redirect URLs** trong Supabase.

### Bản đồ và thông báo

- Để hiển thị bản đồ, thêm khóa Tilemap vào `VITE_VIETMAP_MAP_KEY` trong `web/.env.local`. Tìm địa điểm và tính tuyến cần [cấu hình VietMap](docs/trips.md) cho hàm `trips` trên Supabase. Chỉ đặt `VIETMAP_REST_KEY` ở máy chủ.
- Để nhận thông báo khi đóng tab, làm theo [hướng dẫn cài đặt Web Push](docs/booking-push.md).

Sau khi sửa `web/.env.local`, nhấn Ctrl+C và chạy lại `npm run dev:web`.
