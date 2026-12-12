# Break The Loop — 21 Ngày Phá Vỡ Vòng Lặp Trì Hoãn

Ứng dụng web hỗ trợ học sinh & sinh viên quản lý kế hoạch học tập, xác thực hoàn thành bằng hình ảnh, điểm danh 21 ngày lần lượt theo lịch thực tế và thi đua xếp hạng.

## Tính năng chính
- **Điểm danh 21 ngày tuần tự theo ngày:** Chỉ mở khóa lần lượt từng ngày (Ngày 1 → Ngày 2 → ... → Ngày 21), mỗi ngày thực tế chỉ được điểm danh tối đa 1 lần và tự động mở khóa ngày kế tiếp lúc 00:00 ngày hôm sau.
- **Quản lý môn học & bằng chứng:** Thêm nhiệm vụ học tập, nộp ảnh bài làm để xác thực hoàn thành và tích lũy XP.
- **Đua Top & Ghép cặp học tập:** Bảng xếp hạng minh bạch theo tỷ lệ hoàn thành & tổng XP, gợi ý bạn học cùng môn.
- **Báo cáo tuần & Đánh giá:** Thống kê hiệu suất theo môn học và biểu mẫu góp ý.

## Cấu trúc tệp
- `index.html`: Giao diện tổng thể và các màn hình chức năng.
- `style.css`: Hệ thống thiết kế và trạng thái trực quan cho lưới điểm danh 21 ngày.
- `app.js`: Logic tài khoản, quản lý nhiệm vụ, khóa điểm danh tuần tự theo ngày, tải ảnh bằng chứng, xếp hạng và đánh giá.
- `config.js`: Cấu hình kết nối dữ liệu Supabase và đường dẫn biểu mẫu khảo sát.
