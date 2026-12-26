# ADR-001 · Một backend PostgreSQL

> Đề xuất · Rà soát 26/12/2026 · Chờ chủ dự án duyệt
> Căn cứ từ [hiện trạng](../../current-state.md) và [kiến trúc](../overview.md). Cập nhật khi đổi nhu cầu truy vấn, chi phí hoặc khả năng vận hành.

**Bối cảnh.** Prisma, Better Auth, migration SQL và ứng dụng Next đã cùng một repo. Mục tiêu là web luôn độc lập laptop và một nguồn dữ liệu chính.

**Phương án.** Giữ Next.js trên dịch vụ chạy được phần server và PostgreSQL cloud, hoặc chuyển sang Vite, Firebase Authentication, Firestore và Hosting kèm phần server thay thế.

**Đề xuất.** Giữ stack hiện tại, triển khai độc lập máy cá nhân khi qua cổng chi phí. Chọn nhà cung cấp sau thử khả năng chạy Prisma, extension và rollback. Tận dụng transaction, index và phiên hiện có.

**Đánh đổi và hệ quả.** Phải vận hành kết nối, SQL và hàng đợi offline. Tránh chuyển mô hình quan hệ và danh tính hai lần. Không duy trì song song Firestore. Nếu không có lựa chọn đủ quota miễn phí hoặc không chạy được extension, đo tải và thử phương án khác trên fixture trước khi chốt.
