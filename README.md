# Break The Loop — 21 Ngày Phá Vỡ Vòng Lặp Trì Hoãn (v7)

Ứng dụng web hỗ trợ học sinh & sinh viên quản lý kế hoạch học tập, xác thực hoàn thành bằng hình ảnh, điểm danh 21 ngày lần lượt theo lịch thực tế, theo dõi chuỗi học tập 7 ngày trong tuần, đồng hồ đếm ngược, lịch học, nhắn tin bạn bè và thi đua xếp hạng.

## Điểm mới ở phiên bản v7
- **Tick nhiệm vụ 1 chạm:** Chọn nhanh môn học, gõ 1 dòng hoặc chọn nhiệm vụ mẫu; biểu mẫu chi tiết và quản lý môn được gập gọn.
- **Xác minh chất lượng 3 tầng:** Đánh giá *Đạt một phần (60% XP) / Hoàn thành tốt (100% XP) / Làm sâu (+10 XP)*, ghi 1 câu kết quả cụ thể, checkbox tự soát trung thực (bỏ chọn gắn nhãn *Cần xem lại* — 60% XP) và ảnh tùy chọn (+15 XP & nhãn *Có ảnh*). Bấm lại ô vuông xanh để bỏ tick nếu bấm nhầm.
- **Giảm ma sát tâm lý thay cho nhắc nhở:** Chế độ *Hơi ngợp (chỉ 1 việc)* (tự ưu tiên việc nhẹ nhất theo hạn & XP), mục *Khó bắt đầu?* kèm gợi ý gỡ kẹt, nút *Dời sang mai* và gỡ trừ tự động 30 XP.
- **Báo cáo tự soát chất lượng:** Thêm khung thống kê *Có ảnh xác minh / Hoàn thành tốt & Làm sâu / Một phần & Cần xem lại* ở mục **Báo cáo tuần**.
- **Bỏ nút preset 5 phút** trong đồng hồ tập trung.

## Các tính năng giữ từ phiên bản v6
- **Kiểm tra cuối ngày tự động (đã chỉnh ở v7):** Gắn nhãn nhắc nhẹ trung tính nếu còn bài từ hôm trước chờ dời (không tự trừ XP), tự chốt điểm danh khi hoàn thành toàn bộ bài trong ngày và tự mở ngày mới lúc `00:00`.
- **Quản lý môn học & Sửa nhiệm vụ:** Hiển thị danh sách môn đang theo dõi với chức năng **Đổi tên môn**, **Hủy môn học** và nút **Sửa** trên từng nhiệm vụ.
- **Tìm kiếm bạn học:** Lọc nhanh bạn đồng hành theo họ tên, `@username` hoặc tên môn học ở mục **Đua Top & Ghép cặp**; nhấn **Nhắn tin** để trò chuyện ngay.
- **Đánh giá & Góp ý thực tế:** Lưu lên bảng `feedbacks` trên Supabase, hiển thị điểm trung bình & danh sách phản hồi gần đây; hỗ trợ thêm `FORMSPREE_ENDPOINT` trong `config.js` để nhận email khi có góp ý.
- **Nhắn tin & Bạn bè:** Màn hình chat 2 cột kết nối bạn học qua bảng `messages` trên Supabase (kèm kênh cập nhật thời gian thực và trả lời mô phỏng ở chế độ tài khoản mẫu).
- **Lịch học & Đồng hồ tập trung:** Đồng hồ đếm ngược (25p / 50p / Nghỉ 15p / tùy chỉnh phút, có âm báo và +10 XP khi hoàn thành phiên tập trung), đồng hồ đếm ngược đến `00:00`, lịch tháng đánh dấu hạn bài tập và đặt khung giờ học tập qua bảng `study_schedules`.

## Hướng dẫn cập nhật
1. Vào **Supabase Dashboard → SQL Editor → New Query**, dán toàn bộ nội dung tệp `supabase-setup.sql` và nhấn **Run** (an toàn với dữ liệu đã có).
2. Giải nén `break-the-loop-github-v7.zip`, chép đè toàn bộ tệp vào thư mục dự án (có thể điền thêm `FORMSPREE_ENDPOINT` trong `config.js` nếu muốn nhận góp ý qua email).
3. Đẩy mã nguồn lên GitHub (`git add .`, `git commit -m "Cap nhat v7"`, `git push`).

## Cấu trúc tệp
- `index.html`: Giao diện 8 màn hình chức năng (Tổng quan, Môn học & Bằng chứng, Thử thách 21 ngày, Đua Top & Ghép cặp, Báo cáo tuần, Lịch học & Đồng hồ, Nhắn tin & Bạn bè, Đánh giá & Góp ý) và các modal chỉnh sửa.
- `style.css`: Hệ thống giao diện tương thích máy tính và điện thoại.
- `app.js`: Toàn bộ logic nghiệp vụ v7 (kiểm tra tự động cuối ngày, CRUD môn/nhiệm vụ, đồng hồ, lịch học, chat, tìm kiếm, đánh giá).
- `config.js`: Cấu hình kết nối Supabase, Google Form và Formspree tùy chọn.
- `supabase-setup.sql`: Script SQL khởi tạo/cập nhật bảng `profiles`, `tasks`, `feedbacks`, `messages`, `study_schedules` và bucket `task-proofs`.
