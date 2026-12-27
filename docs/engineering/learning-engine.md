# Bộ lập lịch và chỉ số học

> Đề xuất · Rà soát 26/12/2026 · Máy quy tắc tất định, chạy khi AI tắt
> Căn cứ từ [F-09](../product/specs/review.md), [F-11](../product/specs/today.md) và [F-13](../product/specs/progress.md). Cập nhật khi đổi luật ôn, thứ tự, trọng số hay mẫu số.

## Lập kế hoạch

Đầu vào là ngày địa phương theo Settings.timezone, lịch theo thứ, ngoại lệ ngày, số phút đã dùng, PlanRevision, Goal, đồ thị topic và lịch sử đã ACK tại thời điểm xem trước. Ghi phiên bản thuật toán và thời điểm vào snapshot. Mọi mặc định dưới đây là đề xuất có thể chỉnh.

1. Chọn phút ngoại lệ của ngày nếu có, nếu không thì lấy phút theo thứ. Ngân sách còn lại = max(0, phút đã chọn − phút đã dùng). Thời lượng tùy chỉnh ưu tiên, sau đó minutes của bài, mặc định thẻ và quiz 5 phút. Không tự chia bài.
2. Giữ nguyên vị trí khóa chưa xong, trừ tổng phút khóa trước. Khóa quá quỹ, xung đột vị trí hoặc chưa đủ tiên quyết thì hiện blocker. Đề nghị mở khóa, đổi ngày thủ công hay tăng quỹ. Không chuyển khóa ngầm.
3. Loại bài đã hoàn thành trừ ôn đến hạn. Bài khả dụng khi mọi tiên quyết đã hoàn thành và topic cha của bài con đã học. Gộp theo contentId và loại hoạt động, giữ tập mục tiêu, dùng ưu tiên cao nhất và ngày thi gần nhất. Bài mới mở khóa sau khi hoàn thành tiên quyết cần tính lại.
4. Xếp ôn đến hạn trước, quá hạn nhiều ngày trước. Sau đó ưu tiên 3 → 1, ngày thi sớm trước, không có ngày xếp cuối, thứ tự thủ công rồi ID tăng dần. Duyệt một lượt, thêm nguyên bài nếu vừa, nếu không thì ghi lý do thiếu phút và thử bài ngắn tiếp. Không tự dời ngày thi.
5. Đưa phần hoãn vào danh sách chờ, đề nghị ngày có chỗ tiếp theo trong 7 ngày hoặc ghi chưa có chỗ. Nếu còn nhiều phút bắt buộc hơn tổng quỹ trước kỳ thi thì cảnh báo. Chỉ ghi sau xem trước và xác nhận. Người dùng có thể chọn lại ưu tiên, thứ tự và khóa. Hủy không ghi gì, undo tạo version mới nếu chưa xung đột.

| Bài giả đã đủ điều kiện | 90 phút | 30 phút | Lý do |
| --- | --- | --- | --- |
| A khóa 20 | Giữ, còn 70 | Giữ, còn 10 | Cam kết thủ công |
| B ôn 10 | Giữ, còn 60 | Giữ, còn 0 | Đã đến hạn |
| C mới 30 ưu tiên 3 | Giữ, còn 30 | Hoãn | Thiếu 30 |
| D mới 30 ưu tiên 1 | Giữ, còn 0 | Hoãn | Thiếu 30 |

Nếu khóa thêm C, riêng A+C là 50 phút, vượt 20. Giữ bản đang dùng, không cho xác nhận 30 khi chưa xử lý. Hoàn tác sau lần giảm hợp lệ đưa quỹ về 90, các lượt đã học vẫn giữ nguyên.

## Thẻ theo ngữ cảnh

Thẻ mới chưa có hạn, vào nhóm bài mới. Sau lần Nhớ đầu tiên, streak = 1. Khoảng cách theo streak 1, 2, 3, 4, từ 5 lần lượt là 1, 3, 7, 14, 30 ngày lịch. Quên đặt streak = 0, hẹn ngày mai. Ngày đến hạn bằng ngày học địa phương cộng khoảng cách, không cộng theo số giờ UTC. Nhớ ngày 1 → đến hạn 2, Nhớ ngày 2 → hạn 5, Quên ngày 5 → hạn 6.

Ghi mọi lượt. Sắp theo occurredAt, hòa theo attemptId, thay lượt đính chính trước khi tính. Chỉ dùng đánh giá cuối mỗi ngày cho lịch, ôn sớm tính lại từ ngày thực học. Lượt muộn làm dựng lại CardState. Chặn thời điểm tương lai bất hợp lý để người học xác nhận. Không suy ra đúng/sai quiz từ tự đánh giá. Chỉ xem xét FSRS khi có đủ lịch sử, kiểm được chất lượng dự báo và khả năng chuyển ngược.

## Lịch kế thừa LearnAndType · F-22

Hai chế độ cần tách rõ. Quy tắc Nhớ/Quên phía trên áp dụng cho thẻ mới dạng tự đánh giá. Khi chọn giữ lịch từ [desktop cũ](../architecture/legacy-desktop.md), chốt đúng một thuật toán và một nguồn cập nhật lịch cho từng thẻ. US-01 bảo toàn snapshot ngay từ M0. Thử áp dụng tiếp lịch nâng cao ở M3. Trong lúc chưa kiểm chứng, chỉ hiển thị hạn cũ và ghi lượt luyện riêng.

- [applyReview](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/core/srs.ts) chỉ cập nhật lastSeenAt khi chép. Lần kiểm tra đầu đưa từ vào hộp 1. Đúng sớm không kéo dài hạn. Sai ở từ đã học dùng Again với FSRS hoặc về hộp 1 với Leitner. Leitner đúng đến hạn không gợi ý mới lên hộp hoặc gia hạn hộp cuối. Khoảng hộp 1/3/7/14/30 ngày, từ hộp 4 được gắn mastered trong app cũ.
- Mặc định cài đặt cũ là FSRS. Khi đến hạn, sai là Again. Gợi ý, có phím sai hoặc thời gian vượt 4000 + 600 × độ dài đáp án tính bằng ms thì Hard. Sạch và nhanh hơn 1500 + 250 × độ dài thì Easy, trừ choice hoặc synonym tối đa Good. Còn lại Good. Không áp ngưỡng tốc độ tiếng Anh cho IME Trung khi chưa hiệu chỉnh.
- gradeForAccuracy cho bài chép cũ dùng dưới 85% là Again, dưới 98% hoặc đã gợi ý là Hard sau khi qua ngưỡng 85%, từ 98% đến dưới 100% là Good, 100% không gợi ý là Easy. Bài dịch tự do tự đánh giá. Điểm thi thử tách riêng.
- Phiên M2 không đưa lượt copy, correction và thử lại có đáp án sẵn vào tử số nhớ. M3 thử các ranh giới 84/85/97/98/100, nhập hai lần, đổi timezone, so hạn trước và sau rồi cho chủ chọn giữ hoặc chuyển. Nếu phục hồi snapshot sau khi đã phát sinh lượt mới, giữ lượt sau mốc để tính lại theo thuật toán đã chọn.

**Đã có.** Chỉ bốn dạng gõ (nhớ từ nghĩa, điền câu, nghe rồi gõ, Pinyin) đưa kết quả vào lịch Leitner hoặc FSRS và trục gõ của báo cáo. Đoán nghĩa, từ cùng họ, đồng nghĩa, cụm từ và thử thách tốc độ không đổi lịch.

## Báo cáo theo mục tiêu và phiên bản

| Trục | Tử số và mẫu số | Cách đọc |
| --- | --- | --- |
| Độ phủ tại ngày chọn | Số topic khác nhau có lượt complete trên bản áp dụng / số topic bắt buộc đang gắn | 1/2 = 50%. Bản thay đổi cần rà lại hiển thị riêng |
| Ghi nhớ trong kỳ | Số recall Nhớ / tổng recall hợp lệ sau đính chính | 2/3 ≈ 66,7%, tự khai, kèm số thẻ quá hạn |
| Quiz trong kỳ | Lượt đúng / lượt quiz đã chấm, tách lần đầu với làm lại | Chưa gửi không tính, hiển thị cỡ mẫu |
| Lab | Lab có lần gần nhất đạt mọi check / lab bắt buộc | Ghi rõ tự kiểm, tách chưa thử và đã thử chưa đạt |
| Thi thử | Tỷ lệ đúng mỗi phần nhân trọng số phần rồi cộng, làm tròn % cuối đến số nguyên | Thiếu phần bắt buộc thì chưa có điểm tổng. Đề 1 phần đúng 2/4 = 50% |

Không có mẫu số thì hiển thị Chưa có dữ liệu. Cùng topic có thể tính trong hai mục tiêu, tổng chung loại ID trùng. Theo dõi lý thuyết bằng độ phủ từng phần và các điểm thi thử cùng blueprint, thực hành bằng checklist lab, hỗn hợp cần cả hai. Chỉ so ngưỡng do chủ khai báo kèm nguồn, thiếu ngưỡng thì hiện dữ liệu thô. Không quy đổi thành xác suất đậu.
