# F-01 · Chuyển tiếp

> Một phần · Rà soát 26/12/2026 · M0 · P0 · Quản trị · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-01](../PRD.md), [US-01](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-01.

**Vấn đề.** Bản [LearnAndType v1](../../architecture/legacy-desktop.md) có thể có lịch sử trỏ tới từ dựng sẵn nằm ngoài JSON. Là chủ tài khoản, tôi cần học tiếp trong app cũ khi thử bản mới.

**Điều kiện trước.** Đối soát trên máy Windows quản trị. Web chỉ dùng để kiểm tra bản thử sau nhập. Có quyền đọc bản xuất đã ẩn danh. Khi chưa có bản xuất, chỉ dùng fixture.

## Luồng và quy tắc

1. Kiểm kê bộ từ, ngôn ngữ, ví dụ, lượt, múi giờ, lịch ôn, tệp và ID. Lưu số lượng, checksum và phiên bản app.
2. Xem trước mapping theo bộ, từ và nghĩa. Dùng khóa (source, oldId, kind) thay vì gộp theo mặt chữ. Cách ly dòng thiếu ID hoặc thiếu nghĩa.
3. Nhập vào DB thử, chạy lại, đối chiếu và thử quay lại. Chỉ chuyển một chiều sau khi chủ duyệt, giữ bản cũ đọc được.

**Dữ liệu và kết quả.** Tạo LegacyMap và báo cáo lệch. Giữ nguyên lịch cũ dưới dạng snapshot, không tái diễn giải điểm. Không ghi ngược.

**Lỗi và ngoại tuyến.** Lệch dù một lượt thì dừng, xuất bản ghi lỗi đã che. Khi offline chỉ kiểm bản sao trên máy quản trị, không chuyển đích.

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Có kho giả gồm 2 thẻ đồng âm khác nghĩa và 3 lượt | nhập thử hai lần rồi tắt tính năng | giữ 2 thẻ, 3 lượt, số dòng gốc không đổi, mở lại được bản cũ |
| Thiếu bản xuất thật | bắt đầu đối soát | ghi bị chặn và vẫn dùng được app cũ. |

Đối chiếu [TC-01 và các ca biên](../../quality/test-plan.md).
