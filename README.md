# Break The Loop — 21 Ngày Phá Vỡ Vòng Lặp Trì Hoãn

Ứng dụng web hỗ trợ học sinh & sinh viên quản lý kế hoạch học tập, xác thực hoàn thành bằng hình ảnh, điểm danh 21 ngày lần lượt theo lịch thực tế, theo dõi chuỗi học tập 7 ngày trong tuần và thi đua xếp hạng.

## Tính năng chính
- **Theo dõi chuỗi học tập tuần này (T2 – CN):** Hiển thị trực tiếp các ngày đã duy trì chuỗi trong tuần dựa trên số ngày `streak` và trạng thái điểm danh thực tế của tài khoản.
- **Điểm danh 21 ngày tuần tự theo ngày:** Chỉ mở khóa lần lượt từng ngày (`Ngày 1 → Ngày 2 → ... → Ngày 21`), mỗi ngày thực tế chỉ được điểm danh tối đa 1 lần và tự động mở khóa ngày kế tiếp lúc `00:00` ngày hôm sau.
- **Quản lý môn học & bằng chứng:** Thêm nhiệm vụ học tập, nộp ảnh bài làm để xác thực hoàn thành và tích lũy XP.
- **Đua Top & Ghép cặp học tập:** Bảng xếp hạng minh bạch theo tỷ lệ hoàn thành & tổng XP, gợi ý bạn học cùng môn.
- **Báo cáo tuần & Đánh giá:** Thống kê hiệu suất theo môn học và biểu mẫu góp ý.

## Cấu trúc tệp
- `index.html`: Giao diện tổng thể, thanh chuỗi học tập 7 ngày trong tuần và các màn hình chức năng.
- `style.css`: Hệ thống thiết kế cho thanh chuỗi 7 ngày, lưới điểm danh 21 ngày và bố cục tương thích máy tính / điện thoại.
- `app.js`: Logic tài khoản, tính toán chuỗi 7 ngày theo dữ liệu thực tế, khóa điểm danh tuần tự theo ngày, tải ảnh bằng chứng và xếp hạng.
- `config.js`: Cấu hình kết nối dữ liệu Supabase và đường dẫn biểu mẫu khảo sát.
- `supabase-setup.sql`: Mã SQL khởi tạo bảng `profiles` (cột `last_checkin_date`), `tasks`, `feedbacks` cùng Storage bucket `task-proofs`.
