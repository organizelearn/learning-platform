# F-07 · Quiz và lịch sử

> Một phần · Rà soát 26/12/2026 · M1 · P0 · Cả hai · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-07](../PRD.md), [US-07](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-07.

**Vấn đề.** Nộp lại sau timeout có thể ghi điểm hai lần. Là chủ tài khoản, tôi muốn xem lại đáp án và điểm kể cả sau khi mất phản hồi.

**Điều kiện trước.** Quiz một lựa chọn published gắn topic đã hoàn thành. Có revision ghim khi mở.

## Luồng và quy tắc

1. Hiện prompt và lựa chọn theo bản ghim. Tạo attemptId trước lần nộp đầu. Không cho nộp trống.
2. Dịch vụ kiểm chủ, kiểm ID đã xử lý, xác thực lựa chọn theo revision rồi so đáp án theo hợp đồng. Cùng ID khác payload trả CONFLICT.
3. Sau ACK hiện đúng/sai, giải thích và thời điểm. Lịch sử sắp theo thời gian và ID. Làm lại chủ động tạo ID mới.

**Dữ liệu và kết quả.** Ghi Attempt và biên nhận trong một giao dịch. Điểm 1 hoặc 0. Không sửa bản ghi cũ khi đổi đáp án.

**Lỗi và ngoại tuyến.** M1 giữ yêu cầu đang gửi trong bộ nhớ khi còn mở, reload cần tra lịch sử. M2 offline lưu lựa chọn, chưa chấm tới khi ACK. Bản đã ẩn chưa từng nhận thì giữ nháp cần xem lại.

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Quiz v1 có đáp án A và phản hồi đầu bị mất | gửi lại cùng ID và A rồi dùng lại ID với B | trả cùng kết quả đúng, từ chối B với ID cũ, chỉ một dòng |
| Đã có ACK ở v1 | quiz lên v2 rồi gửi lại thao tác cũ | trả biên nhận v1, không chấm lại. |

Đối chiếu [TC-07 và các ca biên](../../quality/test-plan.md).
