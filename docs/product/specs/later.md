# Later · Phục hồi và tùy chọn

> Một phần · Rà soát 26/12/2026 · Năng lực sau MVP · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [backlog](../../delivery/backlog.md) và [PRD](../PRD.md). Cập nhật khi chọn kỳ thi, dịch vụ hoặc tính năng tùy chọn.

Chờ có lịch sử dùng thật để biết tần suất sao lưu và nhu cầu tích hợp. M4 thử ngắt ở từng ranh giới ghi và replay, so ID cùng thời gian phục hồi. Nhắc sao lưu chỉ khi mở trên máy riêng và được bật, bỏ qua không đánh dấu đã sao lưu.

Mặc định không tích hợp API. Có thể dán nháp do Claude hoặc Gemini hỗ trợ sau khi người dùng tự chọn nội dung được phép chia sẻ. Không tự gửi repo, điểm hay lịch sử. Kiểm từng đáp án, nguồn, giấy phép, xem trước và duyệt thủ công. Không suy ra quyền API từ gói cá nhân. Bỏ cả hai tính năng P2 nếu không cần.

## F-17 · Diễn tập

Khôi phục sau lỗi đồng bộ, cạn quota hoặc nâng phiên bản. Phụ thuộc US-16. Recovery / ExportManifest, Outbox. TC-17 yêu cầu đủ 10 ID duy nhất, không mất nháp hay mở billing.

## F-18 · Tự động hóa

Nhắc sao lưu trên Windows khi máy hoạt động. Phụ thuộc US-17. Reminder / ExportManifest. TC-18 yêu cầu hiện một nhắc, không tự xuất hoặc gửi dữ liệu.

## F-19 · AI tùy chọn

Soạn nháp có người duyệt trong phạm vi cho phép. Phụ thuộc US-17. Draft / Markdown. TC-19 yêu cầu không gọi dịch vụ, không tự xuất bản, luồng M2 vẫn đạt.
