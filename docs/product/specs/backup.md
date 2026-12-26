# F-03 · Xuất và khôi phục

> Một phần · Rà soát 26/12/2026 · M0 · P0 · Cả hai tin cậy · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-03](../PRD.md), [US-03](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-03.

**Vấn đề.** Script export chưa có tệp thực thi, mất DB có thể mất toàn bộ tiến độ. Là chủ tài khoản, tôi muốn lấy lại thư viện và tiến độ khi đổi dịch vụ.

**Điều kiện trước.** Chủ trên thiết bị tin cậy đã xác thực lại, có nơi lưu riêng đủ chỗ.

## Luồng và quy tắc

1. Trên web hoặc Windows tin cậy, chọn phạm vi và xem số bản ghi, tệp, lượt chưa đồng bộ. Đồng bộ trước hoặc ghi rõ phần loại trừ.
2. Xuất JSON UTF-8 theo bảng, Markdown theo revision, tệp riêng và manifest có schemaVersion, snapshotAt, counts, checksum. Không xuất bí mật hay phiên.
3. Trên máy quản trị, kiểm tra từng tệp rồi phục hồi thử vào DB trống, gắn lại đúng chủ và so sánh lịch sử.

**Dữ liệu và kết quả.** ExportManifest chỉ đánh dấu hoàn tất sau đối soát. Bản sao vận hành riêng theo [runbook](../../operations/runbook.md).

**Lỗi và ngoại tuyến.** Thiếu dung lượng hoặc đường truyền đứt thì gắn incomplete, không thay bản tốt. Offline chỉ kiểm bản sao sẵn có.

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Có bộ giả gồm ghi chú, thẻ, tệp và mục xóa mềm | xuất, phục hồi vào DB trống và thử bản thiếu tệp | khớp toàn bộ bản lành, chặn chuyển sang bản thiếu và không rò session |
| Tệp đổi một byte | kiểm chứng manifest | từ chối phục hồi trước khi ghi vào đích thật. |

Đối chiếu [TC-03 và các ca biên](../../quality/test-plan.md).
