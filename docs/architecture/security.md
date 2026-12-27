# Bảo vệ tài khoản và dữ liệu

> Đề xuất · Rà soát 26/12/2026 · Điều kiện trước khi dùng dữ liệu thật
> Căn cứ từ [auth](../../lib/auth.ts), [guard](../../lib/auth-guard.ts), [seed](../../scripts/seed-account.ts) và [TC-02](../quality/test-plan.md). Cập nhật khi đổi phiên, quyền, kho tệp hoặc cache.

## Một phần · Hiện trạng

Better Auth bật email/password, khóa đăng ký, cấu hình mật khẩu tối thiểu 12 ký tự, phiên 30 ngày, cập nhật sau một ngày, cookieCache 5 phút, secure cookie theo production. Rate limit đặt DB với 100/60 giây và 5/60 cho sign-in/email. Chưa xác minh hiệu lực trên từng đường gọi. requireSession redirect, requireSessionOr401 trả 401 khi thiếu phiên. Chưa thấy ràng buộc user.id duy nhất cho dữ liệu. Seed cập nhật mật khẩu theo email hiện có hoặc tạo user mới. Không dùng seed làm quy trình phục hồi tự động.

## Đề xuất · Chặn mặc định

Theo nguyên tắc [kiểm quyền từng yêu cầu của OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) và [quản lý phiên](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), đối chiếu 26/12/2026.

1. Xác định một ID chủ bất biến ngoài dữ liệu do client gửi. Thiếu cấu hình, sai ID, phiên hết hạn hoặc bị thu hồi thì từ chối. Seed chỉ được tạo chủ lần đầu trong DB trống đã xác nhận. Đổi email không được thay chủ.
2. Mọi page đọc dữ liệu, Server Action, Route Handler và lớp truy cập dữ liệu phải dùng ngữ cảnh chủ do server cấp. Xác minh phiên còn sống từ DB cho dữ liệu riêng, không chỉ dựa cache cookie. Không chuyển tiếp ownerId client. Truy vấn bảng mới lọc ownerId, bảng cũ chỉ qua dịch vụ được kiểm chủ. Tác vụ nền ràng buộc chủ và phạm vi đã duyệt.
3. Client không có quyền DB. Role runtime chỉ CRUD cần thiết, role migration tách biệt, không cấp quyền sửa schema cho client. Nếu thiếu quyền cấu hình hoặc không đối chứng được lệnh từ chối thì chưa phát hành. SQL thô có tham số, kiểm cả deletedAt cha và con. Rà lại mọi dùng getDbUnfiltered.
4. HTTPS, cookie HttpOnly, Secure và SameSite phù hợp luồng cùng origin. Kiểm origin và chống CSRF cho ghi. Không lưu token trong localStorage. Tắt cache chia sẻ, đặt no-store cho dữ liệu riêng và kiểm Back sau logout. Che nội dung trong log, không log signed URL, cookie, email hoặc đáp án.
5. Tệp ở bucket riêng, khóa đọc từ DB, cấp quyền ngắn hạn sau kiểm chủ, xác nhận kích thước và MIME thực trước hoàn tất. URL đã cấp có thể còn hiệu lực tới hạn, không dựa vào logout để thu hồi. Chặn nội dung thực thi khi render Markdown. Chỉ cho phép truy cập nguồn metadata đã duyệt, kiểm từng chuyển hướng và giới hạn byte, tắt fetch ngoài nếu chưa bảo đảm.

6. **Gợi ý bằng AI.** Mặc định tắt. Yêu cầu chỉ gồm đoạn người học thấy trong ô xem trước và sửa được. Không gửi đường dẫn Windows, tên tệp nguồn, tệp đầy đủ hay lịch sử học. Khóa chỉ nằm ở máy chủ. Kết quả là nháp, người học phải tự thêm. Khi model từ chối, dịch vụ có thể chuyển yêu cầu sang một model Claude khác.
7. **Chuyển và dọn thư viện cũ.** `/api/library-move` chỉ nhận chủ kho, từ chối ở bản demo. Danh sách bảng được phép nằm cố định trong mã, không có bảng tài khoản và bảng `Study*`.

| Chế độ | Chính sách đích và giới hạn |
| --- | --- |
| Máy lạ mặc định | Phiên tạm, hết sau 15 phút không hoạt động theo đề xuất, không lưu bài, outbox, mật khẩu, bản xuất hay gói offline. Xóa trạng thái khi rời phiên, kiểm lại khi khôi phục tab |
| Máy riêng | Đăng nhập lại để bật tin cậy, chọn gói tối thiểu, bảo vệ bằng khóa cục bộ do người dùng mở, tự khóa khi nhàn rỗi. Đề xuất tối đa 24 giờ từ kiểm phiên online cho mở offline. Không lưu khóa mở cùng gói. Không bảo vệ được thì tắt lưu bền |
| Mất máy | Từ máy khác thu hồi Device và Session, đổi thông tin bị lộ, kiểm nhật ký. Lần kết nối tiếp khóa trước sync. Không cam kết xóa từ xa máy đang offline. Khôi phục qua [runbook](../operations/runbook.md) |

Tách secret theo môi trường, chỉ server hoặc quản trị viên có quyền. Không đưa vào Git, client bundle, bản xuất hay CI từ nhánh lạ. Luân chuyển khi nghi lộ và thử từ chối phiên cũ. Kiểm mỗi hàng trên qua TC-02 và TC-12, bao gồm direct read/write và DB role. Chưa có kết quả kiểm thử.
