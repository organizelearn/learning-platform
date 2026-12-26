# Product roadmap · Study Hub

[Thứ tự triển khai web và Windows](development-plan.md) · [Bản đã chạy local](../engineering/first-release.md). Bản thử chỉ kiểm chứng một phần các luồng, chưa thay đổi tiêu chí hoàn tất mốc.

> Đề xuất · Rà soát 26/12/2026 · Kế hoạch phát triển duy nhất cho ba repo, chưa ấn định lịch
> Căn cứ từ [hiện trạng](../current-state.md), [PRD](../product/PRD.md) và [backlog](backlog.md). Cập nhật khi đạt cổng, có dữ liệu cũ hoặc đổi phụ thuộc.

Đây là thứ tự giao phần mềm. [Learning path](https://github.com/organizelearn/kowledge-base/blob/main/docs/learning-paths.md) là thứ tự người học làm bài. P = learning-platform, K = kowledge-base, I = learning-infrastructure. M0–M2 là MVP. M3 là Next. M4 là Later. Chưa có bằng chứng bất kỳ mốc nào đã nghiệm thu.

**Tiến độ ngày 26/12/2026.** Mọi mốc vẫn mở vì thiếu nghiệm thu của chủ dự án.

| Mốc | Đã chạy trên máy phát triển | Còn thiếu để đóng |
| --- | --- | --- |
| M0 | TC-01 đến TC-04 với dữ liệu giả. Khôi phục trên PostgreSQL 17 tạm, tài khoản DB tách quyền | Bản xuất LearnAndType thật, chọn nhà cung cấp và bằng chứng khóa chi phí |
| M1 | Nhập, học, quiz, một lượt duy nhất qua web và Electron. CI đã viết | Duyệt bài ở nhánh `content/mvp-1`, TC-08 bằng điện thoại khi laptop tắt |
| M2 | TC-09 đến TC-13, TC-20 với IME mô phỏng, hàng đợi offline còn sau khi đóng ứng dụng Windows | Bộ gõ Pinyin thật, hai máy tin cậy thật |
| M3, M4 | Phần tự động ở [biên bản](../engineering/first-release.md) | Nghiệm thu và đề cương thật |

| Mốc, giá trị và ưu tiên | Bắt đầu và phụ thuộc | Đầu ra và Definition of Done | Rủi ro và phần có thể hoãn |
| --- | --- | --- | --- |
| M0 · P0 · Bảo toàn | Có cây Git, tiếp nhận bản xuất cũ nếu có. P kiểm auth và dữ liệu, I xét quyền, quota và restore, K xác định phạm vi bài | Có kiểm kê, đường quay lại, chốt đúng chủ, bản sao đã phục hồi và khóa chi phí. TC-01–04 đạt trước chuyển thật | Chưa có bản xuất cá nhân thì chỉ đi tiếp bằng dữ liệu giả cách ly. Hoãn dashboard quản trị, không bỏ bảo vệ |
| M1 · P0 · Học xuyên thiết bị | M0 đạt cho môi trường tương ứng. K chốt fixture v1, P dùng lại phiên, Prisma, shell và SQL, I bảo đảm cloud độc lập laptop | Nhập một topic và quiz, đọc, trả lời trên điện thoại khi Windows tắt, mở lại ứng dụng đã cài trên Windows và thấy đúng một lượt. TC-05–08 và hồi quy đạt | Hiện thiếu importer, UI học, Attempt và Windows. Hoãn media, đồng bộ Git tự động và tìm mờ |
| M2 · P0 · Tự điều phối | M1 đạt. K có thẻ và mẫu, P thêm lịch, báo cáo, gói offline, I kiểm giới hạn và thu hồi | TC-09–13, TC-20 luyện gõ Anh–Trung và hồi quy đạt. Tự học, sửa lịch, undo, giữ nháp hai máy, tắt toàn bộ AI vẫn hoàn tất UAT. Đây là cổng MVP | Rủi ro mất hàng đợi. Hoãn FSRS, biểu đồ nâng cao, tải toàn bộ kho |
| M3 · P1 · Luyện chứng chỉ | M2 ổn định. K duyệt nguồn, quiz và lab, P ghim đề cương và cách chấm, I kiểm dung lượng | Hai mục tiêu dùng chung chủ đề, điểm và lỗi đúng phiên bản, lab đánh giá riêng. TC-14–16 và TC-21–23 đạt cho luyện đoạn, ôn và sổ tay | Đề cương đổi hoặc thiếu quyền dùng câu hỏi. Hoãn nhập đề hàng loạt và phân tích xu hướng |
| M4 · P1 và P2 · Phục hồi nâng cao | M3 đạt, có số đo tải. I và P diễn tập restore, quota, nâng client. K duyệt nháp nếu dùng | TC-17 đạt, đo RPO/RTO và đối soát nháp. TC-18–19 và TC-24 chỉ khi chọn bật, kiểm lại TC-13 | Chi phí tích hợp hoặc tự động hóa khi máy tắt. Bỏ nhắc tự động và AI nếu ít giá trị |

**Cổng chung.** Có bằng chứng chạy test ở đúng phiên bản, không còn lỗi chặn trong [kế hoạch kiểm thử](../quality/test-plan.md), có phương án quay lui và chủ xác nhận. Phân quyền và bảo toàn tối thiểu phải hoàn tất trước dữ liệu thật dù thử nghiệm M1 có thể tiến hành sớm trên bộ giả.

## Năm việc đầu tiên theo thứ tự

| Thứ tự | Repo và nơi dự kiến | Lý do ưu tiên | Cách kiểm tra |
| --- | --- | --- | --- |
| 1 · US-01 | P · prisma/schema.prisma và module ánh xạ dữ liệu cũ dự kiến | Phải biết dữ liệu nào không được mất trước khi thiết kế chuyển đổi | TC-01, so ID, nghĩa, lịch và thử quay về app cũ |
| 2 · US-02 | P · lib/auth-guard.ts, lib/auth.ts, scripts/seed-account.ts, I · quyền runtime | Một phiên hợp lệ chưa đủ bảo vệ kho một chủ | TC-02 trên lớp dịch vụ và truy vấn thật ở DB thử |
| 3 · US-03 | P · scripts/export.ts còn thiếu, I · quy trình sao lưu | Cần phục hồi được trước khi thay schema | TC-03, so manifest và thử thiếu tệp |
| 4 · US-04 | I · [hồ sơ môi trường](https://github.com/organizelearn/learning-infrastructure/blob/main/docs/environments.md), P · chốt sử dụng dịch vụ dự kiến | Loại phương án có thể phát sinh phí trước khi cấp tài nguyên | TC-04 bằng số đo giả và kiểm điều khoản |
| 5 · US-05 | K · [hợp đồng](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md), examples, P · module import dự kiến | Tạo dữ liệu thật về cấu trúc cho luồng xuyên thiết bị mà không cần AI | TC-05, nhập 5 file hai lần, đổi tên, lỗi và rollback |

Sau US-05, dùng [ba bộ bài mẫu](https://github.com/organizelearn/kowledge-base/blob/main/docs/language-library.md) làm đầu vào thử. Đọc [lộ trình kế thừa desktop](../product/specs/desktop-practice.md) để phân biệt phần cần cho MVP với tiện ích Windows tùy chọn.

Ước lượng và phụ thuộc chi tiết ở [backlog](backlog.md). Không tự chuyển mốc chỉ vì đã viết xong tài liệu.
