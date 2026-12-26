# ADR-001 · Một backend PostgreSQL

> Đã chốt stack, chờ chọn nhà cung cấp · Rà soát 26/12/2026
> Căn cứ từ [hiện trạng](../../current-state.md) và [kiến trúc](../overview.md). Cập nhật khi đổi nhu cầu truy vấn, chi phí hoặc khả năng vận hành.

**Bối cảnh.** Prisma, Better Auth, migration SQL và ứng dụng Next đã cùng một repo. Mục tiêu là web luôn độc lập laptop và một nguồn dữ liệu chính.

**Phương án.** Giữ Next.js trên dịch vụ chạy được phần server và PostgreSQL cloud, hoặc chuyển sang Vite, Firebase Authentication, Firestore và Hosting kèm phần server thay thế.

**Đề xuất.** Giữ stack hiện tại, triển khai độc lập máy cá nhân khi qua cổng chi phí. Chọn nhà cung cấp sau thử khả năng chạy Prisma, extension và rollback. Tận dụng transaction, index và phiên hiện có.

**Trạng thái.** Giữ Next.js và PostgreSQL theo kế hoạch triển khai của chủ dự án. Nhà cung cấp chưa chọn, chờ bằng chứng trong [bảng so sánh](https://github.com/organizelearn/learning-infrastructure/blob/main/evaluations/provider-matrix.md). Bản build standalone, migration, extension và tài khoản `runtime` bị giới hạn quyền đã chạy trên PostgreSQL 17.12 ở máy phát triển. Chưa chạy trên cloud nào.

**Đánh đổi và hệ quả.** Phải vận hành kết nối, SQL và hàng đợi offline. Tránh chuyển mô hình quan hệ và danh tính hai lần. Không duy trì song song Firestore. Nếu không có lựa chọn đủ quota miễn phí hoặc không chạy được extension, đo tải và thử phương án khác trên fixture trước khi chốt.
