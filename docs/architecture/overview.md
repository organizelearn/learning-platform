# Kiến trúc Study Hub

> Đề xuất · Rà soát 26/12/2026 · So sánh hệ thống đọc được với thiết kế đích
> Căn cứ từ [khảo sát](../current-state.md) và [PRD](../product/PRD.md). Cập nhật khi thay backend, mô hình desktop hoặc trách nhiệm repo.

## Hiện trạng · Một phần

[AppLayout](../../app/%28app%29/layout.tsx) chạy phía máy chủ, kiểm phiên và đọc tag. React phía trình duyệt giữ điều hướng và form. [Actions](../../app/actions/items.ts) kiểm session rồi dùng PrismaPg. [enrichItem](../../lib/enrich.ts) chạy sau phản hồi theo after, không thấy hàng đợi bền. [presign](../../app/api/upload/presign/route.ts) đọc key từ DB, trả đích PUT tùy driver. Thiếu đường đọc tệp và đầu nhận PUT local. Khảo sát này có trước PWA, bản Windows và CI, xem [kết quả đã chạy](../engineering/first-release.md). Chưa có bằng chứng cloud đang chạy cho Study Hub. [LearnAndType](legacy-desktop.md) có Electron và Dexie riêng. Chỉ kế thừa logic qua [đặc tả desktop](../product/specs/desktop-practice.md), không kết nối DB cục bộ cũ trực tiếp với PostgreSQL.

## Đề xuất · Ngữ cảnh

```mermaid
flowchart LR
  Owner["Một người học"] --> Browser["Web điện thoại hoặc PC"]
  Owner --> App["Ứng dụng cài Windows"]
  Owner --> Git["GitHub kowledge-base"]
  Git -->|Checkout theo commit| Browser
  Browser -->|HTTPS| Hub["Study Hub trên cloud"]
  App -->|HTTPS| Hub
  Hub --> DB[("PostgreSQL chính")]
  Hub -.-> Blob["Kho tệp riêng nếu được duyệt"]
```

Git giữ bản soạn, DB giữ bản đã nhập và mọi kết quả. Không có đường ghi trực tiếp từ trình duyệt vào DB. Web và Windows là hai client của cùng dịch vụ. Nội dung cấu trúc đủ cho MVP, không cần đồng bộ Git tự động hay upload media.

## Đề xuất · Triển khai

```mermaid
flowchart TB
  subgraph Clients["Thiết bị"]
    Web["Trình duyệt và React"]
    Win["Windows PWA cùng origin"]
    Local[("Gói chọn lọc và outbox theo máy")]
    Web -.-> Local
    Win -.-> Local
  end
  subgraph Cloud["Cloud độc lập laptop"]
    Next["Next.js SSR và Server Actions"]
    Auth["Better Auth và kiểm chủ"]
    DAL["Dịch vụ nghiệp vụ và Prisma"]
    PG[("PostgreSQL")]
    Next --> Auth --> DAL --> PG
  end
  subgraph Pipeline["CI"]
    Check["Lint, typecheck, fixture, test DB tạm"]
    Build["Build theo commit"]
    Check --> Build
  end
  Web --> Next
  Win --> Next
  Build -->|Sau duyệt| Next
```

- **Trình duyệt** hiển thị, soạn diff, tạo ID, tải lại khi focus. **Windows** cài cùng bản web trên máy cá nhân. Từ M2, service worker chỉ giữ shell công khai. Gói và outbox có khóa riêng trong IndexedDB từng hồ sơ tin cậy. Không phụ thuộc tiến trình chạy nền.
- **Thư viện TypeScript dùng chung** đề xuất hàm thuần kiểm dữ liệu, lập lịch và tính chỉ số. Chạy ở client cho xem trước và ở máy chủ cho xác nhận. Bộ chấm đáp án chính thức, kết nối DB và kiểm quyền chỉ trên server. Không tách microservice.
- **Cloud** giữ một Better Auth và một PostgreSQL, xử lý mọi ghi có version. Quy tắc truy cập ở dịch vụ và vai trò DB, index qua migration SQL. **CI** chỉ kiểm build và fixture độc lập, không đọc dữ liệu thật. [Phát hành](../engineering/deployment.md) cần chủ duyệt.
- **Khi đóng cả hai ứng dụng**, Git và dữ liệu đã ghi vẫn được lưu, dịch vụ cloud đích nhận yêu cầu mới nếu còn khả dụng. Không giả định tính lịch, nhắc, import, gửi outbox hay backup chạy ngầm. Tính lại khi mở. after gắn với yêu cầu, không bảo đảm chạy lại sau sự cố.

| Điểm hỏng | Ranh giới và ứng xử |
| --- | --- |
| Git không truy cập được | Học revision đã nhập, giữ nguyên catalog |
| Hết phiên, DB lỗi hoặc cạn quota | Dừng ghi, hiển thị chưa xác nhận, bảo toàn nháp theo [sync](integration-sync.md) |
| Hỏng thiết bị | Mở máy khác lấy lượt đã ACK, phần chưa gửi cần bản sao cục bộ |
| Dịch vụ metadata hoặc blob lỗi | Không chặn học Markdown. Đánh dấu tác vụ tệp lỗi, không xác nhận tệp giả |
| CI lỗi | Giữ bản đang phục vụ, chưa chạy migration hay phát hành |

Xem [mô hình](data-model.md), [quyền](security.md) và ADR [001](decisions/001-backend.md), [002](decisions/002-windows.md), [003](decisions/003-content.md).
