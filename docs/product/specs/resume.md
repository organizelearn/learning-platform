# F-08 · Tiếp tục trên Windows

> Một phần · Rà soát 26/12/2026 · M1 · P0 · Web → Windows · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-08](../PRD.md), [US-08](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-08.

**Vấn đề.** Học từ điện thoại không thể phụ thuộc máy cá nhân đang bật. Là chủ tài khoản, tôi muốn học trên điện thoại khi Windows tắt.

**Điều kiện trước.** Dịch vụ thử cloud tách biệt, kết nối độc lập, hai phiên cùng ID chủ, [ADR Windows](../../architecture/decisions/002-windows.md) chờ duyệt.

## Luồng và quy tắc

1. Cài bản thử trên Windows, đăng nhập, đóng ứng dụng và tắt máy. Trên điện thoại đăng nhập và hoàn thành quiz.
2. Sau ACK, mở Windows, xác thực nếu cần. Khi mở, lấy lại focus hoặc bấm Làm mới, tải lịch sử gần nhất từ server.
3. Từ Hôm nay mở lượt gần nhất, xem đúng nội dung bản ghim, thời gian theo múi giờ chủ và đường dẫn tiếp tục.

**Dữ liệu và kết quả.** Chỉ cập nhật lần đồng bộ trên Device sau đọc thành công. Không tạo attempt khi mở lại.

**Lỗi và ngoại tuyến.** Không có lượt thì dẫn tới Kho. M1 mất mạng hiện thử lại. M2 có bản cache thì nêu thời điểm đồng bộ và số chờ. Không đồng bộ khi máy tắt.

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Windows tắt, điện thoại dùng mạng riêng | nộp một quiz thành công trên web rồi mở desktop cùng chủ | thấy cùng attemptId, điểm và version sau lần tải thành công đầu tiên |
| Đổi sang phiên không phải chủ | mở màn hình gần đây | không trả lịch sử từ DB hay bản lưu máy. |

Đối chiếu [TC-08 và các ca biên](../../quality/test-plan.md).
