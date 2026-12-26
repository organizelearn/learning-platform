# F-04 · Giới hạn chi phí

> Một phần · Rà soát 26/12/2026 · M0 · P0 · Cả hai · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-04](../PRD.md), [US-04](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-04.

**Vấn đề.** Có hạn mức miễn phí vẫn có thể gián đoạn học hoặc phát sinh chi phí. Là chủ tài khoản, tôi muốn biết khi nào cần dừng đồng bộ để tránh phát sinh phí.

**Điều kiện trước.** Chủ dùng màn hình quản trị trên web hoặc Windows. Đã ghi gói, kỳ tính và giới hạn cứng được xác minh. Mặc định dịch vụ chưa xác minh tắt.

## Luồng và quy tắc

1. Đối chiếu từng tài nguyên với [hồ sơ môi trường](https://github.com/organizelearn/learning-infrastructure/blob/main/docs/environments.md). Hiện số đo, ngày làm mới và lý do khóa.
2. Từ 80% dừng tác vụ phụ, ưu tiên xuất sớm. Từ 95% dừng yêu cầu dùng tài nguyên đó kể cả retry.
3. Chỉ mở lại sau khi chủ kiểm giới hạn, kỳ mới và nhấn tiếp tục. Gửi lại theo cùng ID.

**Dữ liệu và kết quả.** UsageGate lưu trạng thái theo dịch vụ, không có chức năng mua thêm. Không đợi đến M4 mới chặn chi.

**Lỗi và ngoại tuyến.** Không có số đo đáng tin thì giữ khóa. Khi dịch vụ không trả lời, báo chưa xác nhận, dùng bản sao đã có hoặc outbox M2, không báo thành công.

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Có bộ đo giả sát trần, billing tắt | đẩy số đo lên ngưỡng dừng rồi mô phỏng mất số đo | dừng yêu cầu bị ảnh hưởng, giữ hàng đợi, không nâng gói hay tự bật lại |
| Gói đòi kích hoạt thanh toán | thiết lập môi trường | loại gói đó và giữ dịch vụ tắt. |

Đối chiếu [TC-04 và các ca biên](../../quality/test-plan.md).
