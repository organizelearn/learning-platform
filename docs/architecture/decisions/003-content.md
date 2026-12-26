# ADR-003 · Ảnh chụp nội dung

> Đã duyệt · 26/12/2026 theo kế hoạch triển khai của chủ dự án
> Căn cứ từ [hợp đồng v1](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md) và [đồng bộ](../integration-sync.md). Cập nhật khi tăng quy mô kho hoặc cần cập nhật tự động.

**Bối cảnh.** Git lưu bài, điểm phải giải thích được sau khi sửa đề. Đã có 23 mốc giáo trình. Tách hồ sơ trong content/languages theo mốc, giữ đường dẫn nguồn và ID, không nhân đôi cả giáo trình.

**Phương án.** Đọc trực tiếp nhánh mới nhất mỗi lần học, tự động import qua webhook, hoặc chọn bản checkout theo commit và duyệt diff.

**Quyết định.** Checkout thủ công ở một commit sạch, duyệt trước khi công bố, mỗi lần công bố tạo một bản bất biến. Chỉ nhận ID ổn định, giao dịch nguyên lô và không xóa do mất file. Tách mẫu học khỏi Plan cá nhân.

**Hệ quả.** Học được bản đã nhập khi Git gián đoạn. Tốn dung lượng và cần tự xác nhận đúng nguồn commit. Nếu vượt giới hạn lô hoặc sai lệch thường xuyên, đánh giá pipeline chỉ đọc theo commit có kiểm chứng nguồn và bước duyệt trước khi ghi.
