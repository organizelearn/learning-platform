# Hợp đồng đọc ghi và phục hồi đồng bộ

> Đề xuất · Rà soát 26/12/2026 · Import, lượt học, lịch, xóa và hàng đợi
> Căn cứ từ [dữ liệu](data-model.md), [hợp đồng nhập](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md) và [quyền](security.md). Cập nhật khi đổi API, schema, xử lý lỗi hoặc nền desktop.

Hiện có GET/POST [Better Auth](../../app/api/auth/%5B...all%5D/route.ts) và POST [presign](../../app/api/upload/presign/route.ts) nhận ids từ 1–50 UUID, trả targets đọc từ Item. Các thao tác mới dưới đây là hợp đồng logic cho server actions và truy vấn cùng origin. Phần đang chạy dùng `/api/study` và `/api/library-move`.

| Thao tác dự kiến | Vào | Thành công và bất biến |
| --- | --- | --- |
| previewImport / applyImport | Snapshot commit, files, batchId, catalogVersion và digest khi xác nhận | Báo cáo diff theo hợp đồng. Xác nhận kiểm lại quyền, nội dung và phiên bản, dùng transaction toàn lô |
| listContent / history | Bộ lọc, cursor, giới hạn 20 | Chỉ bản published cho kho. Lịch sử có thể đọc bản ghim đã ẩn. Cursor theo occurredAt và attemptId giảm dần cho lịch sử |
| submitAttempt | clientOpId bằng attemptId, deviceId, contentId, version, kind, response nếu cần, occurredAt | Kiểm revision, ghi lượt và Receipt nguyên tử. Trả ID, version, receivedAt, score nếu có và giải thích được phép |
| savePlan / undoPlan | clientOpId, planId, baseVersion, bản bước hoặc version cần phục hồi | So version trong transaction, kiểm quyền và khóa, tạo revision và Receipt. Xung đột trả bản hiện tại và conflictId |
| refresh | Lần mở, focus, sau ACK hoặc chủ động làm mới | Đọc lại Plan hiện hành, catalogVersion, thẻ đến hạn và trang lượt gần nhất. Phân trang tiếp theo nhu cầu, không dùng đồng hồ client làm mốc đồng bộ |

```mermaid
sequenceDiagram
  actor U as Chủ
  participant C as Web
  participant S as Next
  participant D as PostgreSQL
  U->>C: Chọn checkout và commit
  C->>S: Xem trước snapshot
  S->>D: Đọc catalog và version
  S-->>C: Diff, lỗi và digest
  alt Có lỗi hoặc hủy
    C-->>U: Giữ nguyên dữ liệu
  else Xác nhận
    C->>S: Lô đã duyệt và version gốc
    S->>D: Kiểm bản gốc và ghi nguyên lô
    D-->>S: Biên nhận hoặc STALE
    S-->>C: Tổng thay đổi hoặc xem lại
  end
```

## Giao nhận và chống trùng

```mermaid
sequenceDiagram
  participant W as Điện thoại
  participant S as Dịch vụ
  participant D as DB chính
  participant P as Windows
  W->>S: Nộp lượt A khi Windows tắt
  S->>D: Ghi A và biên nhận cùng transaction
  D-->>S: Đã ghi
  S--xW: Mất phản hồi
  W->>S: Gửi lại A cùng payload
  S->>D: Tìm biên nhận theo chủ và ID
  D-->>S: Kết quả cũ
  S-->>W: ACK cho A
  P->>S: Mở lại và đọc lịch sử
  S->>D: Đọc các lượt đúng chủ
  D-->>S: Một lượt A
  S-->>P: A và điểm theo bản ghim
```

Xác thực trước cả khi đọc Receipt. So digest trên payload chuẩn hóa, bỏ metadata vận chuyển như số lần retry. Cùng ID khác payload trả CONFLICT. Hai yêu cầu đồng thời dựa vào unique trong DB, bên không ghi được đọc lại biên nhận sau rollback. Nếu ID mới mà revision đã retired, giữ nháp và yêu cầu xem lại. Bản cũ vẫn published khi mở nhưng đã có bản mới thì chấm theo bản ghim còn được phép. Không đổi ngầm đáp án.

**Thứ tự áp dụng lô**. Lưu biên nhận theo batchId và digest. Gửi lại cùng batchId thì đọc kết quả cũ trước khi so catalogVersion, kể cả khi giao dịch trước đã tăng version. Cùng batchId sai digest thì từ chối. Lô mới không thay đổi nội dung hay đường dẫn giữ nguyên catalogVersion. Khi cần sửa nội dung sau nhập, công bố revision cao hơn theo hợp đồng, không sửa trực tiếp DB.

M2 lưu payload và ID vào outbox trước khi thông báo đã lưu trên máy. Gửi tuần tự theo thực thể, ưu tiên lượt học độc lập. Ghi acked và cập nhật cache trong một giao dịch local rồi dọn payload đã xác nhận. Khi mở lại, sending không có ACK quay về pending. Retry lỗi mạng và lỗi tạm sau 2, 4, 8, 16, 32 giây kèm jitter, sau đó dừng chờ nút thử lại. Với giới hạn tốc độ, tôn trọng thời gian chờ dài hơn. Mất mạng dừng bộ đếm. Quota khóa thì không retry. Lỗi dữ liệu, sai chủ, hết phiên hoặc client cũ chuyển blocked, hiển thị cách sửa. Không tự bỏ thao tác.

## Phiên luyện LearnAndType kế thừa

Dùng cùng Receipt và outbox cho thao tác ghi PracticeAttempt. Tạo clientOpId bằng ID lượt, ghi trước khi gửi. Máy chủ kiểm quyền phiên luyện, phase, subjectId và revision, chấm lại câu xác định, ghi lượt, biên nhận và vị trí tiến tới trong một transaction. Hai máy nộp hai lượt khác nhau thì giữ cả hai. Không lùi cursor vì gói tin đến muộn. Khi hai thiết bị cùng sửa thứ tự queue, giữ hai bản và yêu cầu chọn. Chỉ tính lại lịch cho lần kiểm tra có quyền cập nhật theo [bộ lập lịch](../engineering/learning-engine.md). Không ghi lại lượt cũ từ snapshot.

## Đã có · Bộ bài và chuyển thư viện

**Bộ bài.** Ứng dụng Windows ghi nháp ra đĩa trước, rồi gửi `{op: "deck", id, key, baseVersion, owner, value}` tới `POST /api/study?my`. Gửi lại cùng `id` thì nhận lại kết quả cũ. Sai `baseVersion` thì trả 409 để người học ghép. `owner` khác chủ phiên thì từ chối. Lượt học trên bộ bài mang `deckVersion`, nên câu làm offline ở bản 1 vẫn chấm theo bản 1 khi đã có bản 2.

**Trò chơi.** `op: "speed"` và `op: "game"` cũng gửi lại được theo `id`, không cộng điểm hai lần.

**Chuyển thư viện.** `GET /api/library-move` trả ảnh chụp nhất quán của 7 bảng thư viện kèm dấu đối chiếu từng mục. `?file=` trả tệp, `?check=` xem lại một mục. `POST` với `op: "clean"` dọn một mục theo dấu đối chiếu. Mục đã đổi thì trả `changed` và giữ nguyên. Còn lại thì xóa tệp gốc, ảnh thu nhỏ rồi tới bản ghi, trả `done` hoặc `partial`. `op: "groups"` dọn nhãn và bộ sưu tập không còn mục nào dùng. Lỗi ở giữa thì bản ghi còn lại để dọn tiếp.

## Xung đột và xóa

```mermaid
sequenceDiagram
  participant A as Web
  participant S as Next và DB
  participant B as Windows
  A->>S: Lưu trên v4
  S-->>A: v5
  Note over B: Nháp offline từ v4
  B->>S: Gửi nháp với baseVersion 4
  S-->>B: Conflict và v5
  B->>B: So sánh và chọn từng bước
  B->>S: Xác nhận với ID mới trên v5
  S-->>B: v6 nếu chưa đổi
```

Giữ v4, v5 và nháp cả khi đóng màn hình. Chọn cloud thì đánh dấu đã giải quyết, lưu dấu vết nháp. Chọn ghép hoặc nháp phải kiểm lại khóa, ngân sách và prerequisite. Nếu đã có v6 khi gửi, lặp lại trên v6. Không dùng thời điểm ghi cuối để chọn bản thắng. Undo cũng dùng baseVersion mới, không xóa lịch sử.

Plan xóa mềm tạo revision đánh dấu deletedAt, gửi trạng thái này tới thiết bị khi refresh, chặn nháp cũ tự làm sống lại. Khôi phục có xác nhận tạo version tiếp. Nội dung theo retired của Git. Attempt không xóa khi đổi bài, đính chính bằng lượt tham chiếu cũ. Item dùng cơ chế hiện hữu, chặn purge trong phạm vi học cho tới khi có sao lưu, xác nhận và đối soát blob.
