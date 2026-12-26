# F-05 · Nhập Markdown

> Một phần · Rà soát 26/12/2026 · M1 · P0 · Cả hai online · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-05](../PRD.md), [US-05](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-05.

**Vấn đề.** Đổi tên hoặc sửa bài có thể nhân bản và làm sai điểm cũ. Là chủ tài khoản, tôi muốn sửa bài trên Git mà không mất lịch sử.

**Điều kiện trước.** Chủ online, checkout đúng kho và commit, bộ thử tách môi trường thật.

## Luồng và quy tắc

1. Chọn thư mục và commit. Đọc toàn bộ tập qua [hợp đồng chuẩn](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md).
2. Hiện bảng mới, đổi, đổi tên, ẩn, không đổi, cảnh báo và lỗi theo đường dẫn. Cho hủy, sửa nguồn và xem lại.
3. Xác nhận đúng lô sau khi kiểm lại quyền và catalogVersion. Cập nhật trong một giao dịch, hiển thị tổng và liên kết tới bài.

**Dữ liệu và kết quả.** Content, ContentRevision, SourceLocation và ImportBatch. Giữ attempt theo bản gốc, không tạo lịch từ mẫu nếu chưa chọn.

**Lỗi và ngoại tuyến.** Offline cho xem nguồn có sẵn, không ghi lô. Khi lỗi định dạng hay vòng lặp chặn toàn lô. Timeout đọc lại theo batchId trước khi thử tiếp.

**Kho Anh–Trung.** Chọn trọn một mốc làm scope. Ví dụ HSK 1 có 27 hồ sơ gồm 12 topic, 12 thẻ, 1 path, 1 quiz và 1 lab. Chọn tài liệu đi kèm một cách tường minh. Kiểm preview không phát hành draft, không ghi đè mốc khác, không mất lời giải hoặc nhánh IELTS sau nâng version.

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Có bộ thử 5 file và catalog trống | nhập hai lần, đổi tên không sửa bytes rồi thêm từng lỗi | lần đầu 5 mới, sau đó 0 mới, lỗi không đổi catalog đã duyệt |
| Preview dựa trên catalog v2 | thiết bị khác đã công bố v3 | trả STALE và yêu cầu xem diff mới. |

Đối chiếu [TC-05 và các ca biên](../../quality/test-plan.md).
