# Study Hub · Học tập cá nhân

[Triển khai phần học trên Vercel Hobby, Neon Free và Blob riêng tư](docs/engineering/vercel-study.md) · [Sử dụng ứng dụng Windows](desktop/README.md) · Hướng dẫn cho người học ở `/huong-dan` khi web đang chạy

Mở [Hôm nay](http://127.0.0.1:3147/hoc) khi demo đang chạy rồi bấm **Bắt đầu phiên hôm nay** để ôn thẻ đến hạn, sửa lỗi sai và học bài mới trong một lượt. Trong **Bài học**, kết hợp trạng thái học với thời lượng tối đa để tìm bài phù hợp. Thanh phía trên bài có nút chỉnh cỡ chữ và **Đọc tập trung**. Ở chế độ này phần thực hành nằm cuối bài. Chọn **Cài đặt → Học tập & Giao diện** để chuyển sáng, tối hoặc theo hệ thống.

## Nạp kiến thức từ kho Markdown

Trong repo `kowledge-base` đặt cạnh repo này, chạy `node scripts/new-topic.mjs "Nhiếp ảnh" "Bố cục"`. Có thể thêm `--from inbox/ghi-chu.md` để nhập ghi chú. Chỉnh bài theo `templates/knowledge.md` rồi lưu trong `content/knowledge/<nhom>/`. Xem hướng dẫn đầy đủ tại `kowledge-base/docs/add-knowledge.md`.

Trong `learning-platform`, chạy `npm run demo -- --port 3147` rồi mở [Bài học → Kiến thức](http://127.0.0.1:3147/hoc#kien-thuc). Chọn **Nạp lại từ kho Markdown** sau mỗi lần sửa hoặc chạy `npm run study:refresh` và mở lại trang. Bản thử đọc cả bài nháp. Cấu hình `STUDY_CONTENT_ROOT` nếu kho đặt ở vị trí khác. Phần học trong ứng dụng Windows trỏ đến cùng máy chủ sẽ thấy cùng kho. **Kho tài liệu máy** của ứng dụng Windows là thư mục trên máy, tách khỏi kho bài.

Lệnh `npm run preview` đọc nội dung lúc khởi động máy chủ thử có tài khoản. Với tài khoản thật, dùng `npm run study:preview -- --scope content/knowledge/nhiep-anh` để kiểm tra trước khi công bố. Nút nạp lại chỉ có trên demo local.

## Chạy thử website, thư viện và ứng dụng Windows

Mặc định máy chủ xem trước có tài khoản chạy ở cổng 3161. Nếu cần giữ phiên cũ, đặt `$env:STUDY_PREVIEW_PORT = "3162"` trong PowerShell trước khi chạy `npm run preview` từ một bản build riêng. Dùng cùng địa chỉ trên trình duyệt và ứng dụng Windows. Mỗi lần khởi động tạo một cơ sở dữ liệu thử độc lập.

Từ `learning-platform` trên Node 24, sau khi cài phụ thuộc và tạo Prisma client, chạy `npm run build` với `BETTER_AUTH_SECRET` và `BETTER_AUTH_URL` dành cho môi trường thử. Sau đó chạy `npm run preview`. Mở [trang giới thiệu](http://localhost:3161/gioi-thieu) và dùng tài khoản mẫu in trong terminal. Bản xem trước chạy trên localhost, dùng PostgreSQL nhúng trong bộ nhớ và kho mẫu. **Không nhập dữ liệu thật.** Dừng máy chủ sẽ mất DB thử. Các tệp đã tải lên nằm trong thư mục tạm được in khi khởi động.

- Chọn **Vào học** để mở `/hoc`. Học xong một bài có câu tiếng Anh hoặc tiếng Trung, chọn **Xếp câu** ngay trong bài hoặc ở **Luyện tập → Xếp câu & Trò chơi**. Có thể bỏ từng ô, dùng gợi ý, xem đáp án, nghe nếu có giọng phù hợp và luyện lại câu khó.
- Trong **Luyện tập → Kỹ năng & Trò chơi**, xem dạng nào có dữ liệu và luyện lại câu sai.
- Trong **Bài học → Bộ bài của tôi**, soạn thẻ và câu hỏi rồi học ngay trên web.
- Chọn **Tài liệu máy chủ** từ trang học để mở thư viện cũ trên máy chủ. Liên kết này chỉ hiện khi thư viện còn tài liệu. Khi trống, trang `/` mở thẳng `/hoc`, vẫn vào được qua `/tai-lieu`. Dùng **Thêm mục** để dán ghi chú, mã ISBN, liên kết hoặc chọn tệp. Mở một mục để đổi tên, lưu tiến độ, thêm ghi chú, gắn thẻ và xếp vào bộ sưu tập. Ở **Canvas**, tạo sơ đồ, kéo nối các nút rồi lưu. Thùng rác cho phép khôi phục hoặc xóa hẳn sau xác nhận.
- Trên Windows, chạy `npm --prefix desktop ci` rồi `npm run desktop`. Có thể tạo ZIP portable với `npm run desktop:pack`. Nhập `http://localhost:3161` vào **Địa chỉ Study Hub** để dùng chung bản xem trước. **Kho tài liệu máy** ở đây đọc một thư mục trên máy và chạy cả khi máy chủ tắt. Trong đó có thể soạn **Bộ bài** từ tài liệu và chuyển thư viện cũ từ máy chủ về. Xem [cách dùng desktop](desktop/README.md).

Khi dùng lâu dài, cần [máy chủ riêng và PostgreSQL có lưu dữ liệu](docs/engineering/setup.md). Bản desktop kết nối với máy chủ web. Chưa có bản cài ký số hay dịch vụ cloud được triển khai.

## Bản thử riêng phần học

**Bản thử website và Windows · 26/12/2026** — [Kế hoạch theo 24 story](docs/delivery/development-plan.md) · [Phạm vi phiên bản đầu](docs/engineering/first-release.md) · [Cách chạy và kiểm thử](docs/engineering/setup.md).

Dùng Node 24, đặt `kowledge-base` cùng cấp với `learning-platform`. Từ thư mục này, chạy `npm ci --legacy-peer-deps` khi cài mới, rồi `npm run demo -- --port 3147`. Mở `http://127.0.0.1:3147/hoc`. Chọn **Quầy lễ tân**, đọc bài, xác nhận, làm quiz và thử **Luyện gõ**. Mở **Lộ trình** để đặt mục tiêu và sao chép mẫu. Mở **Luyện tập** để lật thẻ của bài đã học và xem hạn ôn tiếp. Mở **Tiến độ** để xem báo cáo, thi thử và lịch sử. Trong **Bài học** có **Bộ bài của tôi**, **Từ của tôi** và **Ghi chú**. Mục **Cài đặt** gồm **Học tập & Giao diện** và **Thiết bị & Dữ liệu**, nơi có gói học khi mất mạng và bản sao dữ liệu. Trên Windows dùng Edge và chọn **Cài ứng dụng**. Giữ máy chủ local chạy ở cùng cổng mỗi lần học.

Chế độ thử dùng bài nháp và lưu kết quả trong `.storage/study-demo/results`. Mọi phiên cùng máy chủ thử dùng chung lịch sử. Không nhập dữ liệu riêng tư. Môi trường có đăng nhập cần thêm `STUDY_OWNER_ID`, `STUDY_DB_LIMIT_MB` và `STUDY_FILES_LIMIT_MB` trước khi nâng cấp, nếu không app chặn truy cập hoặc khóa ghi.

**[Desktop mới và các chức năng lấy từ LearnAndType](docs/product/specs/desktop-practice.md)** · [276 chủ đề Anh–Trung](https://github.com/organizelearn/kowledge-base/blob/main/docs/language-library.md) · [Mẫu lưu kiến thức](https://github.com/organizelearn/kowledge-base/blob/main/docs/knowledge-design.md)

Một nơi để biến tài liệu rời rạc thành bài học, lưu lần trả lời và quyết định hôm nay nên ôn gì. Mục tiêu là học trên điện thoại khi laptop tắt, rồi tiếp tục trên Windows bằng cùng tài khoản.

**Mốc trước khi bổ sung /hoc.** [Khảo sát mã nguồn](docs/current-state.md) tại `9670757` mô tả phiên bản ban đầu. Xem [đánh giá chuyển dữ liệu từ LearnAndType](docs/architecture/legacy-desktop.md). Repo này chứa cả giao diện lẫn máy chủ.

| Kho | Trách nhiệm |
| --- | --- |
| learning-platform | `app` cho màn hình, actions và routes, `lib` cho dữ liệu và dịch vụ, `prisma` cho schema và SQL, `scripts` cho seed và kiểm tra |
| [kowledge-base](https://github.com/organizelearn/kowledge-base/blob/main/README.md) | Markdown gốc trên GitHub và [hợp đồng nhập](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md) |
| [learning-infrastructure](https://github.com/organizelearn/learning-infrastructure/blob/main/README.md) | Kế hoạch môi trường, giới hạn chi phí và kiểm soát phát hành |

**Luồng đích** đi từ Markdown đã duyệt qua bản xem trước của Next.js vào PostgreSQL cloud. Web và ứng dụng cài trên Windows gửi lượt học về cùng dịch vụ. Bản lưu trên máy chỉ giữ bài đã chọn và thao tác chưa gửi. AI có thể tắt hoàn toàn.

1. Đọc [PRD](docs/product/PRD.md) và [kiến trúc](docs/architecture/overview.md). Để kiểm tra nền hiện tại, theo [hướng dẫn local](docs/engineering/setup.md) trên DB thử riêng.
2. Bắt đầu [M0 và năm việc đầu](docs/delivery/roadmap.md) bằng kiểm kê và phục hồi dữ liệu trước khi nối luồng học M1. [Backlog](docs/delivery/backlog.md) phân công việc theo repo.
3. Chỉ dùng thật sau khi đạt cổng bảo vệ dữ liệu. MVP kết thúc ở M2 khi [UAT](docs/quality/test-plan.md) chứng minh một lượt duy nhất trên hai thiết bị, ôn và đổi lịch được khi tắt AI, khôi phục được bản sao.

[Mục lục và quy tắc duy trì](docs/README.md) · [Thay đổi](CHANGELOG.md). Cập nhật tổng quan khi thay đổi phạm vi hoặc có kết quả nghiệm thu.
