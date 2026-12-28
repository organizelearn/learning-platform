# Study Hub trên Windows

Chạy `StudyHub-Setup-0.1.0-x64.exe` để cài cho tài khoản Windows hiện tại. Mở **Study Hub** từ Start. Nếu dùng bản ZIP, giải nén toàn bộ thư mục rồi mở `StudyHub.exe`. Phần học dùng chung máy chủ và tài khoản với web. Kho tài liệu nằm trên máy này. Bản này chưa ký số.

Bộ cài đặt sẵn [máy chủ Study Hub](https://study-hub-test-01a2b721.vercel.app) cho hồ sơ mới, giữ nguyên địa chỉ đã lưu khi nâng cấp. Chọn **Vào học** và đăng nhập bằng email chính và mật khẩu Study Hub. Phiên Google trong trình duyệt riêng không tự chuyển sang ứng dụng. Muốn gỡ, thoát hẳn Study Hub rồi mở **Settings → Apps → Installed apps → Study Hub → Uninstall**. Hồ sơ và tài liệu cá nhân vẫn còn.

1. Nếu cần đổi máy chủ, mở **Cài đặt ứng dụng Windows & Địa chỉ máy chủ**, nhập địa chỉ gốc của máy chủ trong **Địa chỉ Study Hub** rồi bấm ra ngoài ô. Dùng HTTPS hoặc HTTP trên chính máy này. Bản ZIP và bản chạy từ mã nguồn mặc định dùng `http://127.0.0.1:3147` khi chạy `npm run demo -- --port 3147` từ learning-platform.
2. Chọn **Vào học**. Chế độ demo chỉ mở phần học thử. Bản có tài khoản dùng máy chủ đã cấu hình DB, chủ kho và hạn mức. Phiên Windows độc lập với trình duyệt.
3. Dòng dưới hai thẻ cho biết máy chủ đang thế nào: đang kết nối, sẵn sàng, cần đăng nhập, không kết nối được, chưa cấu hình, gần hết hoặc đã khóa vì hạn mức. Bấm **Kiểm tra lại** sau khi sửa. Ứng dụng chỉ hỏi khi mở, khi bạn quay lại cửa sổ sau hơn một phút hoặc khi bạn bấm. Khi không dùng được máy chủ, phần cài đặt tự mở để bạn sửa địa chỉ.
4. Chuyển cửa sổ bằng `Ctrl+1` (Học tập), `Ctrl+2` (Kho tài liệu máy) và `Ctrl+3` (Tiện ích & Tra nhanh), hoặc bằng hai nút cuối thanh bên của Kho tài liệu máy. Bài đang mở được giữ nguyên. Đóng các cửa sổ lớn để quay lại tiện ích. Nhấn Alt để mở menu. Muốn học khi mất mạng, chọn **Cài đặt → Thiết bị & Dữ liệu** trên máy tin cậy, đặt mã và tải gói trước. Đóng hẳn ứng dụng khi còn lượt chờ gửi thì lần sau mở khóa vẫn thấy, gửi lại không tạo lượt trùng. Thư mục hồ sơ `%APPDATA%\study-hub-helper` giữ gói này, xóa thư mục là mất lượt chưa gửi.

## Tra nhanh từ ứng dụng khác

Bật **Phím gọi tra nhanh từ ứng dụng khác** trong phần cài đặt. Sao chép một từ tiếng Anh rồi bấm tổ hợp phím để mở cửa sổ nổi. Kho từ có sẵn trả lời trước. Cụm vừa sao chép cũng được gửi tới dictionaryapi.dev, và tới MyMemory khi cần dịch, nên đừng bấm phím này khi vừa sao chép mật khẩu hay nội dung riêng. Khóa Gemini nếu nhập được lưu dạng chữ thường trong `%APPDATA%\study-hub-helper\quick.json`.

## Kho tài liệu máy

Bấm **Kho tài liệu máy**, chọn thư mục đang chứa tài liệu học. Phần này không cần máy chủ hay mạng.

- Tệp ở nguyên chỗ cũ. Ghi chú, nhãn, bộ sưu tập, chỗ đang đọc và Canvas nằm trong thư mục con `.study-hub`. Muốn chuyển máy hoặc sao lưu, chép cả thư mục.
- Kéo tệp từ Explorer vào để **chép** vào thư viện. Trùng tên thì tệp mới thành `tên (2)`. Kéo một mục sang thư mục bên trái để di chuyển.
- Đổi tên hay di chuyển trong Explorer vẫn giữ ghi chú, kể cả khi ứng dụng đang đóng. Nếu có nhiều tệp giống hệt nhau, mục nằm trong **Thiếu tệp** để bạn chọn đúng bản.
- Tệp Markdown hiện ngay thay đổi bạn lưu từ trình soạn thảo khác.
- Rút ổ đĩa thì thư viện báo mất kết nối và khóa ghi, cắm lại là mở tiếp.
- Chỉ mục hỏng được phục hồi từ `.study-hub/index.json.bak`. Xóa `.study-hub` là mất ghi chú, nhãn và bộ sưu tập, tệp thì còn.

## Bộ bài

1. Mở một tệp Markdown hoặc văn bản, bôi đen đoạn cần học rồi chọn **Tạo bộ bài**. Với PDF, tạo bộ trống rồi nhập tay. Dòng dạng `từ — nghĩa` tự thành thẻ.
2. Sửa thẻ, thêm câu trắc nghiệm hoặc điền khuyết. **Trắc nghiệm từ thẻ** và **Điền khuyết từ thẻ** tạo câu ngay trên máy.
3. Mở **Dữ liệu luyện thêm** của thẻ nếu muốn có từ cùng họ, đồng nghĩa, cụm từ hoặc câu điền riêng. Với câu trắc nghiệm, **Dạng câu** nhận đọc hiểu, ngữ pháp, tìm lỗi hoặc nghe hiểu. Câu nghe cần lời đọc, máy học sẽ đọc bằng giọng có sẵn.
4. Bấm **Duyệt bộ bài**. Khi mất mạng, bộ nằm ở **Chờ gửi** và tự gửi lại. Đăng nhập ở cửa sổ học để gửi được.
5. Nếu máy khác đã lưu bản mới hơn, ứng dụng giữ cả hai để bạn ghép rồi duyệt lại.

Bản nháp nằm trong `.study-hub/drafts`. Máy chủ chỉ nhận nội dung bộ bài, không nhận tên tệp hay đường dẫn. **Gợi ý bằng AI** chỉ dùng được khi máy chủ có khóa, và chỉ gửi đoạn bạn thấy trong ô xem trước.

## Chuyển thư viện cũ từ máy chủ

1. Trên máy chủ, chạy `npm run export -- <thư mục mới>` để có bản sao đầy đủ trước khi dọn.
2. Đăng nhập ở cửa sổ học bằng tài khoản chủ, mở **Kho tài liệu máy → Chuyển từ máy chủ** rồi chọn **Xem danh sách** để thấy tên tệp đích.
3. Bấm **Chuyển**. Tệp vào thư mục **Từ thư viện cũ**. Có thể dừng hoặc tắt ứng dụng rồi làm tiếp, mỗi mục chỉ có một bản.
4. Đọc báo cáo: đã kiểm tra đủ, thiếu, sai lệch hoặc đã thay đổi. Chỉ mục đã kiểm tra đủ mới chọn dọn được.
5. Bấm **Dọn trên máy chủ** và gõ số mục để xác nhận. Ứng dụng kiểm lại cả hai bên trước khi xóa trên máy chủ. Mục đã đổi bị loại ra. Mục xóa dở có thể dọn tiếp.

Phần dọn không đụng tới tài khoản, bộ bài hay lịch sử học.

Bản portable không chứa máy chủ, dữ liệu cá nhân hay mật khẩu. Nếu Windows SmartScreen cảnh báo, đối chiếu SHA-256 của tệp ZIP trước khi chọn chạy. Để tạo lại trên Windows, chạy `npm --prefix desktop ci` rồi `npm run desktop:pack`. Tệp ZIP nằm trong `build`.
