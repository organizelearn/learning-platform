# Sổ tay vận hành

> Đề xuất · Rà soát 26/12/2026 · Quy trình do chủ tài khoản thực hiện. TC-17 đã chạy với DB nhúng và PostgreSQL 17 tạm, chưa diễn tập với dữ liệu thật
> Căn cứ từ [rủi ro](../delivery/risks.md), [mô hình](../architecture/data-model.md) và [môi trường](https://github.com/organizelearn/learning-infrastructure/blob/main/docs/environments.md). Cập nhật khi đổi công cụ sao lưu, dịch vụ, sự cố hoặc sau diễn tập.

## Bảo toàn trước khi chuyển

1. Lập danh mục từng nguồn gồm tên app, phiên bản, ID bộ từ/thẻ/lượt, timezone, nghĩa, ngữ cảnh, lịch ôn gốc, tệp và khả năng xuất. Đối chiếu [BackupFile v1 của LearnAndType](../architecture/legacy-desktop.md), đặc biệt nội dung dựng sẵn có tiến độ nhưng không kèm trong JSON. Nếu chưa đọc được thì không ghi vào nguồn.
2. Lấy bản sao đã được phép, giữ nguyên một bản chỉ đọc, ẩn danh bản thử. Lập LegacyMap theo nguồn và loại. So số lượng, checksum, liên kết, mẫu thẻ đa nghĩa và ngày qua nửa đêm. Không gộp theo mặt chữ. Chạy lại không tăng số lượt.
3. Dùng thử biệt lập. Trước chuyển thật chốt mốc cuối, tạm ngừng ghi ở nguồn, nhập phần chênh lệch và kiểm lần nữa. Chỉ một bên ghi chính tại mỗi thời điểm. Khi cần quay lại, khóa ghi mới, xuất riêng lượt phát sinh và đối chiếu khả năng đọc của app cũ. Nếu chưa có mapping ngược, giữ delta riêng để xử lý, không tự ghi đè. Mở lại app cũ sau xác nhận.

## Sao lưu và khôi phục

**Đề xuất chờ chốt** RPO 24 giờ cho dữ liệu đã đồng bộ, RTO 4 giờ kể từ lúc phát hiện. Chưa đo, không áp cho nháp chỉ có trên máy mất. Mỗi ngày có học và trước import lớn, migration hay purge, chủ kiểm lần sao lưu gần nhất. Không giả định tác vụ chạy khi máy tắt. Nếu trễ, nhắc ngay lần mở sau.

- Xuất di động theo [F-03](../product/specs/backup.md) với snapshot nhất quán. Kiểm số lượt chưa ACK ở từng máy. Lưu tệp gốc và manifest, ID chủ tham chiếu, commit bài và version schema. Xuất nháp chưa gửi riêng nếu cần. Không gộp credential vào gói học.
- Bản sao phục hồi dịch vụ tách riêng, dùng công cụ sao lưu PostgreSQL tương thích sau khi chọn hạ tầng, lưu trạng thái schema, quyền và blob cùng mốc. Bảo vệ bằng mã hóa, khóa tách nơi lưu, quyền tối thiểu và hai bản độc lập. Nếu chứa bảng auth, coi là dữ liệu nhạy cảm, vô hiệu phiên cũ khi phục hồi. Không đưa vào Git.
- Đề xuất giữ 7 bản ngày và 4 bản tuần nếu đủ dung lượng, không xoay bỏ bản tốt cuối. Xác minh checksum và số tệp trước khi đánh dấu hoàn tất. Dùng `npm run export` và `npm run restore` theo [setup](../engineering/setup.md). Đã thử trên DB nhúng với dữ liệu giả, chưa có bản sao của DB thật.
- Diễn tập trước chuyển, sau thay schema và định kỳ mỗi tháng bằng [script trong learning-infrastructure](https://github.com/organizelearn/learning-infrastructure#diễn-tập). Script chỉ dùng dữ liệu giả trên máy chủ tạm và lưu biên bản có RTO. Dựng đích biệt lập, xác minh manifest, phục hồi schema, extension, dữ liệu cha rồi con và tệp. Với export di động, tạo lại liên kết đúng chủ qua quy trình xác minh riêng. Đối chiếu FK, từng bảng, số ID duy nhất, lịch sử ẩn, điểm, hạn ôn và đọc thử tệp.
- Kiểm từ chối phiên cũ, sai chủ và thao tác lặp. Ghi thời gian, mốc dữ liệu cuối, sai lệch và khoảng thiếu. Sai bất kỳ mục nào thì giữ đích cách ly, thử bản tốt trước. Chỉ sau khi chủ duyệt mới đóng ghi, nhập delta có kiểm trùng và chuyển kết nối. Giữ đích cũ cho tới khi xác nhận.

## Xử lý sự cố

| Dấu hiệu | Hành động ngay | Điều kiện mở lại |
| --- | --- | --- |
| Import báo lỗi hoặc thiếu bài | Dừng lô, ghi mã lỗi và commit, so đường dẫn, version, graph. Nếu đã công bố sai, tạo revision sửa bằng nội dung tốt cũ | Preview hợp lệ, bản cũ đọc được, nhập lặp không nhân đôi |
| Phải khôi phục bản sao cũ | Khôi phục vào kho trống, đổi kết nối, rồi mở app trên từng máy tin cậy. Máy tự gửi lại lượt đã có biên nhận mà kho mới chưa có, giữ nguyên mã | Số lượt khớp với máy có lịch sử mới nhất, không còn lượt chờ |
| Mất mạng, chờ ACK | Không xóa cache. Kiểm số chờ và chủ hiện tại, thử lại cùng ID, giữ nháp xung đột | Đếm ID duy nhất đúng và mọi nháp có quyết định |
| Gần trần hoặc 429 | Phân biệt rate limit đăng nhập với quota dịch vụ. Chờ giới hạn đăng nhập, dừng batch, đối chiếu bảng môi trường. Không mua thêm | Xác minh số đo, rồi mở Thiết bị và chọn Đo lại và mở cho từng dịch vụ |
| Mất máy hoặc mất quyền | Dùng thiết bị tin cậy khác, thu hồi phiên và khóa thiết bị. Nếu mất mọi quyền, dùng quy trình khôi phục đã xác minh của nhà cung cấp, kiểm ID chủ cũ trước nối lại. Không tạo chủ khác bằng seed | Kiểm phiên bị thu hồi và sai chủ đều bị chặn, đối soát lịch sử |
| Tệp mồ côi hoặc enrich treo | Ngừng purge, đối chiếu key và byte với manifest. Chỉ thử lại metadata sau khi xác nhận tệp | Đọc được tệp, không mất chỉnh sửa thủ công |
| Lỗi sau deploy | Ngừng ghi, cô lập phần sai, giữ bản sao và delta. Theo [quay lui](../engineering/deployment.md) | Kiểm quyền, version, điểm, nháp và số lượng đạt lại |

**Log tối thiểu** gồm UTC, release, mã tương quan ngẫu nhiên, loại thao tác, mã lỗi, độ trễ, số lượng và trạng thái xác nhận. Không ghi nội dung, địa chỉ email, token, đường dẫn riêng, URL ký hay thông tin trả lời. Đề xuất giữ 7 ngày với quyền chủ, kéo dài riêng biên bản sự cố đã ẩn danh nếu cần. Khi báo cáo, ghi phạm vi, khoảng mất dữ liệu, hành động và ca hồi quy bổ sung.
