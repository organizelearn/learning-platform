# Kế hoạch triển khai Study Hub dành cho Claude

## Mục tiêu và cách xác nhận hoàn thành

Người học chọn một thư mục trên Windows, mở tệp Markdown trong Study Hub, chọn một đoạn để tạo bộ bài, duyệt rồi đồng bộ. Khi máy tính tắt, họ vẫn làm được bộ bài đó trên điện thoại. Khi mở lại Desktop, kết quả học xuất hiện đúng một lần. Thư viện gốc và ghi chú kèm tài liệu nằm trên máy tính.

Đợt này phát triển nền tảng. Dùng tài liệu sẵn có và dữ liệu kiểm thử nhỏ. Phần nói, viết và kiến thức chuyên ngành dùng chung trình đọc theo chủ đề. Việc soạn giáo trình mới, luyện nói hoặc viết tương tác, chạy và chấm mã lập trình nằm ngoài phạm vi. Người học sửa Markdown trong trình soạn thảo ngoài.

## Bắt đầu từ đúng phiên bản

- **Ứng dụng** ở `learning-platform@e3743ab` (gồm cả `c63898e` và bản sửa mở khóa trước khi trang tải xong tại `e3743ab`). Đọc `AGENTS.md`, `docs/engineering/setup.md`, ADR-002 và ADR-003 trong `docs/architecture/decisions/`. Next.js 16, Prisma 7, Better Auth, PostgreSQL, Electron portable và bộ đóng gói Windows đã có. Đường dẫn trong các gói việc bên dưới tính từ gốc repo này.
- **Kho nội dung** ở repo cùng cấp `kowledge-base@2c97549`. Hợp đồng nhập nằm tại `docs/import-contract.md`. Đã có dữ liệu ngoại ngữ theo mốc và mục Kiến thức. Tôn trọng quy trình duyệt Git hiện hành cho giáo trình; dùng luồng riêng theo tài khoản cho bộ bài cá nhân.
- **Hạ tầng** ở repo cùng cấp `learning-infrastructure@2790f1c`. Đã có Compose, hướng dẫn môi trường và diễn tập sao lưu. Học trên điện thoại khi tắt laptop cần dịch vụ HTTPS độc lập với laptop.
- **Trước khi sửa**, chạy `git status -sb` ở ba repo và so với các mốc trên (commit bản kế hoạch này trước khi bắt đầu Gói 1 nếu đang untracked). Trong lúc bàn giao trước đó, thay đổi có sẵn ở `tests/plan.test.ts` đã được commit tại `c63898e` và 19 bài nháp AWS đã được thêm tại `2c97549`. Các bài nháp này là dữ liệu đã có và nằm ngoài việc biên soạn của đợt này. Lần rà soát ở `c726bf6` ghi nhận `npm test` đạt 72/72. Chạy lại `npm test` tại `e3743ab` để lấy kết quả baseline lúc bắt đầu. Dùng Node 24 và các lệnh có trong `package.json`.
- Tham chiếu hành vi LearnAndType tại tag `archive/learn-and-type-ref` và `docs/product/specs/desktop-practice.md`. Nhánh tính năng cũ có ví dụ giao diện thẻ. Dùng mã, lịch ôn và mô hình tài khoản ở `main` làm nền.

## Dữ liệu và trách nhiệm

| Dữ liệu | Nguồn chính và hành vi |
|---|---|
| Tệp cá nhân, ảnh, PDF, Markdown, video | Thư mục người dùng chọn trên Windows. Đọc theo nhu cầu qua giao thức cục bộ `study-local://` (hỗ trợ `Range`), không truyền tệp lớn qua IPC. Việc mở thư viện, xem trước và nhận thay đổi từ Explorer phải hoạt động khi máy chủ tắt. |
| Ghi chú của thư viện, nhãn, bộ sưu tập, Canvas, vị trí đọc PDF/video | Lưu tại máy trong `.study-hub/` (ghi nguyên tử) và gắn mã mục bền vững. Một tệp có thể thuộc nhiều bộ sưu tập. Sao chép cả thư mục và `.study-hub/` phải mở lại được các quan hệ. |
| Trang Thư viện trên Web (`/`) | Khi thư viện chính chuyển về Windows và hoàn tất dọn thư viện cũ ở Đợt B, `/` trên Web ưu tiên chuyển hướng về `/hoc` (chỉ hiển thị các mục thư viện cũ còn sót nếu chưa dọn). |
| Bản nháp do người học soạn hoặc AI gợi ý | Lưu cục bộ trước khi duyệt. Lệnh gọi AI tắt mặc định, chỉ gửi đoạn được chọn và chỉ dẫn cần thiết. Tệp nguồn và đường dẫn Windows thuộc máy cá nhân. |
| Bộ bài cá nhân đã duyệt, câu hỏi, đáp án, lịch ôn, kết quả học | Tài khoản trên máy chủ (`StudyDoc` với khóa `deck:<id>` và `StudyEvent`). Lượt học tham chiếu mã câu/thẻ và phiên bản bộ bài. Hỗ trợ thêm nút tùy chọn **Xuất sang Markdown chuẩn v1** để lưu vào `kowledge-base` khi cần. |
| Giáo trình từ Git và lịch sử đã chấm | Tiếp tục dùng phiên bản nội dung đã công bố (`StudyEdition`). Giữ khả năng đọc đề và giải thích kết quả cũ sau khi nâng cấp. |

## Lộ trình thực hiện theo 2 Đợt và phụ thuộc

Thứ tự triển khai tối ưu được tách thành **2 Đợt rõ ràng** để đưa luồng cốt lõi *Desktop Markdown → Bộ bài → Học trên điện thoại* vào dùng thật sớm nhất mà không bị chặn bởi gói di chuyển dữ liệu cũ có rủi ro cao:

- **Đợt A — Luồng cốt lõi xuyên thiết bị (Desktop → Điện thoại):** **1 → 2 → 4 → 5 → 7a**
  - Gói 4 có thể làm song song hoặc nối tiếp ngay sau Gói 2; Gói 5 cần Gói 2 và Gói 4; Gói 7a đóng gói và nghiệm thu trọn vòng Desktop ↔ Điện thoại.
- **Đợt B — Di chuyển dữ liệu cũ & Mở rộng luyện kỹ năng:** **3 → 6 → 7b**
  - Gói 3 cần Gói 1 (thực hiện riêng sau Đợt A để cách ly rủi ro mất dữ liệu khi dọn kho cũ); Gói 6 cần Gói 4; Gói 7b chạy hồi quy và nghiệm thu tổng thể.

Mỗi gói có một kết quả quan sát được để người tiếp quản có thể tiếp tục từ gói đầu tiên chưa đạt.

---

## Đợt A — Luồng cốt lõi xuyên thiết bị

### 1. Thư viện thư mục trong Electron

**Điểm bắt đầu.** `desktop/main.mjs` đang tải `/` và `/hoc` từ máy chủ. Chỉ cửa sổ tiện ích có `desktop/preload.cjs`. Xem thêm `desktop/package.json` (hiện chưa có bundler), `scripts/desktop-pack.mjs`, `prisma/schema.prisma`, `components/detail/` và `app/actions/library.ts`.

1. **Đóng gói giao diện cục bộ (Vite/esbuild + React):** Bổ sung bước build giao diện Thư viện cục bộ thành `desktop/dist/` bằng **Vite/esbuild + React** để tái sử dụng `react-markdown`, `remark-gfm`, trình xem PDF và Canvas cùng hệ thiết kế với Web. Cập nhật `scripts/desktop-pack.mjs` và `.github/workflows/desktop-windows.yml` để build và đóng gói `desktop/dist/` vào `resources/app/dist/` trong ZIP portable. Đổi điểm vào **Thư viện** trong Electron sang giao diện cục bộ này; giữ cửa sổ học trực tuyến (`/hoc`) trong origin đã cấu hình và không gắn `preload.cjs` vào cửa sổ web.
2. **Truy cập tệp an toàn & giao thức `study-local://`:** Tiến trình chính xử lý chọn thư mục bằng hộp thoại Windows (nhớ và mở lại sau khi khởi động), liệt kê, tạo thư mục con, kéo thả, di chuyển và mở tệp bằng ứng dụng ngoài. Xác thực cửa sổ gọi (`senderFrame`) và đường dẫn sau khi phân giải (`realpath`) để chỉ truy cập trong cây thư mục đã chọn (chặn `..` và symlink thoát ra ngoài). Đăng ký custom protocol **`protocol.handle("study-local", ...)`** ánh xạ theo `itemId` có hỗ trợ `Range` header để stream PDF, video, audio và ảnh (không truyền tệp lớn dạng base64 qua IPC), đồng thời giữ `sandbox: true`, `contextIsolation: true` và cấu hình CSP phù hợp (`img-src 'self' study-local:; media-src study-local:; worker-src 'self'`). Tệp thả từ ngoài được sao chép vào thư viện theo thao tác rõ ràng, có xử lý trùng tên.
3. **Chỉ mục `.study-hub/` ghi nguyên tử:** Lưu chỉ mục có phiên bản trong thư mục con `.study-hub/` (`index.json` kèm `.bak` gần nhất), chứa ID bền vững, đường dẫn tương đối, ghi chú, nhãn, bộ sưu tập, vị trí đọc và Canvas. Ghi nguyên tử theo chu trình `write temp → fsync → rename` để tự phục hồi từ `.bak` nếu bị ngắt điện/tắt đột ngột. Tách dữ liệu người dùng tạo khỏi dữ liệu có thể quét lại. Hỗ trợ mục chỉ có liên kết (URL), ghi chú độc lập và Canvas.
4. **Theo dõi thay đổi & đổi tên ngoài ứng dụng:** Theo dõi thay đổi khi mở và quét đối chiếu khi khởi động lại. Giữ nguyên ID khi nhận diện chắc chắn tệp đổi tên/di chuyển (đối chiếu kích thước + dấu vân tay SHA-256). Tệp sao chép nhận ID mới. Khi ổ đĩa ngắt kết nối hoặc có nhiều bản giống nhau, cho liên kết lại và giữ thông tin cũ. Cập nhật quyết định kiến trúc Windows bằng ADR kế tiếp (`docs/architecture/decisions/004-desktop-library.md`) liên kết đến ADR-002.

**Đạt khi** mở được thư viện trong bản portable khi máy chủ tắt. Tạo thư mục, kéo tệp vào, gắn nhãn, ghi chú, thêm vào hai bộ sưu tập, đổi tên thư mục từ Explorer khi ứng dụng đóng. Mở lại thấy đúng tệp và quan hệ. Thử bỏ kết nối thư mục rồi kết nối lại; thử làm hỏng nửa chừng `index.json` và thấy tự phục hồi từ `.bak`. Kiểm tra cả mục PDF, video/audio (`Range`), URL, Canvas và kiểm tra `study-local://` từ chối truy cập ngoài thư mục gốc.

### 2. Xem trước Markdown và tạo nguồn cho bài tập

**Điểm bắt đầu.** `lib/detect.ts` nhận diện tệp Markdown. `components/detail/document-detail.tsx` đang có PDF, ảnh, audio. Trình đọc `app/hoc/markdown.tsx` dùng React Markdown và GFM, bỏ HTML thô, chặn ảnh và liên kết.

1. Dùng chung `react-markdown` + `remark-gfm` trong bundle `desktop/dist/`. Mở trực tiếp `.md` và `.markdown`, kể cả tệp bình thường không có YAML. Hiển thị tiêu đề, danh sách, bảng và khối mã; giữ nguyên quy tắc bỏ HTML thô và không tải tài nguyên mạng ngoài.
2. Thêm **Mở bằng trình soạn thảo**. Theo dõi thư mục cha kèm debounce để bắt chính xác thao tác lưu bằng cách thay thế tệp (`write temp + rename`) của các trình soạn thảo ngoài trên Windows (VS Code, Notepad++...) và giữ vị trí đọc khi có thể. Nếu tệp bị đổi tên hoặc xóa trong lúc xem, phản ánh đúng trạng thái.
3. Cho chọn đoạn văn bản trong bản xem trước và chuyển đoạn đó sang luồng soạn bộ bài (Gói 5). Payload chuyển đi chỉ chứa `{ snippet, sourceDocId, headingContext? }`, tách hoàn toàn mã nguồn tài liệu cục bộ khỏi đường dẫn Windows tuyệt đối. Xử lý tệp trống, lỗi đọc và ký tự tiếng Việt, tiếng Trung.

**Đạt khi** sửa một ô trong bảng bằng trình soạn thảo ngoài, lưu và thấy thay đổi trong cửa sổ đang mở. Chọn được đúng một đoạn có dấu tiếng Việt/tiếng Trung khi offline. Quan sát yêu cầu mạng để xác nhận thao tác mở, xem trước và chọn đoạn giữ toàn bộ nội dung ở máy.

### 4. Nhiều thẻ và nhiều câu hỏi trên một bài

**Điểm bắt đầu.** `lib/study/types.ts`, `content.ts`, `logic.ts`, `store.ts`, `review.ts`, `srs.ts`, `device.ts`, `exam-store.ts`, `report.ts`, `app/api/study/route.ts`, `app/hoc/{lesson,practice,review,rules,study,game}.tsx`. Hiện `Lesson.card`, `Lesson.question` và `Entry.key` là trường đơn; `Submission` chưa có `cardId` và `questionId`; `buildDeck()` giả định 1 topic = 1 thẻ.

1. **Mở rộng mô hình tương thích ngược:**
   - `Summary`: bổ sung `cardIds?: string[]`, `questionCount?: number` (giữ `cardId?`, `quiz` làm fallback cho catalog cũ).
   - `Lesson`: bổ sung `cards?: Card[]`, `questions?: Question[]` (giữ `card?`, `question?` làm fallback).
   - `Entry`: bổ sung `keys?: Record<string, { answer: string; explanation: string }>` (giữ `key?` làm fallback cho `StudyEdition` cũ).
   - `Submission`: bổ sung `cardId?: string`, `questionId?: string`. Cập nhật `replay()` đối chiếu chính xác cả payload cũ (không có `cardId`/`questionId`) lẫn payload mới để giữ tuyệt đối tính idempotent.
   - `review.ts` (`buildDeck()`), `srs.ts`, `device.ts`, `exam-store.ts`, `report.ts`: duyệt theo từng `cardId` trong `cardIds` thay vì 1 topic = 1 thẻ; cập nhật gói offline và giao diện học. Nội dung công bố từ Git tiếp tục theo ADR-003.
2. Cho chọn đúng câu hoặc thẻ khi học, chấm bằng phiên bản người học đã mở. Giữ đáp án trong phần dữ liệu máy chủ hoặc gói offline đúng quyền. Gửi lại cùng mã lượt chỉ tạo một kết quả, kể cả sau khi sửa đáp án ở bản mới.
3. Cập nhật `lib/study/content.ts` và bộ kiểm tra hợp đồng trong `kowledge-base/scripts/validate-content.mjs` (cùng tài liệu hợp đồng nếu cần) để cho phép nhiều `vocabulary`/`quiz` cùng `topicId`. Dùng fixture tổng hợp cho bài nhiều thẻ, nhiều câu; giữ nguyên giáo trình thực tế và lịch ôn đang có.

**Đạt khi** cùng một bản build đọc được một bài cũ (1 thẻ/1 câu) và một bài mới có ít nhất hai thẻ, ba câu hỏi. Trả lời câu cuối, ôn độc lập hai thẻ trên cùng một bài (cho 2 lịch `CardState` riêng), cập nhật bài rồi phát lại lượt chờ (cả `Submission` cũ lẫn mới). Kiểm tra đúng câu, điểm, phiên bản, hạn ôn và số lượt.

### 5. Soạn bộ bài cá nhân, duyệt và đồng bộ

**Điểm bắt đầu.** `app/hoc/draft.tsx` kiểm tra văn bản theo mẫu YAML qua máy chủ. Tái sử dụng cơ chế tài liệu cá nhân có phiên bản bất biến ở `lib/study/docs.ts`, `personal-store.ts`, hàng đợi ở `lib/study/sync.ts` và biên nhận trong `store.ts`.

1. **Soạn cục bộ không cần AI:** Từ đoạn đã chọn ở Gói 2, mở bản nháp cục bộ trong `.study-hub/drafts/`. Cho soạn tay hoặc dùng mẫu tạo thẻ hai mặt, bài điền khuyết, trắc nghiệm. Cho sửa, bỏ câu, xem đáp án và duyệt. Ví dụ dòng `"FIFO — nhập trước, xuất trước"` tạo một thẻ có mặt trước là `FIFO`.
2. **Gợi ý bằng AI tùy chọn & an toàn:** Nút **Gợi ý bằng AI** là hành động riêng, hiển thị chính xác đoạn sẽ gửi. Tắt mặc định khi thiếu biến môi trường nhà cung cấp phía server; giới hạn độ dài đoạn gửi (ví dụ ≤ 4.000 ký tự), áp dụng rate limit theo DB, giữ khóa API hoàn toàn ngoài renderer. Thiếu cấu hình, lỗi dịch vụ hoặc hủy yêu cầu vẫn dùng được mẫu cục bộ và giữ nguyên nháp. Dùng dịch vụ giả cho kiểm thử. Tuyệt đối không đưa đường dẫn Windows, tên tệp nguồn, tệp đầy đủ hay lịch sử học vào yêu cầu AI.
3. **Đồng bộ theo `StudyDoc` và xử lý khóa ngoại `StudyEdition`:**
   - Lưu bộ bài cá nhân đã duyệt trong `StudyDoc` với `key = "deck:" + deckId`, kế thừa khóa lạc quan `(ownerId, key, version)` và idempotency theo `(ownerId, id)`.
   - Lưu nháp bền vững ở Desktop và hiển thị trạng thái chờ, đã đồng bộ hoặc lỗi. Mất phản hồi gửi lại cùng mã thao tác không nhân đôi. Nếu hai thiết bị sửa cùng phiên bản, giữ bản sửa của người dùng và yêu cầu chọn cách hợp nhất trước khi ghi đè.
   - **Bịt bẫy khóa ngoại `StudyEvent.digest → StudyEdition.digest`:** Bảo đảm bản ghi `StudyEdition` baseline (cho `EMPTY.digest`) luôn được khởi tạo/upsert an toàn ngay cả trên DB chưa từng chạy `study:publish` từ `kowledge-base`; gắn `deckVersion` vào `Submission`/`Receipt` để `store.ts` luôn chấm lượt học (kể cả phát lại offline) theo đúng bản `StudyDoc(ownerId, "deck:"+deckId, deckVersion)` mà người học đã mở.
4. **Học trên mọi thiết bị & tùy chọn xuất sang `kowledge-base`:**
   - Mở bộ đã duyệt ngay trong kho bài của Web và điện thoại; đồng bộ lượt làm theo câu/thẻ và phiên bản. Việc đổi tên hoặc di chuyển tệp nguồn trên Desktop giữ nguyên mã bộ trên máy chủ.
   - Bổ sung nút tùy chọn **Xuất sang Markdown chuẩn v1** (`topic` + `vocabulary` + `quiz`) để người học có thể lưu những bộ bài chất lượng vào repo `kowledge-base` khi muốn mà không ép buộc cho luồng học hằng ngày.

**Đạt khi** hoàn tất một bộ bằng mẫu lúc tắt AI và hoàn tất bộ khác với AI giả lập (kiểm tra payload AI không chứa đường dẫn máy/lịch sử). Mất mạng sau khi duyệt và gửi lại vẫn chỉ có một bộ. Thử trên DB trống chưa publish catalog Git: tạo bộ bài v1, làm bài offline, nâng lên v2, đồng bộ lại -> không vỡ FK `StudyEvent.digest`, chấm đúng đáp án v1, chỉ 1 dòng. Kiểm tra nút xuất Markdown v1 vượt qua `kowledge-base/scripts/validate-content.mjs`. Phiên sai chủ bị từ chối.

### 7a. Đóng gói, hồi quy và nghiệm thu Đợt A (Desktop ↔ Điện thoại)

1. Điều chỉnh `tests/helper/helper.e2e.ts` và `tests/account/account.e2e.ts` tại những chỗ đang kỳ vọng cửa sổ thư viện Desktop đọc chung ghi chú từ máy chủ. Giữ ca kiểm tra dữ liệu học online bằng hai phiên. Thêm bộ test tự động cho:
   - Path jail & `Range 206` trên `study-local://`, đổi tên ngoài ứng dụng, phục hồi `.study-hub/index.json.bak`.
   - Đa thẻ/đa câu + tương thích ngược `replay()` với `Receipt` cũ.
   - Bộ bài cá nhân trên DB chưa publish catalog Git + ranh giới riêng tư AI.
2. Chạy đầy đủ lệnh kiểm thử từ `learning-platform`:
   - `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
   - `npm run test:e2e`, `npm run test:account`, `npm run test:helper`.
   - Build `desktop/dist/` và chạy `npm run desktop:pack` trên Windows; mở bản ZIP đã giải nén và chạy lại luồng Thư viện Desktop + xem Markdown + soạn nháp khi máy chủ tắt.
3. Nghiệm thu xuyên thiết bị trên dịch vụ HTTPS độc lập laptop (hoặc ghi rõ phần mới kiểm trên 2 phiên cùng máy nếu chưa mở dịch vụ độc lập): tạo & duyệt bộ bài tại Desktop -> đồng bộ xong -> tắt laptop -> làm câu trên điện thoại qua mạng riêng -> bật Desktop, đối chiếu ID, phiên bản, thời điểm và kết quả -> cập nhật `docs/quality/cross-device-acceptance.md`.

---

## Đợt B — Di chuyển dữ liệu cũ & Mở rộng luyện kỹ năng

### 3. Chuyển thư viện cũ và dọn có xác nhận

**Điểm bắt đầu.** `lib/study/backup.ts`, `lib/study/backup-files.ts`, `lib/study/usage.ts`, `lib/storage/`, `app/actions/items.ts`. Bản xuất hiện có chứa cả thư viện và phần học. Hàm `purgeItem` yêu cầu mục đã vào thùng rác và hiện bỏ qua lỗi xóa object. Sao lưu toàn bộ vẫn cần dùng cho phục hồi hệ thống.

1. Tạo endpoint và chức năng di chuyển riêng, giới hạn chặt theo quyền `STUDY_OWNER_ID`. Đọc ảnh chụp nhất quán (`RepeatableRead`) của đúng 7 bảng thư viện (`Item`, `Tag`, `ItemTag`, `Collection`, `CollectionItem`, `Note`, `Board`) và tệp liên quan. Giữ trạng thái lưu trữ, thùng rác, thứ tự bộ sưu tập, nội dung ghi chú, vị trí đọc và quan hệ Canvas. Loại tuyệt đối các bảng tài khoản và `Study*` khỏi thao tác dọn.
2. Hiển thị tên đích trước khi chép vì tên gốc có thể đã bị rút ngắn. Xử lý trùng tên, ký tự Windows và tệp thiếu. Ghi vào vùng tạm, đối chiếu kích thước, SHA-256 và quan hệ rồi đọc lại từ Desktop. Lưu kết quả từng mục để thử lại an toàn và tránh ghi đè tệp riêng đang có.
3. Báo **đã kiểm tra đủ**, **thiếu**, **sai lệch**, **đã thay đổi** và dung lượng tệp có thể dọn. Trình bày dung lượng DB riêng khi đo được. Lưu xác nhận theo danh sách mục và phiên bản đã đối chiếu. Khi người dùng bấm dọn, kiểm lại nguồn lẫn đích và loại mục đã thay đổi.
4. Sửa luồng dọn không bỏ qua lỗi xóa object; ghi nhận riêng kết quả xóa DB, object gốc và ảnh thu nhỏ. Nếu một phần lỗi, giữ trạng thái đủ để tiếp tục đúng phần còn lại. Giữ nhãn hoặc bộ sưu tập còn được mục khác sử dụng. Chỉ hiển thị đã dọn sau khi xác minh. Sau khi thư viện cũ trên máy chủ đã trống, trang `/` trên Web chuyển ưu tiên sang `/hoc` (chỉ hiển thị danh sách thư viện cũ nếu vẫn còn mục chưa dọn).

**Đạt khi** ngắt giữa lần chuyển, thử lại hai lần và thấy đúng một bản của mỗi mục. Thử tệp trùng tên, hỏng một byte, object thiếu, nguồn thay đổi sau đối soát, hủy xác nhận và lỗi xóa object — mọi trường hợp phải hiện đúng trong báo cáo. Trước khi bật tính năng dọn, chứng minh phục hồi được từ bản sao với quan hệ nguyên vẹn. Trên dữ liệu thử, so bộ bài, lịch sử học, ghi chú và quan hệ trước/sau. Khi phát hành, di chuyển dữ liệu thật là thao tác người dùng thực hiện trong ứng dụng.

### 6. Luyện theo kỹ năng dựa trên phần đã có

Đọc `docs/product/specs/desktop-practice.md`, `app/hoc/{practice,passage,order,review,game,report}.tsx` và các mô-đun tương ứng ở `lib/study/`. Mở lối vào **Luyện theo kỹ năng** từ giao diện học, cho thấy dạng nào có dữ liệu, cần học bài nào trước và cách bắt đầu. Dùng chung danh tính, lịch ôn và kết quả với bài gốc. Các trường mở rộng mới (`wordFamily`, `synonyms`, `collocations`, `cloze`, nguồn nghe) là tùy chọn để bộ bài cũ thiếu dữ liệu vẫn chạy mượt các chế độ cơ bản.

| Nhóm | Việc giao Claude | Cách nghiệm thu |
|---|---|---|
| Từ vựng | Dùng lại thẻ và trò ghép cặp. Bổ sung đoán nghĩa, họ từ, đồng nghĩa, cụm từ với đáp án được duyệt. | Chọn đúng nghĩa theo ngữ cảnh. Bộ thiếu dữ liệu họ từ vẫn dùng được các dạng khác. |
| Gõ | Dùng lại gõ theo mẫu, gõ nhớ và xử lý IME. Thêm thử thách tốc độ và luyện lại mục sai. | Enter chọn chữ Hán không nộp bài sớm. Đo tốc độ và độ chính xác. Kết quả trò chơi không làm thay đổi lịch ôn nếu người học chỉ chép mẫu. |
| Nghe | Dùng lại nghe chép và điền. Bổ sung câu hỏi nghe hiểu khi bài có nguồn nghe phù hợp. | Có thể nghe lại và trả lời nhiều câu. Khi thiếu âm thanh, giao diện nêu rõ điều kiện và giữ các chế độ học còn dùng được. |
| Đọc và ngữ pháp | Tra từ theo đoạn, nhiều câu đọc hiểu, điền khuyết, xếp câu và tìm lỗi có đáp án. | Mỗi câu có kết quả riêng. Có thể quay về đoạn gốc và luyện lại câu sai. |
| Ôn tập và động lực | Dùng lại lịch ôn, XP ghép cặp và hoạt động theo ngày. Bổ sung luyện theo nhóm lỗi, điểm yếu, chuỗi ngày, mục tiêu và thử thách theo phạm vi đã chốt. | Cùng mã lượt gửi lại không nhân đôi điểm. Kiểm tra ngày theo múi giờ tài khoản và kết quả khi làm lại. Giữ lịch thẻ cũ. |

Nói và viết là chủ đề kiến thức trong trình đọc. Dùng dữ liệu kiểm thử cho cách luyện mới, để việc thu thập dữ liệu và soạn bài thật sang đợt sau.

### 7b. Hồi quy và nghiệm thu tổng thể sau Đợt B

1. Bổ sung ca E2E cho luồng di chuyển & dọn có xác nhận (kể cả hành vi `/` trên Web ưu tiên về `/hoc` khi kho cũ trống) và 5 nhóm luyện theo kỹ năng.
2. Chạy lại toàn bộ bộ lệnh kiểm thử tại `learning-platform` (`lint`, `typecheck`, `test`, `build`, `test:e2e`, `test:account`, `desktop:pack`, `test:helper`) và kiểm tra CI xanh trên `.github/workflows/ci.yml` và `.github/workflows/desktop-windows.yml`.
3. Cập nhật biên bản nghiệm thu trong `docs/quality/cross-device-acceptance.md` và `docs/engineering/first-release.md`. Nếu môi trường chưa có điện thoại hoặc máy chủ độc lập, ghi rõ phần đã xác minh bằng hai phiên trên cùng máy và phần còn chờ. Nếu gói mới gặp lỗi, giữ dữ liệu nguồn chưa dọn, cho tiếp tục từ báo cáo và phục hồi trên bản thử riêng.

## Bàn giao sau mỗi gói việc

Ghi ngắn gọn hành vi người dùng đã dùng được, tệp chính đã đổi, lệnh kiểm thử cùng kết quả, lỗi còn mở và gói việc tiếp theo. Nếu dữ liệu sử dụng hoặc hợp đồng nội dung thay đổi, cập nhật tài liệu và ví dụ kiểm thử liên quan trong cùng thay đổi. Chỉ ghi “đã nghiệm thu trên hai thiết bị” khi có kết quả từ điện thoại thật và máy chủ độc lập.
