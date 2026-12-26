# F-12 · Học offline

> Một phần · Rà soát 26/12/2026 · M2 · P0 · Cả hai tin cậy · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-12](../PRD.md), [US-12](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-12.

**Vấn đề.** Hai máy có thể mất lượt hoặc ghi đè khi nối mạng lại. Là chủ tài khoản, tôi muốn học mất mạng và không bị ghi đè lịch.

**Điều kiện trước.** Máy tin cậy, chủ đã chọn tải gói và thử mở khóa, có dung lượng.

## Luồng và quy tắc

1. Tải nội dung đã chọn và version, tránh lưu đáp án quiz. Hiển thị tuổi gói. Sau khi mất mạng vẫn đọc, tự ôn, nộp chờ và sửa nháp.
2. Ghi outbox bền trước báo Đã xếp hàng. Khi online xác thực lại và phát theo [hợp đồng đồng bộ](../../architecture/integration-sync.md).
3. Nếu hai bản lịch khác nhau, hiển thị bản gốc, cloud, nháp. Chọn giữ cloud, áp nháp hoặc ghép từng bước. Xem diff rồi xác nhận.

**Dữ liệu và kết quả.** Outbox chuyển pending, sending, acked hoặc blocked. Conflict giữ hai phiên bản cho đến khi chọn, lưu revision mới khi áp dụng thay đổi.

**Lỗi và ngoại tuyến.** Hết dung lượng thì chặn nhận thao tác, cho sao chép nháp. Không xóa vì logout khi chưa quyết định số chờ. Chủ khác không mở được.

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Hai máy có lịch v4, một máy offline | máy online lưu v5, máy kia sửa v4 và nộp quiz rồi kết nối lại hai lần | giữ v5 lẫn bản nháp, chỉ một lượt quiz, chọn hợp nhất sinh v6 |
| Rớt mạng sau ghi DB | khởi động lại và gửi lại | một biên nhận, không thêm lượt. |

Đối chiếu [TC-12 và các ca biên](../../quality/test-plan.md).
