# Cẩm nang phát triển Study Hub

> Đã có · Rà soát 26/12/2026 · Điểm vào cho cả ba kho
> Căn cứ từ [khảo sát](current-state.md) và Product-Docs-Prompt.md. Cập nhật khi đổi mốc, đường dẫn hoặc nguồn dữ liệu.

| Tôi cần… | Đọc theo thứ tự |
| --- | --- |
| Chạy phiên bản đầu | [Khởi động bản thử](engineering/setup.md) · [Phạm vi và bằng chứng](engineering/first-release.md) · [Kế hoạch 24 story](delivery/development-plan.md) |
| Kiểm tra giao diện và đồng bộ | [Web và Windows](engineering/web-windows.md) · [Nghiệm thu xuyên thiết bị](quality/cross-device-acceptance.md) |
| Làm desktop mới | [Nguồn LearnAndType và chuyển dữ liệu](architecture/legacy-desktop.md) → [Luyện gõ, câu và tiện ích Windows](product/specs/desktop-practice.md) |
| Học và thêm bài | [Lộ trình Anh–Trung](https://github.com/organizelearn/kowledge-base/blob/main/docs/language-library.md) · [Chọn mẫu kiến thức](https://github.com/organizelearn/kowledge-base/blob/main/docs/knowledge-design.md) |
| Hiểu nền, mục tiêu và giao diện | [Hiện trạng](current-state.md) → [PRD](product/PRD.md) → [Luồng](product/user-flows.md) → [Danh mục và liên kết từng đặc tả](product/features.md) |
| Chọn giải pháp | [Tổng quan](architecture/overview.md) → [ADR lưu trữ](architecture/decisions/001-backend.md) · [ADR Windows](architecture/decisions/002-windows.md) · [ADR nhập](architecture/decisions/003-content.md) · [ADR thư viện Windows](architecture/decisions/004-desktop-library.md) |
| Viết và kiểm thử logic | [Dữ liệu](architecture/data-model.md) · [Đồng bộ](architecture/integration-sync.md) · [Phân quyền](architecture/security.md) · [Lịch học](engineering/learning-engine.md) |
| Vận hành | [Local](engineering/setup.md) → [Kiểm thử](quality/test-plan.md) → [Phát hành](engineering/deployment.md) → [Runbook](operations/runbook.md) · [Hạ tầng](https://github.com/organizelearn/learning-infrastructure/blob/main/docs/environments.md) |
| Chọn việc tiếp | [Roadmap duy nhất](delivery/roadmap.md) · [Backlog](delivery/backlog.md) · [Truy vết](delivery/traceability.md) · [Rủi ro và quyết định](delivery/risks.md) |
| Soạn bài | [Kho nội dung](https://github.com/organizelearn/kowledge-base/blob/main/README.md) · [Hợp đồng chuẩn](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md) · [Lộ trình người học](https://github.com/organizelearn/kowledge-base/blob/main/docs/learning-paths.md) |

**Đã có** nghĩa là thấy mã, cấu hình hoặc tài liệu được dẫn. **Một phần** ghi kèm khoảng thiếu. **Đề xuất** chờ duyệt hoặc thực hiện. **Chưa xác minh** là thiếu bằng chứng. Đây là trạng thái năng lực, độc lập với ưu tiên P0–P2 và kết quả chạy thử. Cột mốc, ADR và test tương lai không chứng minh đã phát hành.

## Nguồn chuẩn

- GitHub `kowledge-base` giữ bài và mẫu lộ trình theo commit. Chỉ [hợp đồng nội dung](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md) quy định dữ liệu nhập. Bản xuất bản trong DB là ảnh chụp để học và chấm đúng phiên bản.
- PostgreSQL duy nhất giữ danh tính Better Auth, thư viện, lịch cá nhân, lượt học và phiên bản. Tệp gốc tải lên thuộc kho đối tượng riêng nếu bật. Chỉ mục, bảng tổng hợp, cache và hàng đợi có thể dựng lại từ nguồn tương ứng, riêng thao tác chưa gửi phải bảo toàn trước khi xóa máy.
- Schema chạy theo migration của platform. PRD giữ yêu cầu, backlog giữ công việc, test-plan giữ kịch bản. `learning-infrastructure` giữ thông số môi trường dự kiến. URL liên kho suy từ origin nhánh main, dùng đường dẫn tương ứng trong checkout trước khi công bố.

Khi có diff, đối chiếu từng ID với [truy vết](delivery/traceability.md), sửa đúng phần bị ảnh hưởng cùng test và ví dụ. Không tái dùng ID đã bỏ. Thay ADR đã duyệt bằng ADR kế tiếp có liên kết. Chỉ ghi lịch sử có bằng chứng, giữ nguyên ngày nếu nội dung không đổi. Kiểm tra đường dẫn phân biệt hoa thường, bảng, sơ đồ và import giả trước khi ghép.
