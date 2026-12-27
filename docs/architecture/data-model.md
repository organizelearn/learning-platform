# Mô hình dữ liệu và từ điển

> Đề xuất · Rà soát 26/12/2026 · PostgreSQL hiện tại, phần mở rộng và dữ liệu cục bộ
> Căn cứ từ [schema](../../prisma/schema.prisma), [SQL init](../../prisma/migrations/20260730024528_init/migration.sql) và [hợp đồng nhập](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md). Cập nhật khi thay trường, khóa, chỉ mục, nguồn hoặc thời hạn lưu.

## Đã có trong Git

Tên model theo Prisma. ID bắt buộc kiểu String, [newId](../../lib/ids.ts) sinh UUIDv7 nhưng DB không buộc mọi ID cùng dạng. Dấu ? chỉ nullable. Thời điểm kiểu DateTime. Xem schema cho mặc định chi tiết.

| Bảng | Trường quan trọng và quan hệ | Ràng buộc và chỉ mục |
| --- | --- | --- |
| Item | type enum document/video/image/book/note/board, title String, description?, url?, storageKey?, mime?, thumbnailUrl? String, size? Int byte, favorite Boolean, archivedAt?, deletedAt?, meta JSON, enrichStatus enum pending/done/failed, enrichError? String | PK id, createdAt, updatedAt. Index type, updatedAt, deletedAt, lastOpenedAt và bộ type/deletedAt/updatedAt |
| Item tiến độ | progressCurrent?, progressTotal? Int theo trang tài liệu/sách hoặc giây video, lastOpenedAt? | Chưa có luồng cập nhật đầy đủ. Không suy ra điểm học |
| Tag, ItemTag | name String unique, color String, deletedAt?, createdAt. Bảng nối itemId, tagId | PK cặp, index tagId, Tag có index deletedAt |
| Collection, CollectionItem | name String, description? String, deletedAt?, createdAt, updatedAt. Nối collectionId, itemId, order Int | PK cặp, index itemId và collectionId/order |
| Note | itemId, content JSON TipTap, contentText String, anchor? JSON, deletedAt?, createdAt, updatedAt | Index itemId/deletedAt, deletedAt, updatedAt. content là bản chuẩn, text dùng tìm |
| Board | itemId, nodes và edges JSON mặc định mảng, updatedAt | itemId unique. Xóa cứng Item cascade tới Board, Note và bảng nối |
| User, Session, Account | user.email unique, session.userId, expiresAt, token unique, account.userId và providerId | FK về user, bảng auth tách biệt. Không đưa thông tin xác thực vào export |
| Verification, RateLimit | identifier, value, expiresAt và key, count Int, lastRequest BigInt tương ứng | Model ánh xạ verification, rateLimit, không phải lịch sử học |

SQL bổ sung GIN Item_search_idx, Note_search_idx và Item_title_trgm_idx. Item và các bảng thư viện không có ownerId. [getDb](../../lib/db.ts) lọc deletedAt ở một số truy vấn, không phải chính sách quyền.

## Đề xuất · Quan hệ bổ sung

```mermaid
erDiagram
  User ||--o{ Device : trusts
  User ||--o{ Goal : sets
  User ||--o{ Attempt : submits
  Content ||--|{ ContentRevision : versions
  ContentRevision ||--o{ Attempt : grades
  Content ||--o{ GoalTopic : covers
  Goal ||--o{ GoalTopic : maps
  Plan ||--|{ PlanRevision : retains
  Plan ||--o{ Conflict : compares
  User ||--o{ Plan : owns
  Blueprint |o--o{ Goal : guides
  Goal ||--o{ MockRun : measures
  MockRun ||--o{ ErrorLog : explains
  ContentRevision ||--o{ LabRun : checks
```

Tất cả bắt buộc trừ ?. U = UUID sinh trước khi gửi, S = text không trắng, N = số nguyên, T = timestamp UTC, D = ngày lịch, J = JSON kiểm bằng schema theo loại. ownerId lấy từ User.id của phiên, bắt buộc cho mọi bảng cá nhân, dẫn xuất qua cha khi không lặp cột. PK id U nếu không ghi khác. Version bắt đầu 1, tăng đúng một với lịch, tăng đơn điệu với nội dung. Dùng FK chặn xóa revision có lịch sử.

| Nguồn và thực thể | Trường và validation | Khóa, cách đọc |
| --- | --- | --- |
| DB · Settings, Device | Settings(ownerId, timezone S IANA, version N). Device(id, ownerId, trusted Boolean, revokedAt? T, lastSyncAt? T) | PK Settings theo ownerId, index Device(ownerId,revokedAt). Quyền tin cậy yêu cầu bằng chứng tại máy |
| Git → DB · Content | id S theo hợp đồng, kind S cố định, currentVersion N | PK id trong một kho. FK tới revision hiện hành kiểm tra cuối giao dịch để cho phép tạo đồng thời |
| ContentRevision | contentId S, version N, schemaVersion N, title/lang/level/status/source S, reviewedAt D, tags S[], payload J, body S, digest S, commit S | PK (contentId,version), digest không phải ID. Index tiêu đề chuẩn hóa và tags, lọc current và published |
| Catalog | id S của kho, version N khởi đầu 0 | Một dòng mỗi kho. catalogVersion là version này, tăng 1 khi công bố lô thay đổi |
| ImportBatch, SourceLocation | batchId U, commit S, digest S, catalogVersion N, appliedAt T, counts J không âm. Location(contentId S, path S, commit S) | PK batchId, PK location theo contentId, unique path hiệu lực. Khóa hàng catalog khi tăng version |
| Attempt | attemptId U, ownerId S, deviceId U, contentId S, version N, kind complete/quiz/recall, response? S, score? N 0 hoặc 1, occurredAt T, receivedAt T, replacesId? U, digest S | PK attemptId, FK revision, index (ownerId,occurredAt,attemptId) và (ownerId,contentId,version). complete không cần response, recall dùng remember/forget, quiz chấm server |
| CardState | ownerId, contentId S, streak N ≥0, dueOn D, lastAttemptId U | PK (ownerId,contentId), index ownerId/dueOn. Dẫn xuất từ lượt, có thể dựng lại |
| Goal, GoalTopic | Goal(id, ownerId, name S, type language/skill/theory/practical/mixed, priority N 1–3, examDate? D, blueprintId? U, version N). GoalTopic(goalId U, contentId S, section S) | PK nối ba trường, chỉ topic, section mặc định general. Index ngược contentId. Tính DISTINCT theo mục tiêu |
| Plan, PlanRevision | Plan(id, ownerId, version N, deletedAt? T). Revision(planId U, version N, baseVersion N, sourcePathId? S, sourcePathVersion? N, steps J, budget J, reason S, algorithmVersion S, previewAt T, createdAt T) | PK revision (planId,version), base 0 khi tạo. steps có stepId U, contentId, goalIds U[], date D, phút 1–240, locked Boolean, order N ≥0. budget 0–1440 phút/ngày theo thứ và ngoại lệ ngày |
| Conflict, Receipt | Conflict(planId U, baseVersion N, remoteVersion N, draft J, resolvedAt? T). Receipt(ownerId, clientOpId U, digest S, result J, at T) | Index conflict chưa xử lý theo planId. PK Receipt(ownerId,clientOpId), giữ cùng lịch sử thao tác |
| M3 · Blueprint | id, organization S, code S, version S, source S, effectiveOn D, sections J gồm mã và weight N | Unique code/version, tổng trọng số 100, không sửa khi đã dùng |
| M3 · MockRun, ErrorLog, LabRun | MockRun(goalId U, blueprintId U, questions J ghim revision, startedAt/deadline T, answers J, submittedAt? T, score? N 0–100). ErrorLog(runId U, questionId S, category S). LabRun(contentId S, version N, goalId U, checks J boolean[], evidence? S, at T) | Unique lỗi (runId,questionId), index goalId/thời gian, đủ số check mới ghi đạt |
| Máy · Outbox | clientOpId U, ownerId S, kind S, payload J, baseVersion? N, state S, tries N ≥0, nextAt? T | PK clientOpId, index ownerId/state/nextAt. Giữ tới ACK hoặc quyết định loại bỏ |
| Chuyển tiếp và vận hành | LegacyMap(source S, oldId S, kind S, newId S). ExportManifest(schemaVersion N, snapshotAt T, counts J, files J). UsageGate(service S, measuredAt T, state S, ratio N 0–100) | PK LegacyMap theo bộ nguồn/ID cũ/loại. Manifest trong bản sao riêng, giới hạn theo dịch vụ và kỳ, không lưu credential |

Trong v1, một catalog chỉ nhận một kho nguồn. Content không đổi chủ theo máy. Các quan hệ dẫn xuất được dựng từ revision hiện hành. Dùng ownerId xuyên suốt truy vấn cá nhân. Version của nguồn mẫu đi cùng sourcePathId, cả hai để trống cho lịch tự tạo. Goal không bắt buộc blueprintId cho mục tiêu ngoại ngữ hoặc kỹ năng. Trong bảng ER, quan hệ Blueprint là tùy chọn ở phía Goal.

## Phần luyện ngoại ngữ và dữ liệu chuyển tiếp

Các bảng đề xuất này tách phiên luyện khỏi phiên đăng nhập. Các trường riêng của hồ sơ Anh–Trung được kiểm theo [hợp đồng nội dung](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md). Nếu nhập kèm giáo trình, lưu nội dung từng vai trò đã duyệt, digest và đường dẫn theo revision. Bổ sung scope S vào ImportBatch để tránh coi mốc khác là bị xóa.

| Thực thể | Trường và kiểm tra | Khóa và cách dùng |
| --- | --- | --- |
| PracticeSession | id U, ownerId S, deviceId U, targetLang en/zh, mode S, queue J, cursor N ≥ 0, startedAt T, endedAt? T, version N | Index ownerId/startedAt. Queue ghim ID và revision, lưu vị trí tiếp tục, có cờ chỉ chữ |
| PracticeAttempt | id U, sessionId U, subjectId S, version N, mode S, phase copy/test/correction, branch? academic/general, index? N, correct? Boolean, hinted Boolean, errors N, durationMs N, accuracy? N 0–100, at T, retryOf? U | Unique id. Index sessionId/at và subjectId/at. Lưu tối thiểu, câu tự luận chưa chấm để null. Bản trả lời và lỗi chi tiết chỉ giữ riêng theo lựa chọn |
| Passage | subjectId S, version N, targetLang S, segments J theo thứ tự gồm câu, bản dịch tùy chọn, liên kết nguồn | PK subjectId/version. Dựng từ bài có cấu trúc hoặc bản chuyển tiếp, giữ index câu qua từng revision |
| ReviewSnapshot | ownerId S, subjectId S, sourceProfile S, asOf T, algorithm S, algorithmVersion S, state J, nextReviewAt T | PK ownerId/subjectId/asOf. Giữ state FSRS hoặc Leitner gồm box, số lần đúng/sai, stability, difficulty, lapses, reps nếu có. Thiếu thông tin gắn unknown, chờ xác nhận |

subjectId tham chiếu nội dung theo loại đã kiểm, ID cá nhân được ánh xạ qua LegacyMap. ID nguồn phải có namespace theo loại để phân biệt word và text. Không dùng PracticeAttempt thay Attempt loại complete, quiz hoặc tự đánh giá. Ghi chú cá nhân dùng Item và Note như [bảng chuyển đổi](legacy-desktop.md). Chưa có migration cho các bảng mới.

## Đã có · Bộ bài, kỹ năng và dữ liệu trên máy

| Nơi lưu | Nội dung | Quy tắc |
| --- | --- | --- |
| `StudyDoc`, khóa `deck:<uuid>` | Bộ bài cá nhân theo phiên bản. Mỗi lần duyệt thêm một bản | Máy chủ dựng bài và chấm từ đúng phiên bản. Không cần catalog Git |
| `StudyEvent.payload` | Thêm `deckVersion`, `cardId`, `questionId` và `skill` | Tùy chọn. Lượt cũ không có `skill` được tính là câu đọc hiểu |
| `StudyDoc`, khóa `game` | Số lần chơi, điểm chơi và kỷ lục tốc độ từng ngôn ngữ | Tách khỏi lịch ôn, điểm thi và báo cáo |
| `StudyDoc`, khóa `settings` | Thêm `dailyGoal` từ 1 đến 200 | Bỏ trống là không đặt mục tiêu |
| `.study-hub/drafts/` | Mỗi tệp là một bản nháp, bản đã duyệt và mã lần gửi | Tên tệp nguồn chỉ nằm ở đây |
| `.study-hub/move.json`, `.study-hub/moved/` | Sổ chuyển thư viện cũ và bản ghi gốc từng mục | Giữ để đối chiếu, làm tiếp và phục hồi |

Thẻ có thêm `wordFamily`, `synonyms`, `collocations` và `cloze`. Câu hỏi có thêm `skill` (`reading`, `grammar`, `error`, `listening`) và `listen`. Tất cả là tùy chọn. Tên khóa trong Markdown nằm ở [hợp đồng nội dung](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md). Không có migration mới. Chuỗi ngày, số mục trong ngày, câu sai và bài yếu được tính lại từ lượt học, không lưu riêng.

## Ví dụ giả · bản ghi sau ACK

```json
{
  "attemptId": "0194610e-12a0-7000-8000-000000000001",
  "ownerId": "demo-owner",
  "deviceId": "0194610e-12a0-7000-8000-000000000002",
  "contentId": "quiz-first",
  "version": 1,
  "kind": "quiz",
  "response": "A",
  "score": 1,
  "occurredAt": "2026-12-26T03:00:00Z",
  "receivedAt": "2026-12-26T03:00:02Z",
  "digest": "demo-payload-fingerprint"
}
```

Tên chủ và dấu vân tay chỉ minh họa. Ví dụ tham chiếu [quiz-first](https://github.com/organizelearn/kowledge-base/blob/main/examples/quiz-first.md). Không lấy score, ownerId hay receivedAt từ client.
