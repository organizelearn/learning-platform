# F-02 · Quyền chủ

> Một phần · Rà soát 26/12/2026 · M0 · P0 · Cả hai · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-02](../PRD.md), [US-02](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-02.

**Vấn đề.** Phiên hợp lệ chưa bảo đảm là chủ của kho một người. Là chủ tài khoản, tôi muốn đăng nhập mà dữ liệu chỉ thuộc về mình.

**Điều kiện trước.** Đã xác định ID chủ qua đối soát, thiết bị mặc định lạ.

## Luồng và quy tắc

1. Nhập email và mật khẩu. Trả lỗi chung nếu thất bại, khi bị giới hạn cho biết lúc thử lại.
2. Dịch vụ kiểm phiên, chủ, thu hồi và quyền thao tác trước truy vấn. Chọn tin cậy chỉ trên máy riêng sau xác thực lại.
3. Đặt múi giờ IANA và tùy chọn học. Từ danh sách thiết bị có thể đăng xuất hoặc thu hồi từng phiên.

**Dữ liệu và kết quả.** Session và Device theo chủ, Settings có timezone và version. Tin cậy chỉ áp dụng máy hiện tại, không sao chép từ cloud.

**Lỗi và ngoại tuyến.** Thiếu ID chủ thì đóng truy cập. Offline không đăng nhập mới. Từ M2 chỉ mở gói đã cho phép theo [quy tắc phiên](../../architecture/security.md).

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Có phiên chủ, khách, tài khoản khác và phiên vừa thu hồi | gọi đọc, ghi, xuất và xin URL trực tiếp qua dịch vụ | chỉ chủ còn hiệu lực được phép, máy lạ không lưu bài sau thoát |
| Phiên bị thu hồi | ứng dụng kết nối lại | khóa gói trước khi đọc và không tự gửi outbox. |

Đối chiếu [TC-02 và các ca biên](../../quality/test-plan.md).
