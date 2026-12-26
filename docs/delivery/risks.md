# Rủi ro và quyết định còn mở

> Đề xuất · Rà soát 26/12/2026 · Các điều kiện có thể chặn mốc, chủ dự án là người quyết định
> Căn cứ từ [khảo sát](../current-state.md), [roadmap](roadmap.md) và [runbook](../operations/runbook.md). Cập nhật khi có dữ liệu mới, chốt ADR hoặc xảy ra sự cố.

| ID và mốc | Dấu hiệu và tác động | Phòng ngừa | Dự phòng và kiểm chứng |
| --- | --- | --- | --- |
| R-01 M0 | Thiếu bản xuất hoặc gói cũ, lệch ngày hoặc số lượt, mất lịch ôn | Giữ nguồn chỉ đọc, mapping theo ID và nghĩa | Dừng chuyển, giữ app cũ và delta. TC-01 |
| R-02 M0 | Có hơn một user hoặc phiên cũ còn đọc được, lộ toàn kho | Chốt ID chủ ở mọi dịch vụ, kiểm thu hồi từ DB | Cô lập truy cập, rà quyền và khôi phục phiên chủ. TC-02 |
| R-03 M0 | Export thiếu tệp, cascade hoặc purge lỗi, mất nội dung | Chặn purge, sao lưu DB và tệp cùng mốc | Restore thử biệt lập, đối chiếu manifest. TC-03 |
| R-04 M0–M4 | Hết hạn mức, cần billing hoặc không rõ số đo, gián đoạn học | Chọn gói khóa cứng, dự phòng, ngắt tác vụ | Dừng dịch vụ, không mua thêm, dùng bản đã lưu. TC-04 |
| R-05 M1 | Lô nhập sai, ID trùng, điểm đổi sau sửa bài | Preview, kiểm đồ thị, revision bất biến | Hủy lô, sửa bằng version mới. TC-05 và TC-07 |
| R-06 M1 | Web chỉ chạy khi laptop mở, Windows không cài được | Thử đúng mạng và thiết bị, đánh giá ADR-002 | Chưa công bố M1, thử phương án desktop khác cùng backend. TC-08 |
| R-07 M2 | Lịch vượt thời gian, đổi khóa hoặc ngày thi | Hàm thuần, diff và xác nhận, version có undo | Phục hồi revision trước, lịch thủ công. TC-11 |
| R-08 M2 | Cache bị xóa, mất thiết bị hoặc nháp xung đột | Tải chọn lọc, khóa máy, hiển thị số chờ, kiểm dung lượng | Khóa phiên, giữ hai bản còn có, đối soát lượt. Chưa gửi và mất máy có thể không phục hồi. TC-12 |
| R-09 M3 | Đổi đề cương, nguồn không hợp lệ, số liệu dễ gây hiểu lầm | Ghim blueprint, kiểm nguồn và hiển thị mẫu số | Rút bài sai, giữ lịch sử, không suy ra đậu. TC-14–16 |
| R-10 M4 | Nâng bản làm hỏng nháp hoặc tự gửi dữ liệu cho AI | Kiểm client cũ, cờ tắt mặc định, nháp thủ công | Ghim bản trước, cô lập tích hợp. TC-17–19 |
| R-11 M1 | SQL tùy chỉnh hoặc driver tệp không tương thích môi trường | Kiểm extension, index và quyền khi restore, tắt tệp mặc định | Giữ bản cũ, chỉ thử Markdown, chưa triển khai nếu DB thiếu điều kiện. TC-03 và TC-06 |

## Giả định cần chủ xác nhận

- **Trước M0 dùng thật** cần xác định phiên bản gói trong bản cài LearnAndType, quyền lấy bản xuất, mã chủ duy nhất, cách lấy lại quyền và vị trí giữ bản sao. RPO 24 giờ và RTO 4 giờ là mục tiêu dự kiến cần thử. Chưa chốt thì giữ nguồn cũ nguyên trạng.
- **Trước M1** cần duyệt [ADR-001](../architecture/decisions/001-backend.md) và gói cloud không bật thanh toán, [ADR-002](../architecture/decisions/002-windows.md) về PWA hay native và [ADR-003](../architecture/decisions/003-content.md) về nhập thủ công. Giả định nhận được checkout từ đúng commit, không lấy URL riêng làm bằng chứng triển khai.
- **Trước M2** cần chốt cách bảo vệ gói offline, giới hạn 24 giờ, timezone, quỹ phút mặc định và khoảng ôn. Không đáp ứng bảo vệ thì chặn offline và chưa đạt MVP.
- **Trước M3** cần chọn chứng chỉ, phiên bản, tiêu chí và nguồn hợp lệ. Không dùng ngưỡng tự đặt để suy ra khả năng đậu.
- **M4** chỉ xét AI hoặc automation nếu có nhu cầu thực, cách ngắt hoàn toàn và kiểm soát dữ liệu. Không quyết định nào ở đây đã được tự phê duyệt.
