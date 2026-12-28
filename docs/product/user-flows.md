# Hành trình web và Windows

> Đề xuất · Rà soát 28/12/2026 · Điều hướng và phản hồi trên hai thiết bị
> Căn cứ từ [danh mục](features.md), [NAV](../../lib/nav.ts) và [hiện trạng](../current-state.md). Cập nhật khi thay màn hình, hành động hoặc trạng thái đồng bộ.

## Bản đồ màn hình đích

Từ Kho hoặc Hôm nay, chọn [Luyện gõ](specs/desktop-practice.md), đặt ngôn ngữ, chọn chế độ và quay lại nhóm lỗi sau phiên. Người dùng vẫn học bằng văn bản khi máy thiếu giọng đọc.

```mermaid
flowchart TD
  Login["Đăng nhập"] --> Today["Hôm nay"]
  Today --> Library["Kho và tìm kiếm"]
  Library --> Import["Xem trước nhập"]
  Import --> Library
  Library --> Topic["Bài và liên kết"]
  Topic --> Session["Đọc, lật thẻ, quiz"]
  Session --> Typing["Gõ Anh hoặc Trung"]
  Typing --> Mistakes["Sửa lỗi và luyện lại"]
  Mistakes --> Result["Kết quả và lịch sử"]
  Session --> Result
  Result --> Report["Tiến độ theo mục tiêu"]
  Report --> Plan["Lộ trình và ngày thi"]
  Plan --> Diff["Xem trước và hoàn tác"]
  Diff --> Today
  Today --> Settings["Cài đặt và dữ liệu"]
  Settings --> Sync["Hàng đợi và xung đột"]
  Settings --> Export["Thiết bị và xuất bản sao"]
  Topic --> Exam["Lab và thi thử M3"]
```

Giữ thanh dưới cho điện thoại, sidebar và phím Tab trên Windows. Đặt Kho, Hôm nay và Học tiếp ở cấp đầu, giữ các mục thư viện cũ trong menu. Các nhãn trên là đích UX. Phần đang chạy trên web nằm ở mục dưới.

## Luồng học đang chạy trên web

```mermaid
flowchart LR
  Today["Hôm nay"] -->|"Bắt đầu hoặc Tiếp tục phiên"| Run["Ôn thẻ → Sửa lỗi → Bài mới"]
  Run -->|"Rời trang, F5, Back"| Today
  Run --> Done["Tổng kết"]
  Done --> Again["Luyện lại mục sai"]
  Done --> More["Học thêm"]
  Done --> Typing["Luyện gõ theo chủ đề"]
  Library["Kho bài học"] --> Read["Đọc → Luyện → Bài tiếp"]
  Read -->|"Quay lại"| Library
```

| Tình huống | Kết quả |
| --- | --- |
| Rời phiên hôm nay giữa chừng | Hôm nay hiện **Tiếp tục phiên** cùng số bước. Thẻ và câu đã trả lời không hỏi lại |
| F5 khi đang gõ theo chủ đề | Mở lại chủ đề, có nút **Làm tiếp phiên dở** |
| Back khi đang luyện | Về màn hình đã mở phiên, không thoát khỏi mục đang đứng |
| F5 hoặc Back ở Kho bài học | Giữ bộ lọc và số trang. Từ khóa không nằm trong địa chỉ |
| Đăng xuất, khóa máy hoặc sang ngày khác | Phiên đang giữ bị bỏ |

## Hành trình đích

1. **Lần đầu trên web.** Chọn máy lạ mặc định, đăng nhập, đặt múi giờ. Khi chưa có bài, vào Kho → Nhập → xem trước, mở lỗi theo tệp hoặc xác nhận. Chọn topic, đọc, đánh dấu xong. Trả lời quiz và đợi biên nhận. Mở lịch sử từ kết quả.
2. **Tiếp tục trên Windows.** Cài trên máy riêng, đăng nhập cùng chủ. Khi mở, hiện lần thành công gần nhất, nạp lại từ cloud, chọn đúng lượt và lật thẻ. Để đi xa, chọn gói offline, kiểm dung lượng và thử mở trước khi rời mạng.
3. **Đổi kế hoạch.** Từ báo cáo, chọn mẫu hoặc lịch trống, nối mục tiêu, khóa bài, giảm phút. So sánh giữ/hoãn và lý do. Hủy để giữ nguyên, xác nhận để tạo phiên bản hoặc hoàn tác. Ngày thi chỉnh riêng.
4. **Nối mạng.** Kiểm người dùng rồi gửi lượt chờ. Nếu có hai lịch cùng gốc, mở hai bản cạnh nhau, chọn từng bước và xác nhận. Không rời màn hình bằng cách tự coi là đã giải quyết.
5. **Rời thiết bị.** Trên máy tin cậy kiểm số chờ, đồng bộ hoặc xuất nháp được bảo vệ. Nếu vẫn thoát, khóa dữ liệu chưa gửi theo chủ. Máy lạ xóa nội dung phiên và về đăng nhập.

| Tình trạng | Phản hồi và đường phục hồi |
| --- | --- |
| Đang nạp hoặc đang gửi | Skeleton có nhãn, khóa nút nộp trùng, giữ lựa chọn và ID. Chưa hiện điểm đến khi có ACK |
| Rỗng | Chưa nhập thì dẫn tới nhập. Chưa có thẻ đến hạn thì cho học tự chọn. Không có điểm thì hiện thiếu dữ liệu |
| Lỗi tệp hoặc lỗi ghi | Gắn lỗi theo trường, di chuyển focus tới lỗi đầu, giữ bản đã công bố. Thử lại với ID cũ |
| Offline | Phân biệt Đã lưu trên máy và Đã đồng bộ. Chỉ cho thao tác có gói tin cậy. Hiện số chờ và lần thành công |
| Hết phiên hoặc quota | Ngừng gửi, không xóa nháp. Xác thực lại đúng chủ hoặc theo [runbook](../operations/runbook.md) |
| Bản cũ | Không tự thay cache có việc chờ. Xem thay đổi và phục hồi từ snapshot nếu cần |
