# StudyStreak v2 — Web Thử Thách 21 Ngày (GitHub Pages + Supabase)

Ứng dụng web thử thách học tập kiểu Duolingo chạy trên **GitHub Pages**, tích hợp **Supabase** để:
- Đăng ký / Đăng nhập tài khoản thật, đồng bộ tiến trình trên mọi thiết bị.
- Tải ảnh chụp bài làm / màn hình làm **bằng chứng hoàn thành nhiệm vụ** (lưu trên Supabase Storage).
- **Đua Top người thật** theo % mức độ hoàn thiện và **Ghép cặp học tập thông minh** theo môn chung / số lượng môn / môn hay trễ deadline.
- Tự động chạy ở **Chế độ Demo cục bộ** nếu bạn chưa cấu hình Supabase.

## Cấu trúc thư mục
```text
studystreak-supabase-v2/
├── .gitignore
├── README.md
├── config.js            # Dán SUPABASE_URL & SUPABASE_ANON_KEY tại đây
├── supabase-setup.sql   # Copy chạy 1 lần trong SQL Editor của Supabase
├── index.html
├── style.css
└── app.js
```

## Hướng dẫn kích hoạt dữ liệu Cloud & Tải ảnh bằng chứng (5 phút)
1. Truy cập [https://supabase.com](https://supabase.com) và tạo 1 Project miễn phí (không cần thẻ tín dụng).
2. Vào **SQL Editor → New Query**, dán toàn bộ nội dung file `supabase-setup.sql` và bấm **Run**.
3. (Khuyên dùng khi thuyết trình/demo) Vào **Authentication → Providers → Email**, tắt mục **Confirm email** để người dùng đăng ký xong vào học được ngay không cần xác minh email.
4. Vào **Project Settings → API**, sao chép **Project URL** và **anon public key** dán vào file `config.js`.
5. Đẩy toàn bộ các file lên GitHub và bật **Settings → Pages → Branch: `main` / `/root`**.
