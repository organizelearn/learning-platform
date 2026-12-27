# ADR-004 · Thư viện nằm trong thư mục trên Windows

> Đã duyệt · 26/12/2026 theo [kế hoạch thư viện Desktop](../../delivery/desktop-library-and-study-plan.md) của chủ dự án
> Bổ sung [ADR-002](002-windows.md): Web và PWA vẫn là bản chính cho phần học. Riêng thư viện tài liệu chuyển về máy Windows. Cập nhật khi đổi nơi lưu tệp, quyền của cửa sổ thư viện hoặc cấu trúc `.study-hub`.

**Bối cảnh.** Tài liệu cá nhân (PDF, video, Markdown) lớn và riêng tư, đã nằm sẵn trong thư mục của người học. Đưa lên máy chủ tốn hạn mức và cần mạng mới mở được. Kết quả học thì cần có mặt trên mọi thiết bị.

**Quyết định.** Người học chọn một thư mục. Ứng dụng Electron đọc tệp tại chỗ và hoạt động khi máy chủ tắt. Phần người học thêm vào nằm trong `.study-hub` của chính thư mục đó, nên sao chép thư mục là mang theo đủ.

| Tệp | Chứa gì | Mất thì sao |
|---|---|---|
| `.study-hub/index.json` | ID bền vững, đường dẫn tương đối, ghi chú, nhãn, bộ sưu tập, vị trí đọc, Canvas, liên kết | Tự phục hồi từ `.bak` |
| `.study-hub/index.json.bak` | Bản đọc được gần nhất trước lần ghi cuối | Được tạo lại ở lần ghi sau |
| `.study-hub/drafts/*.json` | Bộ bài đang soạn, bản đã duyệt, trạng thái gửi | Mất nháp. Bản đã gửi còn trên máy chủ |
| `.study-hub/move.json`, `.study-hub/moved/` | Tiến độ chuyển thư viện cũ và bản ghi gốc | Phải đối chiếu lại, tệp đã chép còn nguyên |
| `.study-hub/scan.json` | Kích thước, thời điểm sửa, số tệp NTFS, SHA-256 | Quét lại, không mất dữ liệu người học |

- **Ghi.** Ghi tệp tạm, `fsync`, rồi đổi tên. Nếu cả hai bản chỉ mục đều hỏng, ứng dụng dừng và hỏi. Hai bản hỏng được giữ lại.
- **Nhận diện.** Giữ ID khi chỉ có đúng một tệp trùng kích thước và SHA-256, hoặc khi số tệp NTFS và thời điểm sửa chỉ ra đúng một bản trong nhóm giống nhau. Còn lại báo thiếu và cho người học liên kết lại. Tệp chép có ID mới.
- **Mất kết nối.** Không thấy `index.json` thì khóa ghi, giữ nguyên danh sách và thử lại mỗi 4 giây. Không tạo chỉ mục mới ở thư mục đã nhớ mà không hỏi.

**Ranh giới quyền.**

- Cửa sổ thư viện chỉ mở giao diện đóng gói sẵn tại `study-local://app`. Nó chạy trong phiên riêng, bị chặn mọi yêu cầu mạng, có `sandbox` và `contextIsolation`.
- Cửa sổ học ở origin máy chủ không có preload và không có giao thức `study-local`.
- Trang gọi theo mã mục. Đường dẫn từ trang luôn là tương đối, bị kiểm `..`, ổ đĩa, luồng phụ và `realpath`. Tệp thả vào chỉ lấy đường dẫn từ Windows qua preload. Mỗi lời gọi kiểm `senderFrame`.
- `study-local://item/<mã>` trả tệp theo `Range`, chỉ GET và HEAD, kèm CSP `sandbox` để tệp không chạy như một trang của ứng dụng.
- Khi gửi bộ bài hoặc chuyển thư viện, tiến trình chính gọi máy chủ bằng phiên của cửa sổ học. Trang thư viện không tự gọi mạng và không thấy cookie.
- Tệp chạy được (`.exe`, `.bat`, `.lnk`…) chỉ được hiện trong Explorer.

**Phương án khác.** *Giữ thư viện trên máy chủ*: tốn hạn mức, không mở được khi mất mạng. *SQLite cục bộ*: thêm mô-đun gốc phải biên dịch theo Electron, khó đọc và sửa tay. *Vite*: thêm một chuỗi build, trong khi esbuild đã có sẵn trong cây phụ thuộc.

**Đánh đổi.** Thư viện chỉ xem được trên máy có thư mục. Hai máy cùng mở một thư mục đồng bộ đám mây thì bản ghi sau thắng, ứng dụng nạp lại chỉ mục khi thấy tệp đổi nhưng không trộn. Lần quét đầu phải đọc hết tệp để tính SHA-256, việc này chạy nền. ZIP lớn hơn vì mang theo PDF.js và phông chữ.
