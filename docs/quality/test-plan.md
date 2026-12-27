# Kế hoạch kiểm thử và UAT

> Một phần · Rà soát 26/12/2026 · [Kiểm thử bản local](../engineering/first-release.md) đã chạy. [UAT trên hai máy](cross-device-acceptance.md) còn chờ
> Căn cứ từ [truy vết](../delivery/traceability.md) và [hợp đồng](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md). Cập nhật khi thay logic, môi trường hoặc có bằng chứng chạy.

## Chuẩn bị

Dùng DB trống tách biệt, kho blob giả, bộ [5 ví dụ](https://github.com/organizelearn/kowledge-base/blob/main/README.md) trong chế độ thử, đồng hồ cố định theo Asia/Ho_Chi_Minh, hai hồ sơ trình duyệt độc lập và Windows thử. Giả lập quota, mạng, thời gian và lỗi ACK. Tắt mọi API AI. Không dùng tài khoản cá nhân. Ghi commit ứng dụng, commit bài, phiên bản DB, bước, kết quả thực, kỳ vọng, ảnh đã che, số dòng trước/sau và trạng thái chưa chạy/đạt/lỗi/bị chặn.

| ID | Loại | Given | When | Then | Cổng |
| --- | --- | --- | --- | --- | --- |
| TC-01 | Đối soát | Có kho giả gồm 2 thẻ đồng âm khác nghĩa và 3 lượt | nhập thử hai lần rồi tắt tính năng | giữ 2 thẻ, 3 lượt, số dòng gốc không đổi, mở lại được bản cũ | M0 |
| TC-02 | Phân quyền | Có phiên chủ, khách, tài khoản khác và phiên vừa thu hồi | gọi đọc, ghi, xuất và xin URL trực tiếp qua dịch vụ | chỉ chủ còn hiệu lực được phép, máy lạ không lưu bài sau thoát | M0 |
| TC-03 | Phục hồi | Có bộ giả gồm ghi chú, thẻ, tệp và mục xóa mềm | xuất, phục hồi vào DB trống và thử bản thiếu tệp | khớp toàn bộ bản lành, chặn chuyển sang bản thiếu và không rò session | M0 |
| TC-04 | Vận hành | Có bộ đo giả sát trần, billing tắt | đẩy số đo lên ngưỡng dừng rồi mô phỏng mất số đo | dừng yêu cầu bị ảnh hưởng, giữ hàng đợi, không nâng gói hay tự bật lại | M0 |
| TC-05 | Tích hợp | Có bộ thử 5 file và catalog trống | nhập hai lần, đổi tên không sửa bytes rồi thêm từng lỗi | lần đầu 5 mới, sau đó 0 mới, lỗi không đổi catalog đã duyệt | M1 |
| TC-06 | E2E | Có bài Hàng đợi FIFO đã nhập và bản cũ đã ẩn | tìm hang doi, mở thẻ liên quan rồi xác nhận học topic | trả đúng một topic hoạt động, đúng liên kết và một lượt hoàn thành | M1 |
| TC-07 | Tích hợp | Quiz v1 có đáp án A và phản hồi đầu bị mất | gửi lại cùng ID và A rồi dùng lại ID với B | trả cùng kết quả đúng, từ chối B với ID cũ, chỉ một dòng | M1 |
| TC-08 | E2E | Windows tắt, điện thoại dùng mạng riêng | nộp một quiz thành công trên web rồi mở desktop cùng chủ | thấy cùng attemptId, điểm và version sau lần tải thành công đầu tiên | M1 |
| TC-09 | Logic | Thẻ mới có câu chứa enqueue | chọn Nhớ ngày 1, Nhớ ngày 2 rồi Quên ngày 5 | hạn tương ứng ngày 2, 5, 6 và còn đủ ba lần tự đánh giá | M2 |
| TC-10 | Tích hợp | Có mẫu và hai mục tiêu dùng chung một topic | sao chép, đổi ưu tiên, khóa bài rồi thử đảo tiên quyết | giữ một bài dùng chung, chặn thứ tự sai, mẫu gốc không đổi | M2 |
| TC-11 | Logic và UAT | Có lịch 90 phút với khóa 20 phút, ôn 10 phút và hai bài 30 phút | giảm còn 30 rồi hoàn tác, thử thêm khóa vượt 30 | giữ khóa và ôn, giải thích hai bài hoãn, khôi phục 90, cảnh báo vượt mà không đổi ngày thi | M2 |
| TC-12 | Đa thiết bị | Hai máy có lịch v4, một máy offline | máy online lưu v5, máy kia sửa v4 và nộp quiz rồi kết nối lại hai lần | giữ v5 lẫn bản nháp, chỉ một lượt quiz, chọn hợp nhất sinh v6 | M2 |
| TC-13 | UAT | AI và khóa API đều vắng, có 2 topic, 1 đã học | nhập, học, ôn nhớ 2 trên 3 lần, làm quiz, sửa lịch và xem báo cáo | phủ 1/2, nhớ 2/3, hiện kết quả quiz riêng, lab và thi chưa có dữ liệu, không gọi AI | M2 |
| TC-14 | Tích hợp | Hai đề cương dùng chung một bài | thêm bản mới và sửa trọng số | giữ bản cũ, tổng trọng số bản mới bằng 100%, tính riêng hai mục tiêu | M3 |
| TC-15 | E2E | Đề 4 câu đồng trọng số, 2 đúng, 1 sai, 1 trống | hết giờ và nộp lại | một điểm 50%, hai mục cần xem, sửa phân loại không sửa điểm | M3 |
| TC-16 | UAT | Lab có hai check và một chưa đạt | xem báo cáo thi hỗn hợp với điểm quiz cao | giữ lab chưa đạt, không suy ra đủ thực hành từ điểm quiz | M3 |
| TC-17 | Sự cố | Có bản sao và 10 lượt chờ | ngắt sau 4 ACK rồi restore và phát lại | đủ 10 ID duy nhất, không mất nháp hay mở billing | M4 |
| TC-18 | UAT | Đã bỏ lỡ hai kỳ nhắc | mở Windows và bật ứng dụng | hiện một nhắc, không tự xuất hoặc gửi dữ liệu | M4 |
| TC-19 | UAT | AI tắt hoặc không có API | dán nháp, từ chối rồi chạy lại luồng học | không gọi dịch vụ, không tự xuất bản, luồng M2 vẫn đạt | M4 |
| TC-20 | Bàn phím | Có thẻ 你好 và bộ gõ đang ghép | chọn chữ bằng Enter, nộp rồi gửi lại cùng ID | một lượt, không ghi lỗi phím tạo âm, không đếm nộp hai lần | M2 |
| TC-21 | Tích hợp | Có một topic IELTS với hai nhánh và một bản dịch mở | luyện cả hai nhánh và nộp bản dịch khác mẫu | một topic đã học, hai lịch sử nhánh, không chấm sai tự động cho bản dịch | M3 |
| TC-22 | Hồi quy | Có thẻ cũ chưa đến hạn và trạng thái FSRS | gõ đúng sớm rồi hủy đề nghị đổi thuật toán | giữ hạn và trạng thái cũ, có lượt luyện nhưng không tăng hộp | M3 |
| TC-23 | Tích hợp | Có hai nghĩa của một từ, thêm một dòng lặp hệt | xem trước, chọn hai nghĩa và gắn một ghi chú | hai ID khác nhau, liên kết đúng một nghĩa, không tự xuất bản hoặc gọi AI | M3 |
| TC-24 | Windows | Đã tắt tích hợp Windows và clipboard có văn bản | mở ứng dụng, luyện trò chơi rồi thoát | không đọc clipboard, không chạy nền, không đổi điểm thi hay lịch ôn | M4 |

Các phần thêm sau 24 story có test riêng, không dùng mã TC: thư viện Windows, nhiều thẻ và câu, bộ bài, chuyển thư viện, luyện theo kỹ năng. Tên tệp và kết quả nằm ở [biên bản](../engineering/first-release.md#thư-viện-windows-bộ-bài-và-luyện-theo-kỹ-năng--27122026).

## Ca biên bắt buộc

- TC-01. [BackupFile v1](../architecture/legacy-desktop.md) thiếu bốn mảng tùy chọn vẫn giữ dữ liệu đích. Giả lập wordId dựng sẵn, pack vắng và sessionId trùng số với attemptId. Phải cách ly tham chiếu thiếu, giữ snapshot đúng hạn và không chạy khôi phục đè nguồn.
- TC-05. Kiểm riêng từng lô Anh–Trung. HSK 1 có 27 hồ sơ gồm 12 topic, 12 thẻ, 1 path, 1 quiz và 1 lab. Trên bản sao đặt lại thành draft, số bản công bố bằng 0. Trên bản sao thử đã duyệt, kiểm nhập lại và thay đổi tài liệu kèm theo. Không coi mốc khác là bị xóa.
- TC-20–24. Thử [các nhánh gõ](../product/specs/desktop-practice.md) gồm IME, không có giọng, ba lần xếp lại, gõ sửa sau khi sai, tắt AI, đổi phiên offline, hủy chuyển lịch và app đã thoát. Đối chiếu test cũ trên dữ liệu giả trước khi cho sử dụng.

- TC-01 đến TC-03. Khi có bản cài cũ để đối chiếu, ghi lại hành vi mở bộ từ, lật thẻ, ôn đúng/sai, lịch đến hạn, tiến độ, nhập và xuất nếu hỗ trợ. Dùng cùng tập ẩn danh trước/sau, so theo ID, ngữ cảnh, timezone, phiên bản thuật toán. Đánh dấu bị chặn nếu thiếu nguồn, không ghi đạt thay thế bằng fixture. Thử restore thiếu note, blob, sai phiên bản và sai checksum. Đối chiếu thùng rác, ghi chú lồng, truy vấn thô và tag theo [probe hiện có](../../scripts/verify-soft-delete.ts).
- TC-02. Kiểm từng trang, action, truy vấn danh sách/chi tiết, presign, xuất và tải trực tiếp với phiên thiếu, sai chủ, hết hạn, bị thu hồi và hợp lệ. Đếm thay đổi ở DB, kể cả yêu cầu không qua UI. Xác minh vai trò client không được kết nối DB. Kiểm Back, reload, storage, cache và đăng xuất trên máy lạ.
- TC-04. Mô phỏng 80%, 95%, 100%, thiếu số đo, 429 và dịch vụ dừng hẳn. Không thử bằng cách tiêu quota thật. Khôi phục chỉ sau đối soát và cho phép thủ công.
- TC-05. Trên bản sao riêng lần lượt bỏ title, trùng ID, tham chiếu vắng, tự trỏ, tạo vòng A → B → A, đảo thứ tự, thay body cùng version, schema lạ, xóa file, sửa sau preview. So mã lỗi theo hợp đồng, so catalog và lượt cũ sau từng lần. Thử tăng version hợp lệ rồi xem điểm cũ.
- TC-06/08. Thử điện thoại rộng 360 px, bàn phím Windows và focus sau lỗi. Đo NFR-03 bằng 20 mẫu đã sắp, lấy mẫu thứ 19. Cắt mạng sau ACK, mở desktop sau khi web đóng. So ID, version, timezone và số lượt. Kiểm bản PWA cũ sau nâng cấp.
- TC-07/09. Hai yêu cầu song song cùng ID, đáp án ngoài danh sách, câu retired, lượt đến muộn qua nửa đêm, thẻ ôn sớm và nhiều lần một ngày. Đối chiếu [quy tắc ôn](../engineering/learning-engine.md).
- TC-10/11/12. Dùng lịch mẫu trong bộ lập lịch, thử khóa vượt ngân sách, tiên quyết thiếu, undo sau thay đổi bên kia, hết dung lượng, khởi động lại giữa hai lần gửi và đổi chủ khi còn hàng đợi. Không mất bản nháp, không phát lại chéo chủ.
- TC-13. Chủ tự đi một vòng từ import thử → tìm bài → học → trả lời → xem kết quả trên Windows → sửa lịch → hoàn tác. Kiểm nhật ký mạng không có cuộc gọi AI. Thử mẫu số 0, không hiển thị 0% thay cho thiếu quan sát.

## Quyết định phát hành

Ở mỗi mốc, chạy lại mọi ca bắt buộc tới mốc đó cùng hồi quy thư viện, xác nhận bởi chủ dự án. M4 chỉ yêu cầu TC-18/19/24 khi bật tính năng tương ứng. Bất kỳ lỗi quyền, mất/trùng lượt, sai điểm, mất khả năng rollback hoặc phát sinh chi phí đều chặn phát hành. Ca app cũ bị chặn thì chỉ thử độc lập bằng dữ liệu giả, không chuyển thật. Ghi ngoại lệ nhỏ kèm tác động và người chấp nhận. Kết quả chạy trên máy phát triển ở [biên bản](../engineering/first-release.md). [ci.yml](../../.github/workflows/ci.yml) và [desktop-windows.yml](../../.github/workflows/desktop-windows.yml) đã viết, mới kiểm cú pháp và chạy từng lệnh trên bản clone sạch ở Windows. Chưa chạy trên GitHub.
