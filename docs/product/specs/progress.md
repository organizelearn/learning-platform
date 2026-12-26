# F-13 · Tiến độ

> Một phần · Rà soát 26/12/2026 · M2 · P0 · Cả hai · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-13](../PRD.md), [US-13](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-13.

**Vấn đề.** Một điểm tổng dễ che mất phần chưa học hoặc chưa thực hành. Là chủ tài khoản, tôi muốn biết cần học gì tiếp từ bằng chứng riêng từng mục tiêu.

**Điều kiện trước.** Đã chọn mục tiêu và khoảng ngày, có hoặc chưa có lịch sử.

## Luồng và quy tắc

1. Chọn mục tiêu, phiên bản và ngày tính. Hiện tuổi dữ liệu, số lượt chờ và đường dẫn tới mẫu số.
2. Tính độ phủ, nhớ, quiz, lab và thi thử riêng theo [công thức](../../engineering/learning-engine.md). Cho mở danh sách còn thiếu và lịch sử nguồn.
3. Chọn bài cần ôn đưa vào xem trước Today. Chỉ đổi lịch sau xác nhận.

**Dữ liệu và kết quả.** Đọc GoalTopic, Attempt và về sau LabRun, MockRun. Mọi tổng hợp dựng lại được, không ghi điểm vào nội dung.

**Lỗi và ngoại tuyến.** Offline hiện ảnh đã chốt, tách lượt chờ. Nếu chưa có mẫu thì ghi Chưa có dữ liệu. Khi lỗi giữ bộ lọc và cho thử lại.

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| AI và khóa API đều vắng, có 2 topic, 1 đã học | nhập, học, ôn nhớ 2 trên 3 lần, làm quiz, sửa lịch và xem báo cáo | phủ 1/2, nhớ 2/3, hiện kết quả quiz riêng, lab và thi chưa có dữ liệu, không gọi AI |
| Một topic thuộc hai mục tiêu | xác nhận học một lần | tăng độ phủ từng mục tiêu nhưng tổng lượt vẫn là một. |

Đối chiếu [TC-13 và các ca biên](../../quality/test-plan.md).
