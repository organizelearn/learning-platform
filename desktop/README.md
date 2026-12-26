# Study Hub trên Windows

Giải nén toàn bộ thư mục rồi mở `StudyHub.exe`. Bản portable dùng chung máy chủ và tài khoản với web. Bản này chưa ký số.

1. Nhập địa chỉ gốc của máy chủ trong **Địa chỉ Study Hub** rồi bấm ra ngoài ô. Dùng HTTPS hoặc HTTP trên chính máy này. Mặc định là bản thử `http://127.0.0.1:3147` khi chạy `npm run demo -- --port 3147` từ learning-platform.
2. Chọn **Vào học** hoặc **Thư viện**. Chế độ demo chỉ mở phần học thử. Bản có tài khoản dùng máy chủ đã cấu hình DB, chủ kho và hạn mức. Phiên Windows độc lập với trình duyệt.
3. Đóng cửa sổ học để quay lại tiện ích. Nhấn Alt để mở menu. Muốn học khi mất mạng, chọn Thiết bị trên máy tin cậy, đặt mã và tải gói trước.

Bản portable không chứa máy chủ, dữ liệu cá nhân hay mật khẩu. Để tạo lại trên Windows, chạy `npm --prefix desktop ci` rồi `npm run desktop:pack`. Tệp ZIP nằm trong `build`.
