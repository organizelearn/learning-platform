# LearnAndType · Kiểm kê và chuyển dữ liệu

> Một phần · Rà soát 26/12/2026 · Nguồn desktop cũ trong workspace, chưa chạy hoặc nhập dữ liệu cá nhân
> Căn cứ từ [manifest](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/package.json), [schema Dexie](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/db/schema.ts), [BackupFile](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/db/repo.ts) và [kiểu dữ liệu](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/types.ts). Cập nhật khi đổi snapshot nguồn, gói hoặc có bản xuất kiểm chứng.

## Đã có trong bản nguồn cũ

### Lấy lại mã cũ

Mã cũ đã gỡ khỏi nhánh main, giữ nguyên ở tag `archive/learn-and-type-ref` (commit `e69809c`). Chỉ cần khi `legacy:import` báo thiếu từ gốc.

```powershell
git archive -o .storage/legacy.tar archive/learn-and-type-ref LearnAndType-main
tar -xf .storage/legacy.tar -C .storage
npm run legacy:import -- <tệp> --profile <tên> --builtin .storage/LearnAndType-main
```

### Thành phần

`LearnAndType-main/` không có Git riêng. Manifest 0.1.0, Electron, React, TypeScript, Vite, Zustand, Dexie, ts-fsrs 5.4.2, Vitest. [Main](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/main/index.ts) quản lý cửa sổ, khay, tra nhanh, phím tắt và đăng nhập Windows qua [preload](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/preload/index.ts). [Router](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/App.tsx) dùng HashRouter. [Builder](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/electron-builder.yml) nhắm NSIS. Các script dev, build:win, typecheck và test thuộc dự án cũ. predev và prebuild có thể tái tạo gói, không chạy khi kiểm kê. Có 33 file *.test.ts dưới src, chưa có kết quả chạy.

| Tập | Bằng chứng tĩnh | Ý nghĩa |
| --- | --- | --- |
| Từ cơ bản | [BUILTIN_TOPICS](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/data/builtin/index.ts) phiên bản 2, [test](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/data/builtin/builtin.test.ts) và 18 danh sách × 20 từ | 360 dòng từ, khác mô tả 12 chủ đề trong README cũ. Chưa xác minh bản cài cá nhân |
| Luyện thi và cụm từ | [vocab](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/vocab/README.md) có CSV TOEIC, IELTS, idioms. [packEntities](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/core/packs.ts) tạo ID theo gói | Phân biệt nguồn soạn sẵn, gói sinh, bản tự nhập và quyền phân phối. Không đưa hàng loạt vào Git nội dung |
| Câu và đoạn | [loadTextSets](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/data/texts/index.ts), 5 JSON gồm daily 110, toeic 100, ielts 100, passages-basic 25, passages-advanced 25 | 360 mục nguồn, độc lập với 360 từ và 276 chủ đề giáo trình. Không cộng thành số bài đã học |
| Dữ liệu tại máy | LearnDB tên learn-and-type, version 3, 11 bảng, cài đặt ở [settingsStore](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/store/settingsStore.ts) | Không có bằng chứng về số lượt thực, bản cài, dữ liệu tài khoản hay lịch cá nhân |

## Hợp đồng chuyển một chiều dự kiến cho US-01

Phân biệt phiên bản DB 3 và JSON `app = LearnAndType`, `version = 1`, exportedAt thời gian mili giây. [exportBackup, isBackupFile và importBackup](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/db/repo.ts) cho thấy export chỉ lấy topics, words, texts có isBuiltIn false, còn progress và lịch sử có thể trỏ vào nội dung dựng sẵn. meta, cấu hình cục bộ và danh mục gói cài không nằm trong BackupFile. isBackupFile chỉ kiểm sơ bộ. importBackup cũ xóa nhiều bảng và lọc tiến độ theo ID còn tồn tại, không dùng để thử trên hồ sơ đang học.

| JSON cũ | Đích dự kiến | Quy tắc bảo toàn |
| --- | --- | --- |
| topics, words | Kho cá nhân theo chủ, bản nháp Topic và Vocabulary chỉ khi người dùng chọn xuất bản | Giữ ID cũ, topicId, word, meaningVi, IPA, loại từ, ví dụ và bản dịch, CEFR, tags, họ từ và nguồn. Không tự công khai từ riêng hay tự gộp đồng âm |
| images | Tệp riêng và liên kết ảnh theo LegacyMap | Kiểm MIME, dung lượng và checksum trên bản sao. Không tải URL lạ. Thiếu tệp ghi lỗi và giữ tham chiếu |
| sessions | PracticeSession | Không dùng bảng Session của Better Auth. Giữ loại phiên, thời điểm, chế độ chỉ chữ và số tổng hợp gốc |
| attempts | PracticeAttempt | Giữ id, sessionId, wordId, mode, correct, hinted, errors, durationMs, at. Tách dữ liệu trả lời sai và wrongKeys riêng theo chính sách chủ |
| progress | ReviewSnapshot theo wordId | Giữ box, status, correct, wrong, firstLearnedAt, masteredAt, nextReviewAt và các trường FSRS nếu có. Không quy mastery thành điểm thi |
| texts?, textProgress?, textAttempts? | Passage, ReviewSnapshot theo textId, PracticeAttempt theo câu | Giữ thứ tự câu, bản dịch, câu hỏi và chỉ số đáp án, bestAccuracy, modesDone, index, accuracy, wrongWords. Thiếu mảng là không có trong bản xuất, không được xóa đích |
| notes? | Ghi chú cá nhân có Markdown gốc và bản hiển thị đã lọc | Giữ tags, pinned, thời điểm, liên kết từ, note và text. Note hiện tại yêu cầu itemId và TipTap JSON, cần tạo Item riêng và giữ bản Markdown để đối chiếu |
| meta và cài đặt ngoài JSON | Chọn lại thủ công theo từng thiết bị | Xác nhận gói, thuật toán, mục tiêu học và ngày thi. Không sao chép localStorage, khóa AI, clipboard, quyền tự mở hay phím tắt |

## Trình tự kiểm tra và quay lui

1. Đóng phiên luyện trước khi xuất để tránh lệch giữa các lần đọc bảng. Làm việc trên bản sao được phép, không yêu cầu đưa file cá nhân vào repo. Chốt mã hồ sơ nguồn ổn định cho các lần xuất tăng dần. Kiểm app, version, mảng bắt buộc, kiểu từng dòng, timestamps, khóa và quan hệ. Chưa có file thật thì chỉ chạy thử sau này trên dữ liệu giả.
2. Dựng từ điển ID cùng bản đã dùng. [builtinEntities](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/data/builtin/index.ts) dùng topicId và slug từ, [packWordId](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/core/packs.ts) dùng tiền tố pack, tên gói và slug, [textSetEntities](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/core/texts.ts) ghép mã bộ và mã mục. Không dùng slug tiếng Anh để tạo ID chữ Hán. Nếu gói thiếu, lập danh sách chưa khớp, bảo lưu nguyên dòng và dừng chuyển thật.
3. Ánh xạ bằng (hồ sơ nguồn, loại bảng, khóa cũ) → ID mới. Không dùng ngày xuất làm mã hồ sơ. session 1, attempt 1 và textAttempt 1 khác nhau. Dòng thiếu khóa hoặc trùng khóa khác payload cần quyết định, không đoán. Tạo theo thứ tự nội dung, tệp, phiên, lượt, snapshot và liên kết. Lưu thời điểm UTC với múi giờ nguồn đã xác nhận.
4. Khởi tạo lịch từ snapshot một lần. Lượt lịch sử chỉ cho tra cứu, không phát lại qua thuật toán làm thay đổi hạn. Các lần luyện mới nối tiếp sau mốc chuyển. Không suy ra thuật toán của từng từ chỉ từ giá trị mặc định.
5. Đối chiếu từng bảng theo phương trình số dòng nguồn = đã khớp + cách ly, yêu cầu 0 dòng cách ly trước chuyển. Nhập lại không tăng số ID. Giữ app cũ nguyên trạng, thử mở lại và đối chiếu 1 từ thường, 1 từ trong pack, 1 đoạn, 1 ghi chú, 1 thẻ đến hạn. Lệch thì cô lập đích và theo [runbook](../operations/runbook.md).

Xem [thiết kế desktop mới](../product/specs/desktop-practice.md) và [TC-01](../quality/test-plan.md).
