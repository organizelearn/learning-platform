# ADR-002 · Ứng dụng Windows

> Đề xuất · Rà soát 26/12/2026 · Chờ xác nhận yêu cầu native
> Căn cứ từ [kiến trúc](../overview.md) và [Microsoft Edge PWA](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/ux) tra 26/12/2026. Cập nhật khi cần tích hợp hệ điều hành hay thay chính sách offline.

**Bối cảnh.** Một người dùng Windows, đã có [LearnAndType](../legacy-desktop.md) dùng Electron và Dexie riêng. Cần cài trên máy riêng, dùng cùng danh tính. Microsoft mô tả cách cài PWA trên Windows qua Edge.

**Phương án và đề xuất.** Thử PWA cùng origin trước, bổ sung manifest, icon, kiểm tra cài đặt và shell offline. So với Tauri và SQLite, giảm số bản phát hành, không đưa bí mật DB vào ứng dụng. Chỉ hướng dẫn cài trên máy Windows cá nhân, chưa áp chính sách kỹ thuật cấm cài trên hệ khác.

**Đánh đổi.** Dung lượng và vòng đời lưu trữ tùy trình duyệt. Không cam kết hàng đợi nếu người dùng xóa hồ sơ. Kiểm thử khóa cục bộ, khởi động mất mạng và nâng phiên bản có nháp. Nếu bắt buộc có tệp cài riêng, truy cập filesystem, ràng buộc đúng một máy hoặc lưu trữ trình duyệt không đạt, ưu tiên thử lại phần Electron có sẵn trước khi cân nhắc Tauri. Đo thời gian khởi động, kích thước cài đặt, công sức nâng bản, khả năng khóa cache và tương thích IME. Giữ logic luyện gõ độc lập với Electron. Nếu chọn Electron, cô lập renderer khỏi Node, chỉ cho phép IPC hữu hạn qua preload và không nạp nội dung từ xa vào cửa sổ có quyền hệ thống. Không giữ secret máy chủ ở máy trạm. Vẫn một DB chính.

**Áp dụng cho F-24.** Tiện ích trong `desktop` chỉ mở trang có sẵn trên máy, không nạp Study Hub vào cửa sổ có quyền hệ thống. Cụm cần tra được mở bằng trình duyệt sau khi người dùng xem lại, đặt sau dấu # nên không nằm trong yêu cầu gửi máy chủ.
