# F-10 · Lộ trình riêng

> Một phần · Rà soát 26/12/2026 · M2 · P0 · Cả hai · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-10](../PRD.md), [US-10](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-10.

**Vấn đề.** Cùng chủ đề phục vụ nhiều kỳ thi dễ bị xếp học lặp. Là chủ tài khoản, tôi muốn tự quyết định học gì và ngày thi của mình.

**Điều kiện trước.** Chủ có catalog hợp lệ, mục tiêu có tên và loại.

## Luồng và quy tắc

1. Tạo mục tiêu, chọn mẫu hoặc lịch trống, đặt ngày thi tùy chọn, timezone, quỹ phút theo thứ và ưu tiên 1–3.
2. Thêm bài, nối nhiều mục tiêu, sắp bằng nút lên xuống hoặc kéo. Đặt ngày, khóa từng vị trí. Muốn đổi bài khóa phải mở khóa rõ ràng.
3. Xem diff và xác nhận với baseVersion. Sửa ngày thi chỉ qua thao tác riêng có xác nhận. Có thể tạo revision phục hồi.

**Dữ liệu và kết quả.** Goal, GoalTopic, Plan và PlanRevision lưu nguồn mẫu, ngân sách, thứ tự, khóa và liên kết. Từ chối lặp bước cùng ID trong path.

**Lỗi và ngoại tuyến.** Offline lưu nháp từ version đã tải. Thiếu tiên quyết, vòng, lab chưa hỗ trợ hoặc ngày thi quá khứ khi tạo thì nêu trường cần sửa. Không bỏ bước ngầm.

## Đã có trong bản thử

- [Quy tắc](../../../lib/study/plan.ts) dùng chung cho [màn Lộ trình](../../../app/hoc/plan.tsx) và [máy chủ](../../../lib/study/plan-store.ts). Máy chủ luôn kiểm lại.
- Mỗi chủ có một lộ trình. Mục tiêu, bước và quỹ phút nằm chung một tài liệu JSON theo phiên bản trong bảng StudyDoc, thay cho các bảng Goal, GoalTopic và PlanRevision tách rời của [mô hình đề xuất](../../architecture/data-model.md). Khóa chính (chủ, phiên bản) chặn hai máy cùng ghi một bản.
- Bước là topic. Thẻ và quiz nằm trong bài. Lab trong mẫu được nêu tên là chưa hỗ trợ.
- Bài khóa giữ ngày, số phút và vị trí tương đối. Bài khác được thêm hoặc bỏ nhưng không vượt qua bài khóa.
- Đổi ngày thi là thao tác riêng. Khôi phục tạo phiên bản mới và giữ ngày thi hiện tại. Chỉ xem lại được 20 bản gần nhất, bản cũ hơn vẫn nằm trong kho lưu.
- Nếu máy khác đã lưu trước, bản nháp được giữ và so với bản mới. Phải bấm áp lên bản đó rồi mới lưu được.
- Hôm nay lấy bài tiếp theo từ lộ trình.

Chưa có: kéo thả, chọn ghép từng bước, giữ nháp sau khi tải lại trang và múi giờ riêng từng mục tiêu. Quỹ phút đã lưu nhưng chưa dùng để xếp lịch, phần đó thuộc [F-11](today.md).

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Có mẫu và hai mục tiêu dùng chung một topic | sao chép, đổi ưu tiên, khóa bài rồi thử đảo tiên quyết | giữ một bài dùng chung, chặn thứ tự sai, mẫu gốc không đổi |
| Mẫu gốc đổi | mở lịch đã sao chép | chỉ hiện đề nghị cập nhật kèm diff. |

Đối chiếu [TC-10 và các ca biên](../../quality/test-plan.md).
