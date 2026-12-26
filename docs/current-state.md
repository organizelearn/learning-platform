# Khảo sát ba kho và khoảng trống sản phẩm

> Một phần · Rà soát 26/12/2026 · Mốc nền trên main, mã bổ sung và [bản chạy local](engineering/first-release.md)
> Căn cứ từ Git HEAD, danh sách tệp theo dõi và các symbol bên dưới. Cập nhật khi đổi HEAD có ảnh hưởng, nhận thêm app cũ hoặc có kết quả chạy.

Ba gốc Git sạch ở lần khảo sát ban đầu. Lần cập nhật này có thêm nội dung chưa commit ở cả repo ứng dụng và repo bài, cùng thay đổi tài liệu trước đó. Các HEAD trong bảng là mốc nền, không bao gồm dữ liệu vừa bổ sung. Đường dẫn tính từ workspace. Tên thực là `kowledge-base`. README cũ chỉ có tiêu đề. Ở lần khảo sát đó không thấy workflow CI/CD, Firebase rules, manifest desktop, workspace monorepo hay bộ test E2E trong ba cây được theo dõi. CI, bản desktop và test E2E được thêm sau, xem [kết quả đã chạy](engineering/first-release.md).

| Gốc và commit | Vai trò, module và công nghệ | Chạy và phụ thuộc | Lưu trữ, mức hoàn thiện và bằng chứng |
| --- | --- | --- | --- |
| `learning-platform/` `9670757348e23bc9d539632bda3dccad49722784` | Study Hub, App Router, React 19.2.4, Next 16.2.12, TS strict, Tailwind 4, Prisma 7.9.1, Better Auth 1.6.25 | [package.json](../package.json), [lock](../package-lock.json), [tsconfig](../tsconfig.json), Node, npm, PostgreSQL, `npm run dev` sau [setup](engineering/setup.md) | Một phần. [Schema](../prisma/schema.prisma), [adapter](../lib/db.ts) và [storage](../lib/storage/index.ts) cho PostgreSQL, .storage hoặc R2 |
| `kowledge-base/` `88d80c3d4f78bd4396b11a210071fa1080796708` | Git Markdown, giáo trình Anh–Trung và tài liệu tiếng Việt | Đọc trực tiếp, không manifest hay script | Đã có [276 topic thuộc 23 mốc](https://github.com/organizelearn/kowledge-base/blob/main/docs/language-library.md) từ 618 tệp tiếng Anh và 303 tệp tiếng Trung. Đã đọc được trong bản thử. Chưa công bố bài ngoại ngữ |
| `learning-infrastructure/` `416c55b4bc326744a96f648e5d6e270d05b0c15e` | Dự kiến quản lý môi trường riêng, tên cũ frontEnd | Không có module thực thi, IaC, workflow hay phụ thuộc khai báo | Chưa xác minh dịch vụ. Cây gốc chỉ có [README](https://github.com/organizelearn/learning-infrastructure/blob/main/README.md) và LICENSE |

## Bổ sung từ workspace

- [LearnAndType-main](architecture/legacy-desktop.md) là source Electron độc lập, đã gỡ khỏi nhánh main và giữ ở tag `archive/learn-and-type-ref`. Đã thấy bộ gõ, FSRS, Dexie, lịch sử và định dạng backup v1. Đã tách mã cũ khỏi build, TypeScript và ESLint. Đã thử gõ theo ngữ cảnh và kiểm kê JSON v1 trong Study Hub. Đã có công cụ chuyển từ, ghi chú và lịch ôn, mới chạy với dữ liệu giả.
- [Kho mới](https://github.com/organizelearn/kowledge-base/blob/main/docs/knowledge-design.md) có hồ sơ ID và path riêng theo mốc. Tài liệu gốc được giữ nguyên. Có 276 thẻ từ, mỗi chủ đề một thẻ. Ba bộ minh họa có thêm quiz và lab, chưa chuyển toàn bộ câu hỏi tự luận thành bài chấm tự động.

## Mã hiện tại so với trải nghiệm cần đạt

| Năng lực | Trạng thái và bằng chứng | Khoảng thiếu hoặc hành động |
| --- | --- | --- |
| Phiên cá nhân | Đã có [auth](../lib/auth.ts) disableSignUp, rateLimit qua DB, [GET và POST](../app/api/auth/%5B...all%5D/route.ts), [signInAction, signOutAction](../app/actions/auth.ts) và [SignInForm](../app/dang-nhap/sign-in-form.tsx) | Một phần về quyền. [requireSession](../lib/auth-guard.ts) đối chiếu ID chủ khi kiểm phiên. [seed main](../scripts/seed-account.ts) từ chối chủ khác. Chưa thử thu hồi phiên và seed đồng thời trên DB |
| Web tiếng Việt | Đã có [AppLayout](../app/%28app%29/layout.tsx) đọc tối đa 12 chip sau lọc, [NAV](../lib/nav.ts), [Sidebar](../components/shell/sidebar.tsx), [BottomNav](../components/shell/bottom-nav.tsx) và [ThemeToggle](../components/shell/theme-toggle.tsx) | Một phần. [TodayPage](../app/%28app%29/page.tsx) và bảy trang con chỉ render EmptyState, nút thêm chưa nối, BottomNav thiếu addButton, thiếu route chi tiết, /the và /ghi-chu |
| Phân loại và lưu | Đã có [detectFromText, detectIsbn, typeForMime](../lib/detect.ts), [createFromText, updateItem](../app/actions/items.ts), [newId](../lib/ids.ts) | Một phần. Upsert theo UUID và Note JSON có thể tái dùng mẫu. Thiếu UI đọc lại, phát hiện cùng ID khác nội dung. Đuôi md chỉ là document |
| Tệp và metadata | Một phần. [POST presign](../app/api/upload/presign/route.ts), createUploadItems, finalizeUploads, [localDriver](../lib/storage/local.ts), [r2Driver](../lib/storage/r2.ts), [enrichItem](../lib/enrich.ts) dùng after, sharp, oEmbed, Google Books và HTML | Thiếu route PUT /api/upload/local và GET /api/files/[id], xác nhận đủ byte, dọn lô dở và giao diện retry. Không đưa upload vào đường bắt buộc |
| Xóa và khôi phục | Một phần. softDeleteItem, restoreItem, purgeItem trong actions/items, [extend](../lib/db.ts), [liveNotes](../lib/queries.ts), [probe main](../scripts/verify-soft-delete.ts) | Thiếu thùng rác hoạt động. Include lồng và SQL thô cần lọc riêng. Purge chưa đòi deletedAt, bỏ qua lỗi xóa blob, có cascade. Giữ tắt đến khi có đối soát |
| Tìm và tiến độ | Một phần. [SQL init](../prisma/migrations/20260730024528_init/migration.sql) có norm_text, unaccent, pg_trgm và GIN cho Item, Note. Item có progressCurrent, progressTotal, lastOpenedAt | Kho học /hoc có tìm và lịch sử riêng. Thư viện Item còn thiếu truy vấn UI và ghi vị trí học. Không dùng số trang hay giây xem để suy ra trí nhớ |
| Soạn thảo và canvas | Một phần. Note, Board, CollectionItem trong schema, TipTap, XYFlow, react-pdf và dnd-kit trong manifest | Chưa thấy editor, trình đọc, nối nút hoặc sắp xếp end-to-end |
| Xuất, bảo toàn | Một phần. [Bản sao](../lib/study/backup.ts), [xuất](../scripts/export.ts), [khôi phục](../scripts/restore.ts), [chuyển từ app cũ](../lib/study/legacy-import.ts) và [chốt dung lượng](../lib/study/usage.ts) đã chạy với DB nhúng | Chưa sao lưu hay khôi phục DB và kho tệp thật |
| Học, lập lịch và Windows | Một phần. [Trang học](../app/hoc/page.tsx), [API](../app/api/study/route.ts), [manifest](../app/manifest.ts), [sự kiện học](../lib/study/store.ts) chạy local | Cần kiểm DB, PWA cài thật và hai thiết bị. Đã có [ôn thẻ và hạn ôn](../lib/study/review.ts) theo F-09. Đã có đủ phần chạy local của 24 story, xem [kết quả từng story](engineering/first-release.md). Tiện ích Electron của US-24 chưa đóng gói |

## Ranh giới bằng chứng và nợ ưu tiên

Khảo sát ban đầu chỉ đọc mã. Đợt phát triển sau đó đã chạy kiểm thử local, build và đủ migration trên PostgreSQL nhúng theo [biên bản](engineering/first-release.md). Chưa kết nối DB thật hay xác nhận tài khoản thật. [prisma.config.ts](../prisma.config.ts) nhắc Neon, auth nhắc Vercel, driver có R2. Chưa xác minh bất kỳ triển khai nào. Đã đọc cấu trúc xuất từ mã, chưa xác minh bản sao lưu cá nhân hoặc phiên bản gói thực tế.

Ưu tiên chốt quyền và phục hồi trước khi nhập thật. Không dùng seed để dò tài khoản. Kiểm tra biên 2 GiB của fileSpec với Item.size kiểu Int, việc ghi đè tiêu đề khi enrich hoàn tất muộn và lọc deletedAt của cả cha lẫn con. Giữ nguyên SQL thủ công khi dựng lại DB. [Phương án chuyển tiếp](operations/runbook.md) yêu cầu song song và đối soát trước khi ngắt app cũ.
