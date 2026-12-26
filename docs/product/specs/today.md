# F-11 · Hôm nay

> Một phần · Rà soát 26/12/2026 · M2 · P0 · Cả hai · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-11](../PRD.md), [US-11](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-11.

**Vấn đề.** Chỉ có 30 phút nhưng lịch hôm nay đang dài 90 phút. Là chủ tài khoản, tôi muốn rút ngắn buổi học mà vẫn giữ bài đã khóa.

**Điều kiện trước.** Có lịch đã lưu, bước có ước lượng và trạng thái khóa.

## Luồng và quy tắc

1. Mở Today, kiểm ngày, phút còn lại và thẻ đến hạn. Sửa quỹ phút riêng ngày hoặc mặc định theo thứ.
2. Chạy [bộ xếp lịch](../../engineering/learning-engine.md), hiển thị so sánh trước/sau, lý do từng bài, cảnh báo quá tải và hạn thi.
3. Sửa tay hoặc hủy. Xác nhận tạo version mới. Hoàn tác tạo thêm version sao từ trước thay đổi sau kiểm tra xung đột.

**Dữ liệu và kết quả.** PlanRevision chứa nguồn, input, kết quả và lý do. Không đảo ngược Attempt đã học. Không tự sửa ngày thi.

**Lỗi và ngoại tuyến.** Offline chỉ xem trước và lưu nháp. Quá tải khóa chặn xác nhận đến khi tăng phút hoặc mở khóa. Nếu version cũ thì chuyển hòa giải.

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Có lịch 90 phút với khóa 20 phút, ôn 10 phút và hai bài 30 phút | giảm còn 30 rồi hoàn tác, thử thêm khóa vượt 30 | giữ khóa và ôn, giải thích hai bài hoãn, khôi phục 90, cảnh báo vượt mà không đổi ngày thi |
| Bài khóa phụ thuộc bài chưa học | lập lại hôm nay | giữ vị trí và cảnh báo điều kiện thiếu, không tự bỏ khóa. |

Đối chiếu [TC-11 và các ca biên](../../quality/test-plan.md).
