# PRD · Học tiếp và tự điều phối

> Đề xuất · Rà soát 26/12/2026 · Một người vừa học vừa vận hành, web mobile và Windows cá nhân
> Căn cứ từ [hiện trạng](../current-state.md) và mục tiêu Master Prompt. Cập nhật khi thay đổi đối tượng, giá trị hoặc cổng nghiệm thu.

## Vấn đề và giá trị

Tôi có ít thời gian, tài liệu phân tán và muốn dùng lại công sức học tiếng Anh. Đọc xong một trang chưa chứng minh tôi nhớ hay làm được. Khi chỉ có điện thoại, tôi cần học mà không bật laptop. Khi lịch đổi, tôi cần biết buổi nào bị hoãn và tự quyết định. Giá trị kiểm chứng được là giữ một lịch sử liên tục, chọn được việc tiếp theo và giải thích được kết quả từng mục tiêu.

| Mục tiêu | Tình huống và chỉ số chấp nhận đề xuất |
| --- | --- |
| OBJ-01 Bảo toàn | Trước khi dùng thật, 100% dòng và tệp trong manifest đối soát được hoặc dừng chuyển. 0 truy cập sai chủ thành công, 0 chi phí bổ sung |
| OBJ-02 Liên tục | Với desktop tắt, 1 lượt được xác nhận trên web cho đúng 1 bản ghi đọc lại trên Windows. Nhập lại cùng lô tạo 0 revision mới |
| OBJ-03 Tự chủ | Đủ 1 chu trình M2 khi AI tắt, 0 bài khóa bị thay đổi ngoài ý muốn, 0 lượt nhân đôi sau nối mạng |
| OBJ-04 Năng lực | Mỗi mục tiêu có mẫu số theo phiên bản. 100% điểm thi thử truy được về câu và đề, phân biệt lab tự khai |
| OBJ-05 Bền vững | Diễn tập phục hồi khớp 100% ID đã ghi và hàng đợi còn giữ được, ghi thời gian và điểm mất dữ liệu thực tế |

Đo bằng bộ giả trong [test-plan](../quality/test-plan.md), chênh lệch manifest và nhật ký cục bộ tối thiểu mỗi bản ứng viên. Khi dùng thật, tự xem hàng tuần số ngày mở Today và hoàn thành ít nhất một bài trên số ngày có lịch, số bài hoãn theo lý do. Chưa có baseline, không tự đặt cam kết hiệu quả học.

## Phạm vi

M0–M2 là MVP. M1 chứng minh đọc và ghi xuyên thiết bị. M2 thêm [luyện gõ Anh–Trung](specs/desktop-practice.md), ôn, tự xếp lịch, offline có chọn lọc và báo cáo cơ bản. M3 là Next cho chứng chỉ. M4 là Later cho diễn tập mở rộng và tùy chọn. Bảo vệ và khôi phục tối thiểu bắt buộc ở M0. Không mở đăng ký công cộng, không đa tenant, không viết lại thư viện, không phát triển app native điện thoại, không lưu bản chính thứ hai, không tự thanh toán hay cam kết đậu. Chưa thay thế ứng dụng cũ.

| ID | Yêu cầu chức năng | Ưu tiên | Mốc |
| --- | --- | --- | --- |
| FR-01 | Kiểm kê nguồn cũ và giữ đường quay lại | P0 | M0 |
| FR-02 | Chỉ đúng chủ được đọc ghi, tùy chọn tin cậy theo thiết bị | P0 | M0 |
| FR-03 | Xuất dữ liệu mở và chứng minh có thể phục hồi | P0 | M0 |
| FR-04 | Ngắt dịch vụ trước chi phí ngoài kế hoạch | P0 | M0 |
| FR-05 | Nhập có xem trước, lặp an toàn và giữ phiên bản | P0 | M1 |
| FR-06 | Tìm chủ đề, xem bài liên quan và ghi hoàn thành | P0 | M1 |
| FR-07 | Chấm câu xác định và ghi đúng một lần cho mỗi attemptId | P0 | M1 |
| FR-08 | Đọc lại lượt đã lưu từ desktop khi laptop vừa mở | P0 | M1 |
| FR-09 | Học từ trong ngữ cảnh, tự đánh giá và lập hạn ôn | P0 | M2 |
| FR-10 | Tạo, sửa thứ tự, ưu tiên, thời gian và khóa theo mục tiêu | P0 | M2 |
| FR-11 | Lập lịch theo phút, giải thích, xem trước và hoàn tác | P0 | M2 |
| FR-12 | Giữ lượt chưa gửi và hòa giải hai lịch cùng nguồn | P0 | M2 |
| FR-13 | Tách độ phủ, ghi nhớ, thực hành và thi thử khi AI tắt | P0 | M2 |
| FR-14 | Quản lý nhiều chứng chỉ và phiên bản đề cương có trọng số | P1 | M3 |
| FR-15 | Chấm thi thử, phân loại lỗi và xem lại theo phần | P1 | M3 |
| FR-16 | Theo dõi lab và tín hiệu sẵn sàng theo loại thi | P1 | M3 |
| FR-17 | Khôi phục sau lỗi đồng bộ, cạn quota hoặc nâng phiên bản | P1 | M4 |
| FR-18 | Nhắc sao lưu trên Windows khi máy hoạt động | P2 | M4 |
| FR-19 | Soạn nháp có người duyệt trong phạm vi cho phép | P2 | M4 |
| FR-20 | Luyện chép, nhớ, nghe, điền và luyện lại lỗi với IME | P0 | M2 |
| FR-21 | Luyện chép, dịch hai chiều, đọc hiểu và bài tập từ theo dữ liệu | P1 | M3 |
| FR-22 | So sánh FSRS và Leitner với lịch thẻ hiện có trước khi chuyển | P1 | M3 |
| FR-23 | Nhập từ cá nhân và liên kết sổ tay khi AI tắt | P1 | M3 |
| FR-24 | Đánh giá tra nhanh, khay hệ thống, nhắc học và động lực luyện | P2 | M4 |

## Yêu cầu phi chức năng và kiểm chứng

- NFR-01. Phiên hợp lệ đúng chủ tại mọi điểm đọc ghi và tải tệp. Trên máy lạ, đăng xuất rồi Back hoặc mở lại không thấy bài. TC-02.
- NFR-02. Một thao tác chỉ có một hiệu ứng dù timeout, lỗi lô hoặc mở lại hai lần. Không xóa lịch sử khi nâng nội dung. TC-05, TC-07, TC-12.
- NFR-03. Thao tác chính ở chiều rộng 360 px không cuộn ngang, dùng bàn phím được, có focus và thông báo lỗi bằng chữ. Đo thử 20 lần tìm trên 100 bài giả khi dịch vụ ấm, mục tiêu p95 dưới 2 giây, ghi riêng lần khởi động lạnh. TC-06, TC-08.
- NFR-04. Độc lập laptop và AI, không tự phát sinh phí. Có thể phục hồi sang DB trống. TC-03, TC-04, TC-08, TC-13.
- NFR-05. Lưu thời gian UTC, hiển thị theo múi giờ người học, kết quả lập lịch lặp lại được từ cùng dữ liệu. TC-09, TC-11.

Câu hỏi mở gồm phiên bản gói đang dùng trong LearnAndType, lựa chọn Windows, dịch vụ có giới hạn cứng, mức chấp nhận mất dữ liệu và tiêu chí từng kỳ thi. Xem [quyết định cần chốt](../delivery/risks.md) và [truy vết](../delivery/traceability.md).
