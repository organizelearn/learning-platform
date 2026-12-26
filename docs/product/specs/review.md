# F-09 · Ôn ngoại ngữ

> Một phần · Rà soát 26/12/2026 · M2 · P0 · Cả hai · Đã chạy ở bản thử local, chưa nghiệm thu
> Căn cứ từ [FR-09](../PRD.md), [US-09](../../delivery/backlog.md) và [khảo sát](../../current-state.md). Cập nhật khi đổi quy tắc hoặc TC-09.

**Vấn đề.** Từ đồng dạng khác nghĩa cần ngữ cảnh và lịch sử riêng. Là chủ tài khoản, tôi muốn nhớ từ bằng câu ví dụ và xem lần ôn tiếp.

**Điều kiện trước.** Có vocabulary hợp lệ liên kết topic đã học, đã chọn múi giờ.

## Luồng và quy tắc

1. Mở danh sách đến hạn, chọn thẻ. Hiện term và context, ẩn nghĩa. Không tự tính kết quả khi lật.
2. Lật xem nghĩa, chọn Nhớ hoặc Quên. Cho xem hạn và nguyên nhân theo [thuật toán](../../engineering/learning-engine.md).
3. Gửi lượt, xem lịch sử theo card ID. Sửa tự đánh giá bằng sự kiện thay thế tham chiếu lượt cũ rồi tính lại.

**Dữ liệu và kết quả.** Attempt loại recall và CardState dẫn xuất theo thẻ. Tách tự đánh giá khỏi điểm quiz.

**Lỗi và ngoại tuyến.** Offline lưu outbox, hạn chỉ là tạm tính. Bản thay thế đụng nhau giữ cả hai để chọn. Thiếu ngữ cảnh chặn nhập.

Dùng [phiên luyện bàn phím](desktop-practice.md) khi muốn gõ lại thẻ Anh–Trung. Một lần gõ không tự tạo thêm đánh giá Nhớ/Quên.

## Đã có trong bản thử

- [Thuật toán](../../../lib/study/review.ts) dựng lại hạn từ các lượt mỗi lần đọc, chưa lưu CardState riêng. Ngày tính theo `STUDY_TIMEZONE` và giờ máy chủ.
- [Màn Ôn thẻ](../../../app/hoc/review.tsx) xếp thẻ quá hạn lâu trước, rồi tới thẻ mới. Phím 1 là Quên, phím 2 là Nhớ, chỉ có tác dụng sau khi lật.
- Lượt sửa là sự kiện mới trỏ tới lượt cũ và giữ ngày của lượt gốc. Mỗi lượt chỉ được sửa một lần, muốn đổi tiếp thì sửa lượt mới nhất. Nếu hai yêu cầu sửa vẫn cùng lọt, giữ cả hai và lấy bản mới hơn.
- Bài đọc đổi phiên bản không làm mất hạn của thẻ. Quiz và luyện gõ vẫn đòi đọc lại.

Chưa có: ôn offline, hạn tạm tính, chọn giữa hai bản sửa đụng nhau và chọn múi giờ trong giao diện.

## Nghiệm thu

| Given | When | Then |
| --- | --- | --- |
| Thẻ mới có câu chứa enqueue | chọn Nhớ ngày 1, Nhớ ngày 2 rồi Quên ngày 5 | hạn tương ứng ngày 2, 5, 6 và còn đủ ba lần tự đánh giá |
| Hai thẻ cùng term khác ID | đánh dấu Quên thẻ đầu | không đổi hạn thẻ còn lại. |

Đối chiếu [TC-09 và các ca biên](../../quality/test-plan.md).
