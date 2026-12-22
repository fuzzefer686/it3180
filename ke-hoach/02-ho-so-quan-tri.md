# Người 2 — Đăng nhập, hồ sơ và quản trị

[Quyền truy cập và các hàm xử lý hồ sơ](../docs/auth-module.md) · [Quy trình Supabase](../docs/supabase-workflow.md)

**Mục tiêu:** user đăng ký/login/logout, gửi hồ sơ; admin duyệt để driver đăng chuyến.

## Từ cần hiểu cho phần này

- `uid`: ID của user; Supabase gọi là `user.id`.
- `bootstrap`: tạo hồ sơ ban đầu. Bản demo cấp USER và DRIVER, trạng thái ACTIVE. Quyền đăng chuyến còn phụ thuộc vào thông tin xe.
- `eligibility`: điều kiện được tham gia, ví dụ đã duyệt sinh viên và tài khoản chưa bị khóa.
- PENDING/VERIFIED/REJECTED: chờ duyệt/đã duyệt/bị từ chối. ACTIVE/LOCKED: hoạt động/bị khóa.

Xem thêm [thuật ngữ chung](07-tech-stack.md) nếu gặp RLS, RPC hoặc migration.

## Việc cần làm

1. Form đăng ký email/mật khẩu, login/logout bằng Supabase Auth; hiển thị user hiện tại và bảo vệ trang.
2. Máy chủ tạo hồ sơ và cấp quyền, không nhận quyền từ trình duyệt. Ví được tạo riêng và chỉ cấp điểm ban đầu một lần.
3. Hồ sơ họ tên, điện thoại, trường, mã sinh viên; đăng ký driver với xe máy/biển số.
4. Trang admin duyệt/từ chối hồ sơ sinh viên/driver, có lý do; khóa/mở tài khoản qua trạng thái trong users.

**Cách làm:** Dùng React cho giao diện, Supabase Auth SDK cho login/password, Supabase database/API cho hồ sơ và quyền. Team chốt bảng và luật truy cập trước, lưu SQL vào migration, test với Supabase local. Không tự quản lý password/token; SDK làm phần đó.

**Dữ liệu cần thiết kế:** user profile, xác minh sinh viên, hồ sơ driver và xe. Supabase SDK user.id là ID Auth, DTO dùng uid. Contract không phải SQL schema.

**Bàn giao cho 3/4/5:** uid, roles, status, sinh viên đã VERIFIED chưa, eligibility driver và xe. Các function kiểm tra quyền/trạng thái hiện tại từ dữ liệu server; không chỉ ẩn nút FE.

## Quy tắc và kiểm tra

- Hồ sơ: PENDING, VERIFIED, REJECTED. DRIVER dùng được chức năng USER; VERIFIED là trạng thái duyệt, khác role.
- Chỉ quản trị viên được thay đổi kết quả duyệt và khóa tài khoản. Không có endpoint tự cấp ADMIN; admin đầu tiên do lead cấp bằng cách tin cậy sau khi team thiết kế, seed hiện tại không cấp admin.
- User chỉ sửa hồ sơ mình; minh chứng mẫu chỉ chủ hồ sơ/admin xem. Không upload hoặc đưa giấy tờ thật vào repo.
- Số điện thoại chỉ hiện cho hai bên sau confirmed; phối hợp người 4. API public không trả trường riêng tư.
- Logout dùng Supabase SDK `signOut`; không coi thao tác này là thu hồi mọi token đã cấp. Khi khóa tài khoản, mọi function nghiệp vụ phải từ chối theo users.status.

**Demo xong:** đăng ký → login → gửi hồ sơ → admin duyệt → driver đăng chuyến → logout. Test sai mật khẩu, chưa login, tự cấp role, sai chủ hồ sơ, USER gọi admin và user bị khóa.

Thứ tự: đăng ký/hồ sơ ban đầu → duyệt/phân quyền/khóa → nối Trip và test. Reviewer: người 1. Nhóm tự chốt ngày theo tiến độ.
