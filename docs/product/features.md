# Danh mục năng lực

> Đề xuất · Rà soát 26/12/2026 · Ma trận mục tiêu độc lập với mức triển khai
> Căn cứ từ [PRD](PRD.md) và [bằng chứng nguồn](../current-state.md). Cập nhật khi thay mốc hoặc có năng lực mới.

Cả hai = web trên điện thoại/máy tính và ứng dụng cài Windows. Chế độ offline dành cho máy tin cậy từ M2. Cột AI cho biết có cần để thực hiện hay không. P0 bắt buộc cho MVP, P1 cho kết quả tiếp theo, P2 có thể bỏ. Cột Nền ghi Một phần khi đã chạy trên máy phát triển và còn chờ DB thật, hai thiết bị hoặc chủ nghiệm thu. Xem [kết quả từng story](../engineering/first-release.md).

| Tính năng và đặc tả | Nền | Ưu tiên | Web/Desktop | Offline | AI | Đầu vào → kết quả và quy tắc |
| --- | --- | --- | --- | --- | --- | --- |
| [F-01 Chuyển tiếp](specs/preservation.md) | Một phần | P0 M0 | Quản trị | Không | Không | Bản xuất cũ và ID gốc → bảng ánh xạ, báo cáo lệch, giữ nguyên bản gốc |
| [F-02 Quyền chủ](specs/access.md) | Một phần | P0 M0 | Cả hai | Mở khóa cục bộ M2 | Không | Phiên, ID chủ và thiết bị → quyền đọc ghi, múi giờ và trạng thái tin cậy theo máy |
| [F-03 Xuất và khôi phục](specs/backup.md) | Một phần | P0 M0 | Cả hai tin cậy | Chỉ bản đã xuất | Không | DB cùng mốc với tệp → bản sao, checksum và biên bản phục hồi, loại thông tin xác thực |
| [F-04 Giới hạn chi phí](specs/quota.md) | Một phần | P0 M0 | Cả hai | Giữ việc chờ | Không | Số đo, ngân sách và nhu cầu lô → cảnh báo từ 80%, dừng từ 95% hoặc thiếu số đo |
| [F-05 Nhập Markdown](specs/import.md) | Một phần | P0 M1 | Cả hai online | Không áp dụng | Không | Checkout và commit → diff theo ID, công bố nguyên lô sau khi duyệt |
| [F-06 Kho và tìm kiếm](specs/library.md) | Một phần | P0 M1 | Cả hai | Bài tải sẵn M2 | Không | Tiêu đề, tag và mục tiêu → topic đang hoạt động, bài con và lượt xác nhận sau khi đủ tiên quyết |
| [F-07 Quiz và lịch sử](specs/practice.md) | Một phần | P0 M1 | Cả hai | Chờ chấm M2 | Không | Lựa chọn và revision ghim → điểm, giải thích và một biên nhận cho mỗi attemptId |
| [F-08 Tiếp tục trên Windows](specs/resume.md) | Một phần | P0 M1 | Web → Windows | Dữ liệu cũ có nhãn M2 | Không | Phiên cùng chủ và lịch sử cloud → lượt gần nhất khi mở hoặc lấy lại focus |
| [F-09 Ôn ngoại ngữ](specs/review.md) | Một phần | P0 M2 | Cả hai | Thẻ đã chọn | Không | Thuật ngữ, câu và tự đánh giá → lịch sử riêng từng thẻ, hạn theo ngày địa phương |
| [F-10 Lộ trình riêng](specs/path.md) | Một phần | P0 M2 | Cả hai | Bản nháp | Không | Mẫu hoặc lịch trống, mục tiêu và quỹ phút → bản cá nhân có version, giữ khóa và tiên quyết |
| [F-11 Hôm nay](specs/today.md) | Một phần | P0 M2 | Cả hai | Xem trước | Không | Quỹ phút, khóa, ưu tiên và thẻ đến hạn → diff có lý do, chỉ áp dụng sau xác nhận |
| [F-12 Học offline](specs/offline.md) | Một phần | P0 M2 | Cả hai tin cậy | Có | Không | Gói đã chọn và thao tác cục bộ → biên nhận hoặc xung đột giữ cả hai bản |
| [F-13 Tiến độ](specs/progress.md) | Một phần | P0 M2 | Cả hai | Ảnh chụp có ngày | Không | Mục tiêu và lượt đã chốt → báo cáo từng trục, hiển thị mẫu số và phần chưa có dữ liệu |
| [F-14 Đề cương](specs/next.md) | Một phần | P1 M3 | Cả hai | Đọc bản tải | Không | Nguồn đề cương và trọng số → mapping có phiên bản, tổng trọng số 100% |
| [F-15 Thi thử](specs/next.md) | Một phần | P1 M3 | Cả hai | Chỉ xem lại | Không | Câu tự soạn, thời hạn và lựa chọn → điểm theo phần và lỗi, câu bỏ trống tính sai |
| [F-16 Thực hành](specs/next.md) | Một phần | P1 M3 | Cả hai | Nháp | Không | Check từng bước và loại kỳ thi → mức hoàn thành lab riêng với tín hiệu lý thuyết |
| [F-17 Diễn tập](specs/later.md) | Một phần | P1 M4 | Cả hai | Giữ bản sao | Không | Snapshot, outbox và log ACK → đối soát ID và thời gian khôi phục |
| [F-18 Tự động hóa](specs/later.md) | Một phần | P2 M4 | Windows | Có | Không | Kỳ nhắc và lần sao lưu gần nhất → một thông báo khi mở, không tự xuất |
| [F-19 AI tùy chọn](specs/later.md) | Một phần | P2 M4 | Cả hai | Soạn tay | Tùy chọn | Gợi ý do người dùng chọn → draft, qua kiểm duyệt trước mọi thao tác nhập |
| [F-20 Luyện gõ Anh–Trung](specs/desktop-practice.md) | Một phần | P0 M2 | Cả hai | Gói đã chọn | Không | PracticeSession, PracticeAttempt → Luyện chép, nhớ, nghe, điền và luyện lại lỗi với IME |
| [F-21 Câu và đoạn](specs/desktop-practice.md) | Một phần | P1 M3 | Cả hai | Văn bản có sẵn | Không | PracticeAttempt → Luyện chép, dịch hai chiều, đọc hiểu và bài tập từ theo dữ liệu |
| [F-22 Lịch ôn kế thừa](specs/desktop-practice.md) | Một phần | P1 M3 | Cả hai | Xem lịch đã chốt | Không | ReviewSnapshot → So sánh FSRS và Leitner với lịch thẻ hiện có trước khi chuyển |
| [F-23 Nhập nhanh và ghi chú](specs/desktop-practice.md) | Một phần | P1 M3 | Cả hai | Nháp riêng | Không | Item, Note, LegacyMap → Nhập từ cá nhân và liên kết sổ tay khi AI tắt |
| [F-24 Tùy chọn Windows](specs/desktop-practice.md) | Một phần | P2 M4 | Windows | Tra nội bộ khi bật | Không | Device, PracticeSession → Đánh giá tra nhanh, khay hệ thống, nhắc học và động lực luyện |

Hướng dẫn sử dụng nằm trong mã nguồn ở `lib/guide.ts` và hiện ở `/huong-dan`. Khi đổi tên nút hoặc màn hình, sửa cả bài hướng dẫn. `tests/web.test.ts` báo tên in đậm không còn trên giao diện.

Ưu tiên giữ thư viện cũ đọc được trong quá trình chuyển. Hoàn thiện bộ đọc PDF, video, canvas và kéo thả là ứng viên sau đánh giá M4, phụ thuộc kiểm soát tệp, nhu cầu dùng thật và chi phí. Kết quả mong muốn là mở lại đúng trang hoặc vị trí, chưa đưa vào MVP vì không cần cho học Markdown.
