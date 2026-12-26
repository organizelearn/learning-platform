# Kế hoạch phát triển website và ứng dụng Windows

## Đợt hoàn thiện giao diện học tập

| Luồng | Phạm vi trên platform | Cách nghiệm thu |
| --- | --- | --- |
| Chọn việc hôm nay | Bài tiếp theo, lịch học và hoạt động 7 ngày theo múi giờ tài khoản | Học một bài rồi quay lại. Ngày hiện tại có dấu tích. Học lại cùng bài không tăng số bài riêng biệt. |
| Tìm bài phù hợp | Kết hợp chương trình, lĩnh vực, nhãn, thời lượng tối đa và trạng thái học | Lọc bài chưa học trong 30 phút, mở một bài giữa danh sách và quay lại đúng vị trí. Xóa bộ lọc khôi phục danh sách. |
| Đọc và thực hành | Cỡ chữ 15–23 px, đọc tập trung, giao diện sáng hoặc tối | Đổi cỡ chữ, mở chế độ tập trung, cuộn xuống cuối để làm bài hoặc xác nhận tiến độ. Kiểm tra ở chiều rộng 360 px và cửa sổ desktop. |
| Đồng bộ | Dùng chung máy chủ của web và ứng dụng Windows | So sánh tiến độ ở hai phiên. Bản kiểm trên cùng máy chưa thay thế nghiệm thu trên điện thoại thật qua mạng riêng. |

Kiểm thử liên quan nằm trong `tests/workspace.e2e.ts`, `tests/study.test.ts` và `tests/account/account.e2e.ts`. Lưu ý thời gian của bài là ước tính do người biên soạn đặt. Lịch hoạt động đếm ngày có lượt học, không tính thời gian mở trang.

> Một phần · Rà soát 26/12/2026 · Phần chạy được trên máy của cả 24 story đã có. Chưa mốc nào được nghiệm thu
> Căn cứ từ [roadmap](roadmap.md), [backlog](backlog.md), [mã hiện tại](../current-state.md) và [LearnAndType](../architecture/legacy-desktop.md). Cập nhật khi thay đổi nền tảng, thứ tự phụ thuộc hoặc kết quả nghiệm thu.

**Bản dùng thử đầu tiên đạt M1 khi** người học tắt laptop, mở web trên điện thoại, hoàn thành một bài, nộp quiz rồi mở ứng dụng Windows thấy đúng kết quả. **MVP đạt M2 khi** có thêm ôn thẻ, lập lịch, luyện gõ Anh–Trung, báo cáo và phục hồi lượt offline. Cả hai mốc đều phải hoạt động khi AI tắt.

[Bắt đầu M0–M1](../engineering/first-release.md) · [Phân chia web và Windows](../engineering/web-windows.md) · [Kịch bản bàn giao](../quality/cross-device-acceptance.md)

## Quyết định để bắt đầu

| Phần | Phương án làm việc | Điều kiện xem xét lại |
| --- | --- | --- |
| Website | Tiếp tục Next.js App Router, React và khung giao diện hiện tại. Dùng được trên trình duyệt điện thoại và PC | Đo khả năng đọc, focus, phím và hiệu năng ở màn 360 px trước khi mở rộng giao diện |
| Desktop Windows | M1 thử bản cài PWA cùng origin. M2 thêm gói offline, hàng đợi và IME. Giữ nguyên LearnAndType để đối chiếu | Nếu cần bộ cài EXE ngay, phím toàn cục hoặc khả năng giữ nháp không đạt, chuyển thử nghiệm Electron lên trước khi đóng US-08. Xem [ADR-002](../architecture/decisions/002-windows.md) |
| Danh tính và kết quả | Một chủ Better Auth, hai phiên thiết bị riêng, một PostgreSQL do dịch vụ Next truy cập. Đặt dịch vụ ngoài laptop khi kiểm tra M1 | Chưa chọn nhà cung cấp. Nếu chưa xác minh giới hạn chi phí thì chỉ thử local và ghi M1 chưa đạt xuyên thiết bị thật |
| Nội dung | Git là nguồn. Import theo từng mốc, xem trước và xác nhận. M1 chỉ cần topic và quiz để học, vẫn bảo toàn các loại được hợp đồng v1 hỗ trợ | Dừng nếu cần tự công bố bản nháp, đưa khóa riêng vào client hoặc làm mất phiên bản cũ |
| Cách làm | Hoàn thành từng luồng từ dữ liệu đến màn hình và kiểm thử. Dùng chung logic cho web và Windows, giới hạn công việc đang làm ở một story chính | Chỉ đưa vào dịch vụ riêng khi có yêu cầu đã chứng minh bằng phép thử |

Các quyết định trên là giả định lập kế hoạch. [ADR-001](../architecture/decisions/001-backend.md), [ADR-002](../architecture/decisions/002-windows.md) và [ADR-003](../architecture/decisions/003-content.md) vẫn chờ chủ dự án duyệt. Không cần quyết định nhà cung cấp để bắt đầu kiểm kê, thử logic hoặc dựng giao diện với dữ liệu giả.

## Thứ tự thực hiện

[Kết quả và phần còn thiếu của từng story](../engineering/first-release.md). Việc tiếp theo là của chủ dự án: chọn nơi chạy và khai hạn mức, duyệt nội dung một mốc, rồi thử TC-08 trên điện thoại và máy Windows thật.

Mỗi dòng dùng lại hai task A/B, tiêu chí AC và ca TC cùng số trong [backlog](backlog.md) và [ma trận truy vết](traceability.md). Thứ tự dưới đây là thứ tự làm đề nghị. Các phụ thuộc bắt buộc nằm ở backlog. M và L là độ lớn tương đối, không quy ra số ngày.

| Bước | Story | Mốc | Cỡ | Phần việc và đầu ra quan sát được | Kiểm tra |
| --- | --- | --- | --- | --- | --- |
| 01 | US-01 | M0 | M | Tách phạm vi kiểm tra mã cũ, đọc backup v1 trên bản sao, liệt kê tham chiếu thiếu và thử hủy chuyển | TC-01 |
| 02 | US-02 | M0 | L | Kiểm ID chủ trong dịch vụ và truy vấn, khóa seed lần hai, phân biệt máy riêng và máy lạ | TC-02 |
| 03 | US-03 | M0 | L | Xuất manifest, phục hồi vào đích trống và đối chiếu từng bảng, tệp, lịch ôn | TC-03 |
| 04 | US-04 | M0 | M | Mô phỏng giới hạn chi phí, cảnh báo và chặn gửi. Ghi điều kiện chọn hosting và DB | TC-04 |
| 05 | US-05 | M1 | L | Preview bộ FIFO và một mốc HSK, kiểm ID và quan hệ, áp lô nguyên tử có biên nhận | TC-05 |
| 06 | US-06 | M1 | M | Nối Kho, tìm không dấu, chi tiết bài, xác nhận đã học và mở quiz từ topic | TC-06 |
| 07 | US-07 | M1 | L | Ghim revision, chấm ở server, gửi lại cùng ID và xem lịch sử | TC-07 |
| 08 | US-08 | M1 | L | Cài trên Windows, mở lại khi đã học ở điện thoại, so ID và kết quả qua hai phiên | TC-08 |
| 09 | US-09 | M2 | M | Lật thẻ theo ngữ cảnh, tự đánh giá, xem hạn tiếp theo và sửa lượt | TC-09 |
| 10 | US-10 | M2 | L | Sao chép mẫu thành kế hoạch cá nhân, nối nhiều mục tiêu, đổi ưu tiên và khóa | TC-10 |
| 11 | US-11 | M2 | L | Thay Today rỗng bằng lịch có lý do, thử 90 → 30 phút và hoàn tác | TC-11 |
| 12 | US-12 | M2 | L | Tải bài chọn lọc, giữ thao tác qua khởi động lại, hòa giải hai lịch cùng gốc | TC-12 |
| 13 | US-20 | M2 | L | Luyện chép, nhớ, nghe, điền, gõ Hán tự và luyện lỗi trên cả hai thiết bị | TC-20 |
| 14 | US-13 | M2 | M | Đối soát độ phủ, nhớ, quiz và phần chưa có dữ liệu. Chạy trọn vòng học khi AI tắt | TC-13 |
| 15 | US-14 | M3 | L | Quản lý đề cương và mapping phiên bản cho nhiều chứng chỉ | TC-14 |
| 16 | US-21 | M3 | L | Nối hai nhánh IELTS, đọc và dịch HSK, giữ lịch sử từng câu | TC-21 |
| 17 | US-15 | M3 | L | Thi thử có giờ kết thúc, chấm theo đề và phân loại lỗi | TC-15 |
| 18 | US-16 | M3 | M | Lab có checklist, phân biệt kết quả lý thuyết và thực hành | TC-16 |
| 19 | US-22 | M3 | L | So sánh hạn FSRS và Leitner với snapshot cũ, cho chọn hoặc hủy | TC-22 |
| 20 | US-23 | M3 | M | Dán CSV và ghi chú riêng theo nghĩa, mở lại câu gốc | TC-23 |
| 21 | US-17 | M4 | L | Diễn tập khôi phục với client cũ và hàng đợi bị ngắt, đo thời gian và sai lệch | TC-17 |
| 22 | US-18 | M4 | M | Tùy chọn nhắc sao lưu khi mở Windows | TC-18 |
| 23 | US-24 | M4 | L | Tùy chọn tra nhanh, khay và trò chơi, kiểm tắt riêng từng quyền | TC-24 |
| 24 | US-19 | M4 | M | Tùy chọn duyệt nháp AI. Bỏ nếu làm tăng chi phí | TC-19 |

US-20 được làm trước US-13 để thử báo cáo với kết quả gõ thực tế. Cả hai đều có thể bắt đầu sau US-12. US-21 đi trước US-15 để kiểm bộ câu và phiên bản trước khi thêm đồng hồ. Đây là lựa chọn thứ tự, không tạo thêm điều kiện phụ thuộc cho story.

## Phạm vi từng lần bàn giao

| Lần giao | Việc phải chứng minh | Nếu thiếu thời gian |
| --- | --- | --- |
| M0 · 4 story | Có bằng chứng từ chối sai chủ, phục hồi và khóa chi phí. Phân biệt chứng minh bằng dữ liệu giả với kiểm chứng trên bản xuất thật | Hoãn giao diện quản trị. Chưa chuyển dữ liệu thật nếu thiếu đối soát |
| M1 · 4 story | Điện thoại và bản Windows cài được sử dụng độc lập, không nhân đôi lượt hoặc lộ đáp án trước nộp | Hoãn media, canvas, Git tự động, tìm kiếm gần đúng. Giữ luồng nhập thủ công |
| M2 · 6 story | Hoàn thành trọn chu trình học, offline và xử lý xung đột trên máy riêng. Máy lạ không lưu nội dung | Hoãn giọng nâng cao, heatmap và thuật toán mới. Giữ luyện ngoại ngữ có phương án khi thiếu giọng |
| M3 · 6 story | Đề thi, lab, bài đọc, ghi chú và lịch ôn giữ đúng nguồn, phiên bản và quyền | Chia theo từng kỳ thi. Bắt đầu với dữ liệu đã kiểm, không quy đổi điểm giữa các kỳ thi |
| M4 · 4 story | TC-17 bắt buộc. Chỉ nghiệm thu TC-18, TC-24, TC-19 khi chọn bật tính năng tương ứng | Bỏ cả ba tùy chọn nếu chưa tạo giá trị |

## Cách theo dõi cho một người

- Bắt đầu từ US-01. Chia story L thành các thay đổi hẹp theo [kế hoạch kỹ thuật](../engineering/first-release.md). Chốt đầu vào, đường quay lại và ca thử trước khi thay đổi schema.
- Với mỗi thay đổi, lưu mã story, commit app và nội dung tương ứng, trạng thái chưa làm/đang làm/bị chặn/đạt, kết quả từng thiết bị và bằng chứng đã ẩn thông tin cá nhân. Thất bại ở một thiết bị thì mở lại story liên quan.
- Trước mỗi mốc, chạy lại các ca bắt buộc từ mốc trước, kiểm khôi phục và đọc [quy trình phát hành](../engineering/deployment.md). Chỉ đánh dấu đạt khi có bằng chứng chạy. Tài liệu này không xác nhận phát hành.
- Sau M1, dùng thời gian thực tế của các story đã hoàn thành và thời gian có thể dành cho dự án để dự báo M2. Chưa có căn cứ đưa ra ngày hoàn thành.

## Trách nhiệm liên repo

`learning-platform` giữ mã, migration và kiểm thử. `kowledge-base` giữ [hợp đồng duy nhất](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md), [bài học](https://github.com/organizelearn/kowledge-base/blob/main/docs/language-library.md) và phê duyệt nội dung. `learning-infrastructure` giữ [đánh giá môi trường](https://github.com/organizelearn/learning-infrastructure/blob/main/docs/environments.md) và bằng chứng chi phí. [Roadmap](roadmap.md) vẫn là nơi duy nhất quyết định phạm vi các mốc.
