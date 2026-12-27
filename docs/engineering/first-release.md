# Lát cắt đầu tiên · M0 và M1

> Một phần · Rà soát 26/12/2026 · Kế hoạch ban đầu và biên bản chạy trên máy phát triển
> Căn cứ từ [thứ tự story](../delivery/development-plan.md) và [kiểm kê](../current-state.md). Cập nhật khi thay hợp đồng hoặc hoàn tất một luồng.

## Khởi đầu có thể chạy trên máy phát triển

Dùng bộ mẫu công khai cho một bản thử cô lập chỉ trên loopback. Chỉ đọc đúng tài liệu được chọn. Khi thiếu DB hoặc chưa xác minh chủ, bản thật phải từ chối truy cập. Không tự chuyển kết nối production sang chế độ thử. Cấm gắn thông tin thật vào bản thử. Dùng bản này để kiểm giao diện và quy tắc trước khi mở cloud.

| Thay đổi | Mã liên quan hoặc đích dự kiến | Tiêu chí trước khi ghép |
| --- | --- | --- |
| T-01A/B | `tsconfig.json`, `eslint.config.mjs`, bộ đọc LearnAndType | Không đưa source tham khảo vào build Next. Đọc backup ở chế độ kiểm kê, phát hiện ID không có bản gốc. Không chạy importBackup |
| T-02A/B | `lib/auth-guard.ts`, `lib/auth.ts`, seed, actions, lớp truy vấn | Kiểm phiên từ dịch vụ và ID chủ trước đọc ghi. Thử không phiên, sai chủ, thu hồi, thiếu cấu hình và máy lạ |
| T-03A/B | Công cụ export và đối chiếu manifest | Loại session và khóa, thử phục hồi tách biệt, so FK và tệp. Lưu báo cáo lệch trước chuyển |
| T-04A/B | [Hồ sơ môi trường](https://github.com/organizelearn/learning-infrastructure/blob/main/docs/environments.md) và chốt hạn mức | Giả lập 80%, 95%, mất số đo và khôi phục thủ công. Không tạo dịch vụ tính phí |
| T-05A/B | Parser v1, preview và lưu catalog | Kiểm lỗi cả lô, version cũ, scope và đường dẫn. Giao dịch lưu revision cùng biên nhận. Dùng FIFO trước, giữ draft ngoài bản thật |
| T-06A/B | Kho, tìm kiếm, đọc topic và xác nhận | Lọc tên có dấu và không dấu, mở lại bài sau refresh. Nút đọc xong không tạo quiz |
| T-07A/B | Dịch vụ Attempt và Receipt, lịch sử | Dùng cùng ID khi retry, không tin điểm client. Tách prompt khỏi body lời giải và x-materials.answers |
| T-08A/B | Manifest, biểu tượng, cập nhật khi mở, trang Hôm nay | Kiểm cài đặt trên Windows. Mở lại tải lượt đã ghi và không tạo thêm lượt. Thử với điện thoại ngoài mạng máy dev |

## Thứ tự dữ liệu

Bổ sung bảng mới theo từng nhóm, không thay cấu trúc Item và bảng auth đang dùng. Nhóm đầu quản lý chủ, thiết bị và thiết lập. Nhóm hai là Catalog, Content, ContentRevision và ImportBatch. Nhóm ba là Attempt và Receipt. Dùng khóa duy nhất và transaction theo [hợp đồng ghi](../architecture/integration-sync.md). Thử ghi lặp và mất phản hồi trên DB cách ly trước bất kỳ thay đổi thật.

Nếu M0 chưa đủ bằng chứng, giữ nguyên hồ sơ LearnAndType và chỉ thử bằng fixture. Nếu kết quả hai máy không khớp, dừng phát hành, đối chiếu Receipt theo ID, phục hồi artifact trước theo [quy trình](deployment.md).

## Kết quả trên máy phát triển · 26/12/2026

**Bổ sung sau bản thử đầu.** Đã đóng gói Windows dạng ZIP portable, chạy 3 kịch bản trên EXE. Trong bộ 8 kịch bản có đăng nhập, đã tạo ghi chú từ Electron rồi đọc lại bằng Edge ở phiên khác trên cùng máy. Đã thử đưa ghi chú vào bộ sưu tập, gắn thẻ, sửa ghi chú, lưu và mở lại canvas, tải tệp lên, đọc theo khoảng byte, xóa mềm, khôi phục và xóa hẳn. US-21 có thêm Xếp câu, gồm thử gửi lại khi có mạng. Bản thử dùng kho tệp cục bộ. Chưa thử R2, dịch vụ HTTPS độc lập hay điện thoại thật. Xem [hướng dẫn chạy](../../README.md).

Chạy trên Windows 11, Node 24, trình duyệt Edge. Dữ liệu là bộ mẫu hoặc dữ liệu giả. "DB nhúng" là PostgreSQL chạy trong bộ nhớ (PGlite) với đủ migration, không phải DB cloud. Không story nào được đóng khi chủ dự án chưa nghiệm thu.

| Story | Đã có | Bằng chứng tự động | Còn phải làm ngoài máy này |
| --- | --- | --- | --- |
| US-01 | `legacy:check`, `legacy:import` có xem trước, đối soát, nhập lại không tăng, ẩn và hiện lại | TC-01 trong `personal.test.ts` | Bản sao thật từ app cũ, so hành vi với bản cài cũ. Ảnh chỉ ghi mã đối chiếu, giữ ở bản gốc |
| US-02 | Kiểm chủ ở mọi đường đọc ghi, thu hồi phiên, máy lạ không lưu gì, múi giờ | TC-02 trên bản build với DB nhúng | Tài khoản và HTTPS thật |
| US-03 | `export`, `restore`, bản sao phần học tải trong app | TC-03 với DB nhúng | Sao lưu DB và kho tệp thật, quy trình mã hóa nơi cất |
| US-04 | Đo dung lượng DB và tệp, 80% dừng việc phụ, 95% khóa, chỉ chủ mở lại | TC-04 với bộ đo giả và trên bản build | Khai hạn mức sau khi chọn dịch vụ. Băng thông và giờ máy của nhà cung cấp phải tự xem, app không đo được |
| US-05 | Xem trước theo mã lỗi hợp đồng, công bố nguyên lô, chọn một mốc | TC-05 với DB nhúng | Chủ dự án đã duyệt 27 hồ sơ HSK 1 và 2 bài kiến thức ngày 26/12/2026 và giao Claude duyệt thay 22 mốc còn lại. Chưa nhập vào tài khoản thật. Chưa có giáo viên hoặc người bản ngữ đọc |
| US-06 đến US-09 | Kho, tìm không dấu, tiên quyết, quiz, lịch sử, ôn thẻ | TC-06, TC-07, TC-09 | TC-08 cần điện thoại dùng mạng riêng và bản cài Windows thật |
| US-10, US-11 | Lộ trình có phiên bản, Hôm nay có lý do và hoàn tác | TC-10, TC-11 | Dùng thử hằng ngày |
| US-12 | Gói mã hóa, hàng chờ, ghép hai bản | TC-12 trên bản build | Hai máy tin cậy thật |
| US-13 đến US-16, US-21 | Báo cáo từng trục, đề cương, thi thử, lab, câu và đoạn | TC-13 đến TC-16, TC-21 | Đề cương thật của từng kỳ thi. Kho hiện có 4 câu trắc nghiệm và 4 lab |
| US-17 | Khôi phục bản cũ rồi máy tin cậy tự gửi lại lượt máy chủ đã mất | TC-17 với DB nhúng, gồm cả đo thời gian | Diễn tập với DB thật và dữ liệu nhiều năm |
| US-18, US-19 | Nhắc sao lưu, trang kiểm nháp. Tắt mặc định | TC-18, TC-19 | Chủ chọn bật và nghiệm thu |
| US-20 | Phiên gõ Anh, Trung với bộ gõ | TC-20 dùng sự kiện IME mô phỏng | Bộ gõ Pinyin thật trên Windows và điện thoại |
| US-22, US-23 | Chọn Nhớ/Quên, Leitner, FSRS có xem trước. Từ và ghi chú riêng | TC-22, TC-23 | Đối chiếu lịch với hồ sơ cũ thật |
| US-24 | Tra từ bằng tay, nhắc học, trò chơi ghép cặp. [Tiện ích Windows](../../desktop/main.mjs) riêng cho phím gọi, khay và mở cùng Windows. Tất cả tắt mặc định | TC-24 trong Edge và trên Electron thật, clipboard, trình duyệt và danh sách khởi động được thay bằng bản giả | Chủ thử phím gọi, thông báo và mở cùng Windows trên máy mình. Bản ZIP portable chưa ký số |

## Lần chạy bổ sung · 26/12/2026

Chạy trên bản clone sạch của ba repo, Windows 11, Node 24.21, Edge. Dữ liệu giả.

| Việc | Kết quả |
| --- | --- |
| `npm ci --legacy-peer-deps`, lint, kiểm kiểu, build | Đạt |
| `npm test` | 71 trên 71 |
| `npm run test:e2e` | 22 trên 22 |
| `npm run test:account` với `STUDY_PACKAGED` | 11 trên 11, có hai ca Electron |
| `npm run test:helper` trên EXE giải nén từ ZIP | 3 trên 3 |
| [Diễn tập khôi phục](https://github.com/organizelearn/learning-infrastructure/tree/main/evaluations/rehearsals) trên PostgreSQL 17.12 | 16 bước đạt, 11 bảng giống nhau, RTO 11,6 giây với bộ mẫu nhỏ |
| Bản build standalone với tài khoản `runtime` | Đăng nhập, thư viện và `/hoc` chạy. Không phiên thì bị chuyển về đăng nhập |

Ca Electron mới: học một bài khi mất máy chủ, đóng hẳn ứng dụng, mở lại vẫn thấy một lượt chờ, có mạng thì gửi và máy chủ chỉ có một lượt. Ca PWA mới: trình duyệt xác nhận đủ điều kiện cài, đăng xuất ở thư viện rồi bấm Back không thấy dữ liệu, máy chưa tin cậy không có cache, service worker hay IndexedDB.

**GitHub Actions.** Ngày 26/12/2026, workflow Windows đạt ở commit `088aa2d`. Workflow ứng dụng từng lỗi ngẫu nhiên ở TC-12 với mã `08P01`. Nguyên nhân nằm ở cơ sở dữ liệu nhúng dùng để test. Mọi kết nối dùng chung một phiên, nên lệnh bị cắt thành hai gói có thể lẫn với lệnh của kết nối khác. PostgreSQL thật tách riêng từng kết nối. `tests/account/database.ts` nay xử lý xong một lệnh rồi mới nhận lệnh của kết nối khác, có test riêng trong `tests/database.test.ts`. Chạy lặp TC-12 lúc CPU bận, trước khi sửa lỗi 3 trong 12 lần, sau khi sửa đạt 11 trong 11 lần. Một vòng lặp khác chạy lúc máy quá tải có 1 trong 6 lần trượt, không có mã `08P01`. Workflow sau đó cũng trượt ở `c63898e` và cho thấy một lỗi thật của ứng dụng: mở khóa trước khi trang tải xong thì bị coi là mất mạng. Ứng dụng nay hỏi máy chủ trước khi áp dụng quy tắc mất mạng. TC-12 có thêm bước làm chậm lần tải đầu, trượt trên bản cũ và đạt trên bản sửa.

## Thư viện Windows, bộ bài và luyện theo kỹ năng · 27/12/2026

Chạy trên máy phát triển Windows 11, Node 24, Edge, theo [kế hoạch](../delivery/desktop-library-and-study-plan.md). Dữ liệu giả. Bản `StudyHub-1798308103713.zip`, SHA-256 `a5ab203afd06d8bfe7112616c690daaf0f701f15b74d298696ec34b51754fce2`. Mã chưa commit.

| Việc | Kết quả |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run build`, `npm run desktop:pack` | Đạt |
| `npm test` | 106 trên 106 |
| `npm run test:e2e` | 25 trên 25, chạy ở một bản sao vì máy chủ demo đang mở |
| `npm run test:account` với EXE giải nén từ ZIP | 13 trên 13, có 3 ca Electron |
| `npm run test:helper` với cùng EXE | 7 trên 7 |
| Bộ kiểm của `kowledge-base` | 6 trên 6 |

| Phần | Bằng chứng tự động |
| --- | --- |
| Thư viện khi máy chủ tắt | `library.test.ts`, `helper/library.e2e.ts` |
| Nhiều thẻ, nhiều câu, lượt cũ | `multi.test.ts`, ca "Nhiều thẻ, nhiều câu" |
| Bộ bài, chấm theo v1 khi đã có v2, ranh giới AI, xuất Markdown | `deck.test.ts`, ca "Windows và điện thoại" |
| Chuyển và dọn thư viện cũ, `/` mở `/hoc` | `move.test.ts`, ca "Chuyển thư viện cũ" |
| Năm nhóm kỹ năng | `skills.test.ts`, `skills.e2e.ts` |

**Lỗi tìm thấy khi hồi quy.** Bấm **Đồng bộ** đúng lúc lần gửi trước đang hỏng thì lần bấm bị bỏ qua, bộ bài phải chờ 30 giây. Đã sửa và có test. TC-23 từng trượt một lần vì test đọc dữ liệu trước khi bản demo ghi xong. Đã sửa test, chạy lặp đạt 8 trên 8.

**Chưa chạy trong đợt này.** GitHub Actions cho các thay đổi này, dịch vụ gợi ý AI thật (test dùng dịch vụ giả), R2, máy chủ độc lập, điện thoại thật, giọng đọc và bộ gõ thật, thư viện cũ thật.

**Chưa chạy từ trước.** Image Docker của ứng dụng (gác lại), dịch vụ cloud, R2, điện thoại thật, bộ gõ thật, tiến độ video YouTube với mạng thật. Trình đọc PDF trên R2 cần CORS cho GET và Range, nếu thiếu thì dùng nút **Mở tệp**. PDF chữ Hán không nhúng phông có thể hiện thiếu chữ.

Lệnh kiểm ở [setup](setup.md). NFR-03 mới đo trên máy phát triển: 20 lần tìm ở màn 360 px trên hơn 100 bài, p95 là 95 ms. Tìm chạy ngay trong trình duyệt sau khi danh sách bài đã tải, nên số này chưa gồm thời gian tải từ dịch vụ thật. Khôi phục bộ mẫu nhỏ mất dưới 1 giây, con số này không đại diện cho RTO thật.
