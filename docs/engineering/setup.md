# Khởi động môi trường thử

> Một phần · Rà soát 26/12/2026 · Lệnh thử đã chạy trên máy phát triển, chưa chạy với DB thật
> Căn cứ từ [manifest](../../package.json), [lockfile](../../package-lock.json), [Prisma config](../../prisma.config.ts) và [.env.example](../../.env.example). Cập nhật khi đổi scripts, runtime, driver hoặc công cụ cài đặt.

## Web hiện tại · Một phần

Từ gốc learning-platform. Đọc [AGENTS](../../AGENTS.md) trước khi lập trình. Lockfile ghi Prisma 7.9.1 chấp nhận Node ^20.19, ^22.12 hoặc ≥24, đề xuất Node 24 và npm. Chuẩn bị PostgreSQL riêng có quyền tạo unaccent, pg_trgm và shadow DB dùng cho migrate dev. Repo [learning-infrastructure](https://github.com/organizelearn/learning-infrastructure#chạy-trên-một-máy) có Docker Compose cho PostgreSQL 17 với hai tài khoản tách quyền.

| Tên biến từ mẫu | Dùng cho |
| --- | --- |
| DATABASE_URL, DIRECT_URL | Runtime PrismaPg và kết nối trực tiếp CLI. Phải cùng DB thử đã xác nhận |
| BETTER_AUTH_SECRET, BETTER_AUTH_URL | Khóa riêng theo môi trường và origin local khớp trình duyệt |
| SEED_EMAIL, SEED_PASSWORD | Tài khoản giả duy nhất, mật khẩu ít nhất 12 ký tự. Gỡ khỏi phiên thiết lập sau seed |
| STUDY_TIMEZONE | Múi giờ IANA quyết định ngày đến hạn của thẻ. Bỏ trống thì dùng Asia/Ho_Chi_Minh |
| STUDY_OWNER_ID | ID chủ có sẵn. Thiếu hoặc sai thì mọi truy cập bị chặn |
| STUDY_DB_LIMIT_MB, STUDY_FILES_LIMIT_MB | Hạn mức đã kiểm của gói miễn phí. Bỏ trống thì app khóa ghi phần đó |
| STUDY_AI_KEY | Khóa Claude API cho **Gợi ý bằng AI**. Bỏ trống thì tắt nút này. Model mặc định Claude Opus 5.6 yêu cầu tài khoản cho phép giữ dữ liệu 30 ngày |
| STUDY_AI_MODEL, STUDY_AI_URL | Đổi model hoặc địa chỉ dịch vụ. Để trống nếu không cần |
| GEMINI_API_KEY | Khóa Gemini cho **Phân loại AI** và **Giải thích sâu**. Bỏ trống thì mỗi máy tự nhập khóa trong Cài đặt. Khóa nhập trên máy được dùng trước |
| STORAGE_DRIVER | Dùng local với đĩa lưu bền hoặc r2 với bucket riêng đã cấu hình CORS cho PUT |
| R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET | Chỉ khi driver R2 được duyệt. Không cần cho học Markdown |

1. Tạo cấu hình local riêng ngoài Git dựa trên tên biến. Không in giá trị. Nếu có sẵn container studyhub-pg, `npm run db:up` chỉ khởi động nó. Nếu chưa có, đặt learning-infrastructure cạnh repo này, điền `docker/.env` rồi chạy `docker compose -f ../learning-infrastructure/docker/docker-compose.yml up -d db`. `DIRECT_URL` dùng tài khoản `migrator`, `DATABASE_URL` dùng `runtime`. Tài khoản `migrator` không tạo được shadow DB, nên dùng `npx prisma migrate deploy` thay cho `db:migrate`.
2. `npm ci` là bước dự kiến theo lockfile, có postinstall prisma generate vào lib/generated/prisma. Cần cấu hình CLI trước. Kiểm lệnh sinh client thành công.
3. Chỉ trên DB thử trống, kiểm đích rồi `npx prisma migrate deploy`. `npm run db:migrate` chỉ dành cho lúc viết migration, với tài khoản có quyền tạo DB. Kiểm SQL init và ba index tìm kiếm. Nếu có yêu cầu reset hoặc drift, dừng và so lại lịch sử.
4. `npm run seed:account` có thể tạo user hoặc đổi mật khẩu theo email. Chỉ dùng fixture thử. `npm run dev` rồi mở `/dang-nhap` trên origin local, thử sai và đúng, kiểm Hôm nay rỗng, chuyển theme và đăng xuất.
5. `npm run lint`, `npm run typecheck`, `npm run build` rồi `npm run start` sau build thành công và dừng dev cùng cổng. `npm run verify:soft-delete` tạo và xóa dữ liệu, chỉ chạy DB thử có thể bỏ. Kỳ vọng các assertion đạt.

Nếu thiếu client, rà postinstall và DIRECT_URL. Nếu lỗi extension, kiểm quyền DB thử. Nếu build lỗi font, xem next/font/google trong app/layout.tsx và chính sách mạng build. Nếu login lặp, đối chiếu origin, cookie và DB của seed. Lỗi route tệp local hiện là khoảng thiếu.

## Kiểm thử và công cụ

| Lệnh | Việc làm |
| --- | --- |
| `npm run preview` sau build | Chạy website và thư viện bằng dữ liệu mẫu trên localhost:3161. Chỉ dùng với dữ liệu giả, không lưu DB qua lần khởi động lại |
| `npm run desktop`, `npm run desktop:pack` | Dựng giao diện thư viện vào `desktop/dist`, rồi mở ứng dụng Windows hoặc tạo ZIP. Cần cài phụ thuộc trong desktop trước |
| `npm run desktop:ui` rồi `npm run test:helper` | Kiểm thử ứng dụng Windows thật. Chạy lại lệnh đầu mỗi khi sửa giao diện thư viện |
| `$env:STUDY_PACKAGED='build/StudyHub-…/StudyHub.exe'` | Đặt trong PowerShell trước `npm run test:helper` và `npm run test:account` để kiểm tra bản đóng gói cùng web |
| `npm run typecheck`, `npm run lint`, `npm test` | Kiểu, quy tắc mã và test quy tắc. `npm test` tự dựng PostgreSQL trong bộ nhớ, không đọc DATABASE_URL của bạn. Cần `kowledge-base` đặt cạnh repo này vì `deck.test.ts` kiểm Markdown xuất ra bằng bộ kiểm của kho đó |
| `npm run test:e2e` | Mở Edge với bản thử ở cổng 3159, mỗi ca một kho riêng |
| `npm run build` rồi `npm run test:account` | Đăng nhập, thu hồi, offline và khóa ghi trên bản build với DB trong bộ nhớ |
| `npm run study:preview -- --scope content/languages/zh/hsk/01` | So kho Git với bản đang học. Không ghi. Bỏ `--scope` để xem tất cả |
| `npm run study:publish -- <mã lô>` | Công bố đúng lô vừa xem, dùng cùng `--scope`. Kho nội dung phải commit hết |
| `npm run legacy:check -- <tệp>` và `npm run legacy:import -- <tệp> --profile <tên>` | Xem bản sao LearnAndType. Nếu báo thiếu từ gốc, lấy mã cũ từ tag rồi thêm `--builtin .storage/LearnAndType-main` như [hướng dẫn](../architecture/legacy-desktop.md#lấy-lại-mã-cũ), `--apply` để ghi, `--hide` hoặc `--show` để ẩn hiện cả hồ sơ |
| `npm run export -- <thư mục mới>` | Bản sao đầy đủ gồm bảng, Markdown, tệp và manifest |
| `npm run restore -- <bản sao>` | Kiểm bản sao. Thêm `--apply` để khôi phục vào kho trống đã seed chủ |

| `npm --prefix desktop install` rồi `npm run helper` | Tiện ích Windows tùy chọn. Electron nằm riêng trong `desktop`, web không cần tới |
| `npm run test:helper` | Mở tiện ích thật với thư mục cài đặt riêng, không chạm clipboard hay danh sách khởi động của bạn |

## Windows và fixture · Đề xuất

Ứng dụng học trên Windows vẫn là PWA, tiện ích chỉ thêm phím gọi, khay, nhắc và mở cùng Windows. [Bản cũ](../architecture/legacy-desktop.md) có manifest độc lập. Không chạy dev hoặc build của LearnAndType để khởi động Study Hub vì các bước predev và prebuild có thể ghi lại dữ liệu sinh. Sau khi bổ sung PWA theo [ADR-002](../architecture/decisions/002-windows.md), thử bản HTTPS riêng, kiểm trình duyệt nhận manifest và icon, cài trên Windows, mở từ Start và đăng nhập cùng chủ thử. Đóng máy, nộp trên mobile, mở lại đối chiếu TC-08. M2 thử gói offline sau khởi động lại. Dùng [examples](https://github.com/organizelearn/kowledge-base/blob/main/README.md) qua chế độ test cô lập.
