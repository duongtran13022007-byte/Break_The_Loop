# Break The Loop — 21 Ngày Phá Vỡ Vòng Lặp Trì Hoãn

Ứng dụng web hỗ trợ học sinh & sinh viên quản lý kế hoạch học tập, xác thực hoàn thành bằng hình ảnh, điểm danh 21 ngày lần lượt theo lịch thực tế, tùy chỉnh ảnh đại diện (avatar) và thi đua xếp hạng.

## Tính năng chính
- **Ảnh đại diện cá nhân (Avatar) & Ảnh mặc định:** Tự động hiển thị ảnh đại diện mặc định cho tài khoản mới; cho phép tải ảnh mới (tự động cắt vuông tỷ lệ `1:1`) hoặc khôi phục về ảnh mặc định bất cứ lúc nào.
- **Điểm danh 21 ngày tuần tự theo ngày:** Chỉ mở khóa lần lượt từng ngày (`Ngày 1 → Ngày 2 → ... → Ngày 21`), mỗi ngày thực tế chỉ được điểm danh tối đa 1 lần và tự động mở khóa ngày kế tiếp lúc `00:00` ngày hôm sau.
- **Quản lý môn học & bằng chứng:** Thêm nhiệm vụ học tập, nộp ảnh bài làm để xác thực hoàn thành và tích lũy XP.
- **Đua Top & Ghép cặp học tập:** Bảng xếp hạng minh bạch theo tỷ lệ hoàn thành & tổng XP, gợi ý bạn học cùng môn kèm ảnh đại diện.
- **Báo cáo tuần & Đánh giá:** Thống kê hiệu suất theo môn học và biểu mẫu góp ý.

## Cấu trúc tệp
- `index.html`: Giao diện tổng thể, khung avatar trên thanh hồ sơ và hộp thoại cập nhật ảnh đại diện.
- `style.css`: Hệ thống thiết kế cho avatar, lưới điểm danh 21 ngày và bố cục tương thích máy tính / điện thoại.
- `app.js`: Logic tài khoản, xử lý cắt vuông 1:1 & lưu trữ ảnh đại diện, khóa điểm danh tuần tự theo ngày, tải ảnh bằng chứng và xếp hạng.
- `config.js`: Cấu hình kết nối dữ liệu Supabase và đường dẫn biểu mẫu khảo sát.
- `supabase-setup.sql`: Mã SQL khởi tạo và cập nhật bảng `profiles` (cột `avatar_url`, `last_checkin_date`), `tasks`, `feedbacks` cùng Storage bucket `task-proofs`.
