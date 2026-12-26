# Phân chia website và ứng dụng Windows

> Đề xuất · Rà soát 26/12/2026 · Trách nhiệm theo thiết bị và tương tác đích
> Căn cứ từ [luồng](../product/user-flows.md) và [desktop](../product/specs/desktop-practice.md). Cập nhật khi thay mô hình máy trạm hoặc phạm vi M1–M2.

| Luồng | Web trên điện thoại | Windows cài đặt | Phần chung |
| --- | --- | --- | --- |
| Hôm nay | Hành động học tiếp ngay đầu màn hình | Điều hướng cố định, mở lại bài gần nhất | Lần đọc mới nhất và lịch sử đã xác nhận |
| Kho | Lọc chương trình, tìm tiêu đề, chạm chọn | Thanh tìm nhanh và danh sách rộng theo mốc | Cùng ID bài, revision, bộ lọc và nguồn |
| Bài học | Một cột, có nút quay lại và xác nhận | Đọc cạnh phần luyện khi đủ rộng | Chỉ công khai nội dung đã lọc, không gửi lời giải trước lượt |
| Quiz | Chọn đáp án bằng chạm, chống gửi lặp | Bàn phím và focus rõ, đọc kết quả sau nộp | Client giữ ID trước khi gửi. Server chấm và trả biên nhận |
| Ôn và gõ M2 | Nút thao tác ở vùng chạm được, tránh bàn phím che | IME Trung, phím tắt, chuyển nhanh qua lỗi | Quy tắc chuẩn hóa, hàng đợi, báo cáo tách tự chấm và kết quả gõ |
| Mất mạng M2 | Máy lạ không lưu bản riêng | Máy tin cậy cho tải gói, khóa khi rời máy | Không tự gửi khi chưa xác minh lại chủ, không ghi đè lịch khác phiên bản |

**Ranh giới mã**. Logic thuần dùng chung cho kiểm tra đầu vào và tính kết quả. Chỉ server được giữ đáp án chưa công bố, Prisma và bí mật xác thực. Manifest và icon dùng chung. Bản Windows M1 phải mở trong cửa sổ riêng. Nếu cần Electron, chỉ thay lớp tích hợp hệ điều hành, không sao chép toàn bộ backend.

**Ranh giới trạng thái**. Tải lại khi mở hoặc lấy lại focus. Hiển thị rõ dữ liệu mẫu và dữ liệu đã đồng bộ. Phân biệt lượt chưa xác nhận, đã nhận, lỗi cần sửa và phiên hết hạn. Không báo lưu thành công chỉ vì người học vừa nhấn nút. Đối chiếu [ca thử xuyên thiết bị](../quality/cross-device-acceptance.md).
