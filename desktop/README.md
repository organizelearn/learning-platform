# Study Hub trên Windows

Giải nén toàn bộ thư mục rồi mở `StudyHub.exe`. Bản portable dùng chung máy chủ và tài khoản với web. Bản này chưa ký số.

1. Nhập địa chỉ gốc của máy chủ trong **Địa chỉ Study Hub** rồi bấm ra ngoài ô. Dùng HTTPS hoặc HTTP trên chính máy này. Mặc định là bản thử `http://127.0.0.1:3147` khi chạy `npm run demo -- --port 3147` từ learning-platform.
2. Chọn **Vào học** hoặc **Thư viện**. Chế độ demo chỉ mở phần học thử. Bản có tài khoản dùng máy chủ đã cấu hình DB, chủ kho và hạn mức. Phiên Windows độc lập với trình duyệt.
3. Dòng dưới hai nút cho biết máy chủ đang thế nào: đang kết nối, sẵn sàng, cần đăng nhập, không kết nối được, chưa cấu hình, gần hết hoặc đã khóa vì hạn mức. Bấm **Kiểm tra lại** sau khi sửa. Ứng dụng chỉ hỏi khi mở, khi bạn quay lại cửa sổ sau hơn một phút hoặc khi bạn bấm.
4. Đóng cửa sổ học để quay lại tiện ích. Nhấn Alt để mở menu. Muốn học khi mất mạng, chọn Thiết bị trên máy tin cậy, đặt mã và tải gói trước. Đóng hẳn ứng dụng khi còn lượt chờ gửi thì lần sau mở khóa vẫn thấy, gửi lại không tạo lượt trùng. Thư mục hồ sơ `%APPDATA%\study-hub-helper` giữ gói này, xóa thư mục là mất lượt chưa gửi.

Bản portable không chứa máy chủ, dữ liệu cá nhân hay mật khẩu. Nếu Windows SmartScreen cảnh báo, đối chiếu SHA-256 của tệp ZIP trước khi chọn chạy. Để tạo lại trên Windows, chạy `npm --prefix desktop ci` rồi `npm run desktop:pack`. Tệp ZIP nằm trong `build`.
