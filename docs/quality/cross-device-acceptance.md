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

Thử bằng hai profile trên một máy chỉ chứng minh một phần. Khi thiếu cloud, lưu riêng kết quả thử local và không đánh dấu đạt TC-08. Kết quả thử bằng nhiều profile ở [biên bản](../engineering/first-release.md).
