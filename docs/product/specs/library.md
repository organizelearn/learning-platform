# F-06 · Kho và tìm kiếm

> Một phần · Rà soát 26/12/2026 · M1 · P0 · Cả hai · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-06](../PRD.md), [US-06](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-06.

**Vấn đề.** Trang thư viện chưa cho mở lại bài và thẻ từ một chủ đề. Là chủ tài khoản, tôi muốn tìm lại bài kể cả khi gõ không dấu.

**Điều kiện trước.** Có revision đã công bố. Chủ có quyền đọc.

## Luồng và quy tắc

1. Mở Kho, nhập một phần tiêu đề hoặc chọn tag và mục tiêu. Chuẩn hóa bằng norm_text, so chuỗi con, lọc đồng thời các điều kiện.
2. Ưu tiên khớp toàn tiêu đề rồi tiền tố rồi chuỗi con, hòa thì theo ID. Hiện 20 kết quả mỗi trang. Mở topic, hiển thị nguồn, version, tiên quyết, bài con và mục tiêu.
3. Chọn Đã học sau khi đọc. Nếu còn thiếu tiên quyết, cho đọc nhưng chặn xác nhận và dẫn tới bài thiếu.

**Dữ liệu và kết quả.** Ghi Attempt loại complete tham chiếu topic và version. Mỗi topic đã học chỉ tính một lần trong một mục tiêu. Truy vấn không đổi tiến độ.

**Lỗi và ngoại tuyến.** Rỗng gợi ý bỏ lọc hoặc nhập bài. Bài retired chỉ mở từ lịch sử. M2 tìm trong gói offline có nhãn phạm vi, ghi lượt chờ.

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Có bài Hàng đợi FIFO đã nhập và bản cũ đã ẩn | tìm hang doi, mở thẻ liên quan rồi xác nhận học topic | trả đúng một topic hoạt động, đúng liên kết và một lượt hoàn thành |
| Không có kết quả | xóa bộ lọc | hiện lại danh sách đúng thứ tự mà không tạo lượt. |

Đối chiếu [TC-06 và các ca biên](../../quality/test-plan.md).
