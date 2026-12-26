# Backlog cho một người phát triển

> Đề xuất · Rà soát 26/12/2026 · Chưa đóng story vì chờ chủ nghiệm thu. Đối chiếu [kết quả từng story](../engineering/first-release.md) và [thứ tự phát triển](development-plan.md)
> Căn cứ từ [roadmap](roadmap.md) và [PRD](../product/PRD.md). Cập nhật khi thay phạm vi, hoàn thành story hoặc ước lượng lại.

P = learning-platform, K = kowledge-base, I = learning-infrastructure. S là một điều chỉnh khu trú, M là một luồng có test, L cần phối hợp nhiều lớp hoặc repo. Ước lượng story gồm cả task và kiểm thử, giả định một người quen TypeScript và SQL, có môi trường giả, chưa biết dữ liệu cũ. Tách L theo hai task trước khi lên lịch. Không suy ra ngày hay vận tốc. Các US phụ thuộc dùng số của US. Mọi story là góc nhìn chủ tài khoản.

## EP-01 · Bảo toàn

### US-01 · Chuyển tiếp

M0 · P0 · M · P I · Không có phụ thuộc · [F-01](../product/specs/preservation.md)

Là chủ tài khoản, tôi cần học tiếp trong app cũ khi thử bản mới.

- T-01A. Lập danh mục bản xuất, phiên bản, số dòng và tệp.
- T-01B. Lập bảng ID cũ → mới, thử hủy chuyển đổi trên bản sao.
- AC-01 / TC-01. Với điều kiện có kho giả gồm 2 thẻ đồng âm khác nghĩa và 3 lượt, khi nhập thử hai lần rồi tắt tính năng thì giữ 2 thẻ, 3 lượt, số dòng gốc không đổi, mở lại được bản cũ.

### US-02 · Quyền chủ

M0 · P0 · L · P I · Phụ thuộc 01 · [F-02](../product/specs/access.md)

Là chủ tài khoản, tôi muốn đăng nhập mà dữ liệu chỉ thuộc về mình.

- T-02A. Ràng buộc ID chủ ở dịch vụ, DAL và seed.
- T-02B. Phân loại phiên, thu hồi và dọn cache máy lạ.
- AC-02 / TC-02. Với điều kiện có phiên chủ, khách, tài khoản khác và phiên vừa thu hồi, khi gọi đọc, ghi, xuất và xin URL trực tiếp qua dịch vụ thì chỉ chủ còn hiệu lực được phép, máy lạ không lưu bài sau thoát.

### US-03 · Xuất và khôi phục

M0 · P0 · L · P I · Phụ thuộc 02 · [F-03](../product/specs/backup.md)

Là chủ tài khoản, tôi muốn lấy lại thư viện và tiến độ khi đổi dịch vụ.

- T-03A. Thiết kế export có manifest, lọc thông tin xác thực.
- T-03B. Phục hồi trên DB thử, kiểm số dòng, tệp và quan hệ.
- AC-03 / TC-03. Với điều kiện có bộ giả gồm ghi chú, thẻ, tệp và mục xóa mềm, khi xuất, phục hồi vào DB trống và thử bản thiếu tệp thì khớp toàn bộ bản lành, chặn chuyển sang bản thiếu và không rò session.

### US-04 · Giới hạn chi phí

M0 · P0 · M · I P · Phụ thuộc 03 · [F-04](../product/specs/quota.md)

Là chủ tài khoản, tôi muốn biết khi nào cần dừng đồng bộ để tránh phát sinh phí.

- T-04A. Xác minh gói và vùng đệm cho từng tài nguyên.
- T-04B. Mô phỏng cạn quota, tắt tác vụ phụ và khóa gửi.
- AC-04 / TC-04. Với điều kiện có bộ đo giả sát trần, billing tắt, khi đẩy số đo lên ngưỡng dừng rồi mô phỏng mất số đo thì dừng yêu cầu bị ảnh hưởng, giữ hàng đợi, không nâng gói hay tự bật lại.

## EP-02 · Học xuyên thiết bị

### US-05 · Nhập Markdown

M1 · P0 · L · K P · Phụ thuộc 04 · [F-05](../product/specs/import.md)

Là chủ tài khoản, tôi muốn sửa bài trên Git mà không mất lịch sử.

- T-05A. Đóng băng fixture v1 và bảng lỗi.
- T-05B. Viết parser, kiểm đồ thị và giao dịch xác nhận theo snapshot.
- AC-05 / TC-05. Với điều kiện có bộ thử 5 file và catalog trống, khi nhập hai lần, đổi tên không sửa bytes rồi thêm từng lỗi thì lần đầu 5 mới, sau đó 0 mới, lỗi không đổi catalog đã duyệt.

### US-06 · Kho và tìm kiếm

M1 · P0 · M · P K · Phụ thuộc 05 · [F-06](../product/specs/library.md)

Là chủ tài khoản, tôi muốn tìm lại bài kể cả khi gõ không dấu.

- T-06A. Lập chỉ mục tiêu đề và tag cho bản hiện hành.
- T-06B. Nối danh sách, chi tiết, bài con và xác nhận học.
- AC-06 / TC-06. Với điều kiện có bài Hàng đợi FIFO đã nhập và bản cũ đã ẩn, khi tìm hang doi, mở thẻ liên quan rồi xác nhận học topic thì trả đúng một topic hoạt động, đúng liên kết và một lượt hoàn thành.

### US-07 · Quiz và lịch sử

M1 · P0 · L · P K · Phụ thuộc 05 · [F-07](../product/specs/practice.md)

Là chủ tài khoản, tôi muốn xem lại đáp án và điểm kể cả sau khi mất phản hồi.

- T-07A. Tạo Attempt bất biến, khóa duy nhất và so payload.
- T-07B. Chấm theo revision, ghi giao dịch và đọc lịch sử.
- AC-07 / TC-07. Với điều kiện quiz v1 có đáp án A và phản hồi đầu bị mất, khi gửi lại cùng ID và A rồi dùng lại ID với B thì trả cùng kết quả đúng, từ chối B với ID cũ, chỉ một dòng.

### US-08 · Tiếp tục trên Windows

M1 · P0 · L · P I · Phụ thuộc 06,07 · [F-08](../product/specs/resume.md)

Là chủ tài khoản, tôi muốn học trên điện thoại khi Windows tắt.

- T-08A. Dựng ứng dụng cài Windows cùng origin và phiên chủ.
- T-08B. Tải lại lịch sử khi mở và khi quay về ứng dụng.
- AC-08 / TC-08. Với điều kiện Windows tắt, điện thoại dùng mạng riêng, khi nộp một quiz thành công trên web rồi mở desktop cùng chủ thì thấy cùng attemptId, điểm và version sau lần tải thành công đầu tiên.

## EP-03 · Tự điều phối

### US-09 · Ôn ngoại ngữ

M2 · P0 · M · P K · Phụ thuộc 08 · [F-09](../product/specs/review.md)

Là chủ tài khoản, tôi muốn nhớ từ bằng câu ví dụ và xem lần ôn tiếp.

- T-09A. Nối thẻ, lật nghĩa và hai mức tự đánh giá.
- T-09B. Tính lại hạn từ log, kiểm tra ranh giới ngày.
- AC-09 / TC-09. Với điều kiện thẻ mới có câu chứa enqueue, khi chọn Nhớ ngày 1, Nhớ ngày 2 rồi Quên ngày 5 thì hạn tương ứng ngày 2, 5, 6 và còn đủ ba lần tự đánh giá.

### US-10 · Lộ trình riêng

M2 · P0 · L · P K · Phụ thuộc 08 · [F-10](../product/specs/path.md)

Là chủ tài khoản, tôi muốn tự quyết định học gì và ngày thi của mình.

- T-10A. Sao chép mẫu hoặc tạo lịch trống và ánh xạ mục tiêu.
- T-10B. Kiểm tiên quyết, khóa, ngày thi và lưu revision có điều kiện.
- AC-10 / TC-10. Với điều kiện có mẫu và hai mục tiêu dùng chung một topic, khi sao chép, đổi ưu tiên, khóa bài rồi thử đảo tiên quyết thì giữ một bài dùng chung, chặn thứ tự sai, mẫu gốc không đổi.

### US-11 · Hôm nay

M2 · P0 · L · P · Phụ thuộc 09,10 · [F-11](../product/specs/today.md)

Là chủ tài khoản, tôi muốn rút ngắn buổi học mà vẫn giữ bài đã khóa.

- T-11A. Viết hàm xếp lịch thuần và lý do hoãn.
- T-11B. Nối TodayPage với diff, xác nhận và undo theo version.
- AC-11 / TC-11. Với điều kiện có lịch 90 phút với khóa 20 phút, ôn 10 phút và hai bài 30 phút, khi giảm còn 30 rồi hoàn tác, thử thêm khóa vượt 30 thì giữ khóa và ôn, giải thích hai bài hoãn, khôi phục 90, cảnh báo vượt mà không đổi ngày thi.

### US-12 · Học offline

M2 · P0 · L · P · Phụ thuộc 11 · [F-12](../product/specs/offline.md)

Là chủ tài khoản, tôi muốn học mất mạng và không bị ghi đè lịch.

- T-12A. Lưu gói đã chọn và outbox theo chủ, clientOpId.
- T-12B. Đồng bộ lại, giữ hai bản và xác nhận hợp nhất.
- AC-12 / TC-12. Với điều kiện hai máy có lịch v4, một máy offline, khi máy online lưu v5, máy kia sửa v4 và nộp quiz rồi kết nối lại hai lần thì giữ v5 lẫn bản nháp, chỉ một lượt quiz, chọn hợp nhất sinh v6.

### US-13 · Tiến độ

M2 · P0 · M · P K · Phụ thuộc 12 · [F-13](../product/specs/progress.md)

Là chủ tài khoản, tôi muốn biết cần học gì tiếp từ bằng chứng riêng từng mục tiêu.

- T-13A. Tạo phép tổng hợp lọc theo mục tiêu và version.
- T-13B. Nối báo cáo, chỉ rõ mẫu số, thời điểm và thiếu dữ liệu.
- AC-13 / TC-13. Với điều kiện AI và khóa API đều vắng, có 2 topic, 1 đã học, khi nhập, học, ôn nhớ 2 trên 3 lần, làm quiz, sửa lịch và xem báo cáo thì phủ 1/2, nhớ 2/3, hiện kết quả quiz riêng, lab và thi chưa có dữ liệu, không gọi AI.

## EP-04 · Chứng chỉ

### US-14 · Đề cương

M3 · P1 · L · P K · Phụ thuộc 13 · [F-14](../product/specs/next.md)

Là chủ tài khoản, tôi muốn biết phần kiến thức còn thiếu cho từng kỳ thi.

- T-14A. Tạo Blueprint và phần thi có trọng số.
- T-14B. So diff phiên bản và duyệt mapping chủ đề.
- AC-14 / TC-14. Với điều kiện hai đề cương dùng chung một bài, khi thêm bản mới và sửa trọng số thì giữ bản cũ, tổng trọng số bản mới bằng 100%, tính riêng hai mục tiêu.

### US-15 · Thi thử

M3 · P1 · L · P K · Phụ thuộc 14 · [F-15](../product/specs/next.md)

Là chủ tài khoản, tôi muốn luyện có giới hạn thời gian bằng câu tự soạn.

- T-15A. Ghim bộ câu và đồng hồ phiên thi.
- T-15B. Chấm từng phần, ghi ErrorLog và mở bài khắc phục.
- AC-15 / TC-15. Với điều kiện đề 4 câu đồng trọng số, 2 đúng, 1 sai, 1 trống, khi hết giờ và nộp lại thì một điểm 50%, hai mục cần xem, sửa phân loại không sửa điểm.

### US-16 · Thực hành

M3 · P1 · M · P K · Phụ thuộc 14,15 · [F-16](../product/specs/next.md)

Là chủ tài khoản, tôi muốn thấy kỹ năng nào chưa tự làm được.

- T-16A. Ghi checklist và bằng chứng lab.
- T-16B. Tách tiêu chí thi lý thuyết, thực hành và hỗn hợp.
- AC-16 / TC-16. Với điều kiện lab có hai check và một chưa đạt, khi xem báo cáo thi hỗn hợp với điểm quiz cao thì giữ lab chưa đạt, không suy ra đủ thực hành từ điểm quiz.

## EP-05 · Độ tin cậy

### US-17 · Diễn tập

M4 · P1 · L · P I · Phụ thuộc 16 · [F-17](../product/specs/later.md)

Là chủ tài khoản, tôi muốn kiểm tra bản sao trước khi thay thiết bị.

- T-17A. Mô phỏng ngắt giữa lô, client cũ và mất quyền.
- T-17B. Đo thời gian restore, replay, đối chiếu và quay lại.
- AC-17 / TC-17. Với điều kiện có bản sao và 10 lượt chờ, khi ngắt sau 4 ACK rồi restore và phát lại thì đủ 10 ID duy nhất, không mất nháp hay mở billing.

### US-18 · Tự động hóa

M4 · P2 · M · P I · Phụ thuộc 17 · [F-18](../product/specs/later.md)

Là chủ tài khoản, tôi muốn tự kiểm tra lần sao lưu gần nhất.

- T-18A. Đọc thời điểm bản sao thành công gần nhất.
- T-18B. Hiện nhắc có thể bỏ qua, xử lý ngày máy tắt.
- AC-18 / TC-18. Với điều kiện đã bỏ lỡ hai kỳ nhắc, khi mở Windows và bật ứng dụng thì hiện một nhắc, không tự xuất hoặc gửi dữ liệu.

### US-19 · AI tùy chọn

M4 · P2 · M · P K · Phụ thuộc 17 · [F-19](../product/specs/later.md)

Là chủ tài khoản, tôi muốn tham khảo gợi ý mà vẫn kiểm soát bài gốc.

- T-19A. Tách cờ tắt mặc định và xem trước nội dung gửi.
- T-19B. Cho dán gợi ý vào draft, duyệt lại qua chuẩn v1.
- AC-19 / TC-19. Với điều kiện AI tắt hoặc không có API, khi dán nháp, từ chối rồi chạy lại luồng học thì không gọi dịch vụ, không tự xuất bản, luồng M2 vẫn đạt.

## Phần kế thừa LearnAndType

Các story bổ sung giữ nguyên ID của năm epic phía trên. Làm US-20 trong M2 sau US-12 và trước nghiệm thu M2. M3 có thể làm US-21 đến US-23 khi đủ phụ thuộc. US-24 chỉ thực hiện nếu chủ chọn tích hợp riêng.

### US-20 · Luyện gõ Anh–Trung

EP-03 · M2 · P0 · L · P K · Phụ thuộc 08,09,12 · [F-20](../product/specs/desktop-practice.md)

Là người học, tôi muốn gõ theo ngữ cảnh mà không bị chấm sai khi chọn chữ.

- T-20A. Chuyển quy tắc hàng đợi, phân biệt IME và phím nộp.
- T-20B. Ghi lượt, tính lỗi lần đầu, mở lại từ khó và đồng bộ.
- AC-20 / TC-20. Có thẻ 你好 và bộ gõ đang ghép. Khi chọn chữ bằng Enter, nộp rồi gửi lại cùng ID thì một lượt, không ghi lỗi phím tạo âm, không đếm nộp hai lần.

### US-21 · Câu và đoạn

EP-04 · M3 · P1 · L · P K · Phụ thuộc 14,20 · [F-21](../product/specs/desktop-practice.md)

Là người học, tôi muốn biết câu nào chép sai và câu nào cần tự đánh giá.

- T-21A. Tách câu, loại bài và kiểm dữ liệu cho bài tập chuyên biệt.
- T-21B. Hiển thị khác biệt và giữ lịch sử hai nhánh IELTS.
- AC-21 / TC-21. Có một topic IELTS với hai nhánh và một bản dịch mở. Khi luyện cả hai nhánh và nộp bản dịch khác mẫu thì một topic đã học, hai lịch sử nhánh, không chấm sai tự động cho bản dịch.

### US-22 · Lịch ôn kế thừa

EP-03 · M3 · P1 · L · P · Phụ thuộc 01,20 · [F-22](../product/specs/desktop-practice.md)

Là người học, tôi muốn giữ hạn cũ và chọn cách ôn phù hợp.

- T-22A. Ánh xạ snapshot ôn và ghi phiên bản thuật toán.
- T-22B. So hạn, xác nhận chuyển hoặc phục hồi bản trước.
- AC-22 / TC-22. Có thẻ cũ chưa đến hạn và trạng thái FSRS. Khi gõ đúng sớm rồi hủy đề nghị đổi thuật toán thì giữ hạn và trạng thái cũ, có lượt luyện nhưng không tăng hộp.

### US-23 · Nhập nhanh và ghi chú

EP-03 · M3 · P1 · M · P K · Phụ thuộc 05,20 · [F-23](../product/specs/desktop-practice.md)

Là người học, tôi muốn ghi lại từ đang đọc và tìm lại câu gốc.

- T-23A. Xem trước CSV, kiểm nghĩa và trùng lặp.
- T-23B. Nối ghi chú riêng với từ và đoạn theo ID.
- AC-23 / TC-23. Có hai nghĩa của một từ, thêm một dòng lặp hệt. Khi xem trước, chọn hai nghĩa và gắn một ghi chú thì hai ID khác nhau, liên kết đúng một nghĩa, không tự xuất bản hoặc gọi AI.

### US-24 · Tùy chọn Windows

EP-05 · M4 · P2 · L · P · Phụ thuộc 17,20 · [F-24](../product/specs/desktop-practice.md)

Là người học, tôi muốn gọi tra nhanh chủ động và tắt từng tích hợp.

- T-24A. Thử tiện ích tra nhanh theo lệnh và kiểm quyền khay, khởi động.
- T-24B. Tách trò chơi và XP khỏi tiến độ thi, kiểm tắt độc lập.
- AC-24 / TC-24. Đã tắt tích hợp Windows và clipboard có văn bản. Khi mở ứng dụng, luyện trò chơi rồi thoát thì không đọc clipboard, không chạy nền, không đổi điểm thi hay lịch ôn.

Để đưa vào Projects hoặc Jira, dùng EP làm parent, US làm issue, T làm checklist và AC làm điều kiện đóng. Đính bằng chứng TC trên dữ liệu giả và liên kết [ma trận](traceability.md). Không tự đóng story theo trạng thái mã nguồn.
