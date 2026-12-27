# Nghiệm thu xuyên thiết bị

> Đề xuất · Rà soát 26/12/2026 · Kịch bản trước khi phát hành, chưa có bằng chứng chạy trên hai máy thật
> Căn cứ từ [TC-05 đến TC-08](test-plan.md) và [kế hoạch](../delivery/development-plan.md). Cập nhật khi đổi bộ thử, thiết bị hoặc lưu kết quả.

## Phiên thử chính

Dùng chủ giả, hai thiết bị đăng nhập độc lập, DB thử trống và dịch vụ HTTPS độc lập laptop. Ghi mã phiên bản, nguồn nội dung, thời điểm và ảnh che dữ liệu. Đóng ứng dụng rồi tắt máy Windows.

1. Nhập riêng [5 ví dụ FIFO](https://github.com/organizelearn/kowledge-base/blob/main/examples/path-queue.md) trong môi trường thử. Lần hai không thêm revision. Dùng điện thoại tìm `hang doi`, mở bài và đánh dấu đã học.
2. Mở quiz-first, kiểm dữ liệu trước nộp không chứa answer, explanation, lời giải trong Markdown hay phần tự kiểm. Chọn A. Làm mất phản hồi sau ghi, gửi lại cùng ID rồi thử đổi sang B với ID cũ.
3. Đối chiếu DB có đúng một lượt loại quiz đạt điểm 1 và một lượt complete riêng. Gửi lại với B phải bị từ chối. Thử làm lại có chủ ý tạo ID khác.
4. Mở ứng dụng đã cài trên Windows. So ID, revision, điểm và giờ với lượt trên điện thoại. Mở lại không làm tăng số lượt. Đăng xuất, dùng Back trên hồ sơ máy lạ và thử sai chủ.
5. Chạy lại trên bản sao được duyệt của ba mốc đầu. [TOEIC](https://github.com/organizelearn/kowledge-base/blob/main/content/languages/en/toeic/225/quiz-en-toeic-225-01.md) chọn A visitor pass, [IELTS](https://github.com/organizelearn/kowledge-base/blob/main/content/languages/en/ielts/to-3.5/quiz-en-ielts-to-3-5-01.md) chọn nhóm sống với ông bà, [HSK](https://github.com/organizelearn/kowledge-base/blob/main/content/languages/zh/hsk/01/quiz-zh-hsk-01-01.md) chọn 林. Bản nháp gốc không được đổi trạng thái.

## Khi đóng MVP

Kiểm TC-09 đến TC-13 và TC-20. Giảm lịch 90 xuống 30 phút, giữ khóa, giải thích, hoàn tác. Tạo nháp offline v4 trong lúc phía kia lưu v5. Khởi động lại, gửi hai lần và chọn ghép thành v6. Với 你好, Enter đầu chọn ứng viên IME, Enter sau mới nộp. Tắt AI và lặp lại toàn bộ.

| Bằng chứng cần lưu | Trạng thái ban đầu |
| --- | --- |
| Kết quả cài đặt và chạy trên Windows thật | Chưa xác minh |
| Điện thoại dùng mạng độc lập khi Windows tắt | Chưa xác minh |
| Đối soát DB cloud, quyền, quota và khôi phục | Chưa xác minh |
| Đồng bộ offline trên hai máy tin cậy | Chưa xác minh |

## Đã kiểm bằng hai phiên trên cùng một máy · 27/12/2026

Phiên Windows là EXE đóng gói, phiên kia là Edge ở kích thước điện thoại. Máy chủ và DB chạy trên cùng máy với dữ liệu giả. Kết quả này **chưa phải** nghiệm thu trên hai thiết bị.

| Luồng | Kết quả |
| --- | --- |
| Chọn đoạn trong tệp trên Windows, duyệt bộ bài, mở ở phiên điện thoại | Cùng mã bộ và phiên bản |
| Phiên điện thoại học bản 1 khi mất mạng, Windows duyệt bản 2, điện thoại gửi lại | Một lượt, chấm theo bản 1 |
| Chuyển thư viện cũ về thư mục, hủy, làm lại rồi dọn | Hủy thì nguồn còn nguyên. Dọn xong `/` mở `/hoc` |

## Biên bản cho chủ dự án

Phần này chỉ người dùng thật làm được. Điền **Đạt**, **Lỗi** kèm mô tả, hoặc để trống nếu chưa thử. Dùng dữ liệu giả cho tới khi mọi dòng đạt.

**Chuẩn bị.** Giải nén ZIP Windows, mở `StudyHub.exe`, đặt địa chỉ máy chủ. Điện thoại cần máy chủ HTTPS, thử trước bằng `tailscale serve` hoặc dịch vụ đã chọn. Bước 2 và 3 cần máy chủ không nằm trên laptop.

| Bước | Kết quả đúng | Kết quả |
| --- | --- | --- |
| 1. Windows: mở ứng dụng khi máy chủ tắt, rồi bật máy chủ và bấm **Kiểm tra lại** | Báo không kết nối được, sau đó báo sẵn sàng | |
| 2. Tắt laptop. Điện thoại dùng 4G: mở bài HSK 1, xác nhận đã học, làm quiz | Lưu được, có kết quả | |
| 3. Bật laptop, mở ứng dụng Windows | Thấy đúng một lượt mỗi loại, cùng điểm và giờ | |
| 4. Windows, mục Thiết bị: tin cậy máy, tải gói HSK 1, tắt Wi-Fi, học một bài, đóng hẳn ứng dụng, mở lại, mở khóa | Còn đúng một lượt chờ gửi | |
| 5. Bật Wi-Fi, bấm **Gửi ngay**, xem trên điện thoại | Một lượt, không trùng | |
| 6. Gõ 你好 bằng bộ gõ Pinyin trên Windows và trên điện thoại | Enter đầu chỉ chọn chữ, Enter sau mới nộp | |
| 7. Điện thoại: thêm vào màn hình chính, mở từ biểu tượng | Mở thẳng trang học, biểu tượng không bị viền trắng | |
| 8. Trình duyệt lạ: đăng nhập, xem thư viện, đăng xuất, bấm Back | Chỉ thấy trang đăng nhập | |
| 9. Windows: bật từng mục phím gọi, khay, nhắc, mở cùng Windows rồi tắt lại | Mỗi mục chỉ chạy khi đang bật | |
| 10. Windows: tắt máy chủ, mở **Thư viện**, chọn thư mục, tạo và duyệt một bộ bài, rồi bật máy chủ | Thư viện dùng được khi máy chủ tắt. Bộ bài tự gửi sau khi có máy chủ | |
| 11. Tắt laptop. Điện thoại dùng 4G: làm câu trong bộ vừa gửi. Bật laptop, mở lại | Cùng mã, phiên bản, giờ và kết quả | |
| 12. Điện thoại: **Luyện theo kỹ năng**, làm một phiên nghe rồi gõ | Nghe lại được. Thiếu giọng đọc thì có hướng dẫn | |
| 13. Chạy `npm run export`, rồi chuyển thư viện cũ thật về Windows. Đối chiếu báo cáo trước khi dọn | Mọi mục đã kiểm tra đủ. Lịch sử học không đổi | |

| Mục | Giá trị |
| --- | --- |
| Ngày, máy, phiên bản hệ điều hành | |
| Commit, SHA-256 của ZIP | |
| Địa chỉ và loại máy chủ | |
| Người xác nhận | |

Thử bằng hai profile trên một máy chỉ chứng minh một phần. Khi thiếu cloud, lưu riêng kết quả thử local và không đánh dấu đạt TC-08. Kết quả thử bằng nhiều profile ở [biên bản](../engineering/first-release.md).
