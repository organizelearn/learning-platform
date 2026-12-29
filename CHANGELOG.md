# Nhật ký thay đổi Study Hub

## Unreleased

- **Hôm nay** có một thẻ chính luôn chỉ ra việc tiếp theo: bắt đầu phiên, **Tiếp tục phiên** đang dở hoặc học thêm khi đã xong. Rời trang, F5 hay Back giữa phiên đều học tiếp đúng bước và không hỏi lại thẻ đã trả lời. Phiên dở chỉ giữ mã bài trong tab đang mở, đăng xuất hoặc khóa máy là xóa. Hết phiên có **Luyện lại mục sai**, **Học thêm** và **Luyện gõ**.
- **Luyện tập** còn 3 tab: **Ôn thẻ**, **Luyện gõ**, **Kỹ năng & Trò chơi**. Tab cuối đưa **Cần luyện lại** lên đầu. Liên kết cũ `#practice/more` vẫn chạy.
- Trang chủ đề gõ mở đầu bằng nút bắt đầu có ghi chế độ và số từ. Chủ đề nằm trong địa chỉ, nên Back từ phiên gõ về đúng chủ đề và F5 có nút **Làm tiếp phiên dở**.
- Khi đang luyện, thanh menu và chân trang được ẩn. Mỗi phiên luôn có nút thoát.
- **Kho bài học** giữ mọi bộ lọc sau F5 và Back, hiện điều kiện đang lọc để bấm bỏ từng cái. Từ khóa tìm kiếm không nằm trong địa chỉ. Không thấy bài thì tìm tiếp được trong **Kho kiến thức**.
- Bài học có thanh **Đọc · Luyện · Bài tiếp**, thông báo **Cần học trước** nằm ở đầu bài, cột chữ nằm giữa màn hình. Nút quay lại không còn tạo vòng lặp với Back.
- **Lộ trình** đưa bài kế tiếp và tiến độ lên đầu. Tab **Báo cáo** của Tiến độ đổi tên thành **Tổng quan**.
- Ứng dụng Windows có **bộ cài** `StudyHub-Setup-0.1.0-x64.exe` (`npm run desktop:installer`): cài cho tài khoản hiện tại, không cần quyền quản trị, có lối tắt ở Start và Desktop, gỡ được ở **Settings → Apps**. Hồ sơ mới trỏ sẵn tới máy chủ Study Hub, địa chỉ đã lưu được giữ khi nâng cấp. Gỡ không xóa hồ sơ hay tài liệu.
- **Tài liệu gốc** hiện theo thư mục như kho Markdown: cây thư mục bên trái, README mở đầu mỗi thư mục, đường dẫn, mục lục, bài trước và bài sau. Ô tìm không cần gõ dấu.
- Bài học có **Mục lục** đi theo phần đang đọc. Khu học rộng hơn trên màn hình lớn, cỡ chữ đã chọn được nhớ trên máy.
- Danh sách dài có **số trang** thay cho Xem thêm: bài học, bộ bài, từ, ghi chú, thẻ ôn, chủ đề gõ, lịch sử, lượt thi và thư viện. Số trang nằm trong địa chỉ nên Back và F5 giữ đúng chỗ.
- **Hướng dẫn sử dụng** ở `/huong-dan`, 11 bài, mở được khi chưa đăng nhập. **Có gì mới** hiện nhật ký này, cần đăng nhập.
- Hôm nay có **Các bước bắt đầu** cho người mới, tự đánh dấu việc đã làm và ẩn được.
- Bấm `?` để xem bảng **Phím tắt**. Trang dài có nút lên đầu trang.
- Trang không tìm thấy, trang lỗi và khung chờ bằng tiếng Việt. Sửa tiêu đề màn hình trống của thư viện bị trùng màu nền nên không thấy chữ.
- Phần học triển khai được trên **Vercel Hobby, Neon Free và Blob riêng tư**, xem [hướng dẫn](docs/engineering/vercel-study.md). Trên Vercel, tệp và tài liệu vẫn ở Kho tài liệu máy trên Windows.
- Trang đăng nhập có nút **Google** khi đặt `GOOGLE_CLIENT_ID`. Chỉ các địa chỉ đã duyệt vào được, và cùng mở tài khoản chủ. Bỏ trống biến này thì mọi thứ như cũ.
- Ảnh từ vựng lưu được ở kho Blob riêng (`STORAGE_DRIVER=vercel-blob`). Ảnh lớn được thu nhỏ trước khi gửi. `npm run export` và `npm run restore` mang theo cả ảnh từ vựng.
- **Tra cứu tài liệu gốc** (`/hoc/tai-lieu`) tìm và đọc các tài liệu tham khảo đã công bố, cần đăng nhập.
- Ứng dụng Windows báo riêng trường hợp đồng bộ học tập vẫn chạy nhưng kho tệp đang khóa.
- **Tìm nhanh** (`Ctrl+K` hoặc nút kính lúp) tìm bài học, từ của tôi, ghi chú, màn hình và chạy lệnh như bắt đầu phiên hôm nay.
- Chọn chữ trong bài đọc để **Lưu từ** kèm câu, trích vào **Ghi chú** hoặc **Tra nhanh**. Chỉ gửi cụm đã chọn tới dictionaryapi.dev và MyMemory khi bấm **Tra từ điển trên mạng**.
- Từ của tôi có thêm họ từ, đồng nghĩa, cụm từ và câu điền khuyết. Có dữ liệu là luyện được ngay ở **Kỹ năng & Trò chơi**. Tệp CSV có thêm bốn cột này.
- Tiến độ có bảng **Dữ liệu cho từng dạng bài**: đang có bao nhiêu, còn thiếu bao nhiêu và mẫu soạn cần dùng.
- **Xuất Anki** (TSV) cho từ của tôi và từng bộ bài. Câu nghe bị bỏ vì tệp không kèm âm thanh.
- Mở bài từ đâu thì nút quay lại đưa về đúng nơi đó. **Luyện lại từ sai** ở Tiến độ chạy được với thẻ tiếng Trung. Ghi chú cho một từ mở ngay tại chỗ. Lưu ghi chú trong thư viện dạng danh sách không còn đóng hộp chi tiết.
- Hôm nay chỉ còn một nút chính, lịch lộ trình thu gọn. Tab đầu của Bài học đổi tên thành **Kho bài học**, ví dụ FIFO chỉ hiện ở bản thử. Tiến độ đưa tổng kết và biểu đồ lên trước danh sách bài chưa học.
- Hộp xác nhận, màn hình trống, biểu đồ, thanh tiến độ và cửa sổ **Tra nhanh** trên Windows theo đúng [DESIGN.md](DESIGN.md) ở cả nền sáng và tối.
- **Luyện gõ** thành tab riêng trong **Luyện tập** (`#practice/typing`) và mở sẵn phần **Theo chủ đề**. Tab **Tự chọn & Trò chơi** đổi tên thành **Xếp câu & Trò chơi**.
- Mỗi chủ đề có trang riêng: số từ đã học, đã thuộc và cần ôn, bộ lọc, danh sách từ có nút nghe, và các chế độ gõ chạy trên đúng những từ đang lọc. Thẻ chủ đề có thanh tiến độ. Nút **Chọn nhiều chủ đề** giữ cách luyện gộp trước đây.
- Thêm chế độ **Chép từ**, chỉ gõ theo mẫu. Lượt chép không tính là đã nhớ.
- Bài học có thẻ từ có nút **Luyện gõ chủ đề này**, dùng được cả khi chưa xác nhận đã học. Luyện kiểu nào cũng chỉ mở ôn đúng những thẻ đã gõ, bài vẫn là chưa đọc.
- Khi chưa bật gói từ nào, tab Luyện gõ có nút bật **Từ vựng cơ bản**. Các gói vẫn tắt sẵn.
- **Phiên học hôm nay** gộp ôn thẻ đến hạn, sửa lỗi sai và một bài mới, bắt đầu bằng một nút. Có thể bỏ qua từng chặng.
- Phần học còn 5 mục: Hôm nay, Luyện tập, Bài học, Lộ trình, Tiến độ. **Kho bài học** đổi tên thành **Bài học**, **Ôn thẻ** và **Luyện theo kỹ năng** gộp vào **Luyện tập**. Cài đặt tách khỏi Thiết bị. Mỗi màn hình có địa chỉ riêng nên Back, Forward và F5 giữ đúng chỗ. Liên kết cũ như `/hoc#kien-thuc` vẫn chạy.
- **Bộ bài của tôi** soạn, sửa và cất được ngay trên web. Nếu máy khác đã lưu bản mới hơn thì ghép chứ không ghi đè.
- Trong bài có **Ghi chú** và **Lưu từ** ngay bên cạnh, thanh 3 bước, Xếp câu tại chỗ và nút **Học bài tiếp theo**.
- Liên kết tới thư viện cũ đổi tên thành **Tài liệu máy chủ** và chỉ hiện khi còn tài liệu.
- Ứng dụng Windows có màn hình mở đầu mới, tách **Vào học** và **Kho tài liệu máy** (trước là Thư viện). Chuyển cửa sổ bằng `Ctrl+1/2/3` hoặc nút trong thanh bên, bài đang mở không bị tải lại. Kho tài liệu máy vẫn không có quyền mạng.
- **Gói từ có sẵn** gồm từ cơ bản, TOEIC, IELTS, thành ngữ, câu mẫu và đoạn văn đọc hiểu. Mọi gói tắt sẵn, bật gói nào thì bài của gói đó hiện trong Bài học.
- **Học theo chủ đề** gõ từ của một bài trước khi đọc. Từ đã gõ được đưa vào Ôn thẻ.
- Từ của tôi có **Nhập thông minh**, phân loại lại theo nhóm, cấp độ CEFR, biểu tượng hoặc ảnh, và xuất CSV. Ảnh tải lên được thu nhỏ và chỉ chủ kho xem được.
- Luyện gõ có ô chữ, âm báo, tự đọc và tự sang từ kế tiếp. Các tùy chọn này lưu riêng trên từng máy.
- Tiến độ có biểu đồ, bản đồ nhiệt 16 tuần, tổng kết tuần và phân tích phím hay gõ sai. Thêm phụ thuộc `recharts`.
- **Tra nhanh** trên Windows mở cửa sổ nổi cạnh con trỏ, lưu từ hoặc ghi chú ngay tại đó. Phím tắt tắt sẵn. Khi bật, phím này đọc cụm vừa sao chép và gửi tới dictionaryapi.dev, thêm MyMemory nếu từ không có trong kho sẵn.
- Giải thích từ bằng **Gemini** dùng khóa riêng của bạn, chỉ chạy khi bấm. Khóa lưu dạng chữ thường trên máy đó, không gửi lên Study Hub.
- Máy chủ có `GEMINI_API_KEY` thì **Phân loại AI** và **Giải thích sâu** chạy được mà không cần nhập khóa trên từng máy. Khóa ở lại máy chủ. Từ và nghĩa đi qua máy chủ tới Google, chỉ khi bấm nút. Khóa riêng nhập trong Cài đặt vẫn được dùng trước.
- **Luyện theo kỹ năng** ở Hôm nay và Ôn thẻ, gồm 5 nhóm: từ vựng, gõ, nghe, đọc và ngữ pháp, ôn tập và động lực. Mỗi dòng cho biết có bao nhiêu dữ liệu hoặc cần học bài nào trước. Mới có đoán nghĩa theo câu, từ cùng họ, đồng nghĩa, cụm từ, nghe hiểu, tìm lỗi, thử thách tốc độ, luyện lại câu sai, chuỗi ngày và mục tiêu mỗi ngày. Các dạng chọn từ và chép không đổi lịch ôn. Bài hiện có trong kho chưa có dữ liệu cho họ từ, đồng nghĩa, cụm từ, nghe hiểu, tìm lỗi và ngữ pháp, xem [đặc tả](docs/product/specs/desktop-practice.md#luyện-theo-kỹ-năng).
- **Bộ bài cá nhân** soạn từ tài liệu trong ứng dụng Windows, không cần AI hay mạng. Duyệt xong thì gửi lên máy chủ và học được trên web, điện thoại. Có thể xuất sang Markdown chuẩn v1.
- Nút **Gợi ý bằng AI** tắt cho tới khi đặt `STUDY_AI_KEY`. Chỉ gửi đoạn hiện trong ô xem trước. Thêm phụ thuộc `@anthropic-ai/sdk`.
- Một chủ đề học được với nhiều thẻ và nhiều câu, có câu điền khuyết. Lượt học cũ giữ nguyên.
- **Chuyển từ máy chủ** trong thư viện Windows chép thư viện cũ về thư mục, đối chiếu từng mục rồi mới cho dọn. Khi thư viện trên máy chủ đã trống, trang `/` mở thẳng `/hoc`.
- Xóa hẳn một mục nay báo lỗi nếu không xóa được tệp gốc hoặc ảnh thu nhỏ, và giữ mục đó trong thùng rác. Trước đây lỗi này bị bỏ qua.
- **Thư viện Windows đọc thư mục trên máy**, không cần máy chủ: xem PDF, Markdown, ảnh, video và âm thanh, thêm ghi chú gắn với trang hoặc phút, nhãn, bộ sưu tập, liên kết và Canvas. Đổi tên trong Explorer không làm mất ghi chú. Nút **Thư viện** không còn mở trang `/` của máy chủ, xem [ADR-004](docs/architecture/decisions/004-desktop-library.md).

- Tài liệu, sách, video, canvas và bộ sưu tập có trang chi tiết riêng. PDF đọc ngay trong ứng dụng và nhớ trang. Thùng rác có xóa hẳn tất cả, phải gõ số mục để xác nhận.
- Ứng dụng Windows báo trạng thái máy chủ: đang kết nối, cần đăng nhập, không kết nối được, chưa cấu hình, gần hết hoặc đã khóa vì hạn mức. Đã thử lượt học offline còn nguyên sau khi đóng hẳn ứng dụng và không bị trùng khi gửi lại.
- `npm run desktop:pack` tự tải đúng bản Electron có kiểm mã và luôn tạo ZIP hợp lệ, kể cả khi chạy từ Git Bash.
- PWA có biểu tượng cho điện thoại. Máy chưa tin cậy không còn tạo kho IndexedDB rỗng.
- Thêm CI cho web và bản Windows, đã chạy trên GitHub. Đã sửa lỗi báo "Cần nối mạng" khi mở khóa máy tin cậy trước lúc trang tải xong, và lỗi ngẫu nhiên ở TC-12 do cơ sở dữ liệu thử, xem [biên bản](docs/engineering/first-release.md). `npm test` chạy được trên bản checkout mới.
- Mã LearnAndType đã gỡ khỏi `main`, giữ ở tag `archive/learn-and-type-ref`, xem [cách lấy lại](docs/architecture/legacy-desktop.md#lấy-lại-mã-cũ).
- Duyệt ADR-002 và ADR-003. ADR-001 chờ chọn nhà cung cấp.

- Trang Hôm nay có lịch 7 ngày theo múi giờ tài khoản, số bài đã học và lượt ôn. Thêm lọc theo thời lượng và trạng thái, trở lại vị trí cũ trong kho, điều chỉnh cỡ chữ, chế độ đọc tập trung và tùy chọn giao diện ở Thiết bị.

- Kho bài học đọc bài Markdown trong `content/knowledge/` từ repo kiến thức. Có thể lọc theo lĩnh vực, nhãn và từ khóa, xem bảng, khối mã và nạp lại demo bằng nút trên web hoặc `npm run study:refresh`.

- Website có trang giới thiệu tại `/gioi-thieu`. Bản thử toàn bộ ứng dụng dùng `npm run preview` sau khi build, tài khoản giả, PostgreSQL nhúng và kho tệp tạm.
- Thư viện đã nối các trang danh mục với Prisma, bổ sung ghi chú, tìm không dấu, yêu thích, thẻ, bộ sưu tập, canvas, tiến độ, thùng rác, API tải lên cục bộ và đọc tệp theo phiên. Cấu hình build loại trừ kho tệp cá nhân.
- Windows có cửa sổ học và thư viện riêng, tách khỏi quyền của tiện ích tra nhanh. Thêm lệnh đóng gói ZIP portable. Vẫn cần máy chủ.
- US-21 có Xếp câu Anh–Trung, gợi ý, điểm theo vị trí, lịch sử theo nhánh và luyện lại. Không cần migration mới.

- Hoàn tất phần chạy trên máy của 24 story, xem [kết quả và phần còn thiếu](docs/engineering/first-release.md). Mới: Hôm nay theo quỹ phút (US-11), học khi mất mạng (US-12), báo cáo, đề cương, thi thử, lab, câu và đoạn (US-13 đến 16, 21), phiên gõ có IME (US-20), chọn FSRS hoặc Leitner (US-22), từ và ghi chú riêng (US-23), chuyển dữ liệu LearnAndType (US-01), xuất và khôi phục (US-03, 17), chốt dung lượng (US-04), nhập nội dung theo lô (US-05), nhắc sao lưu, kiểm nháp, trò chơi (US-18, 19, 24, tắt mặc định).
- **Trước khi dùng bản có tài khoản**, chạy hai migration `20261226060000_study` và `20261226070000_study_docs`, khai `STUDY_DB_LIMIT_MB` và `STUDY_FILES_LIMIT_MB`. Bỏ trống hạn mức thì app khóa ghi.
- `study:publish` nay nhận mã lô in ra từ `study:preview` thay cho SHA-256 của kho, và đòi kho nội dung đã commit hết.
- Tiện ích Windows tùy chọn trong `desktop` (US-24): phím gọi tra nhanh, khay, nhắc học, mở cùng Windows. Mọi mục tắt sẵn.
- Sửa dòng "Đã lưu." ở Cài đặt học biến mất ngay sau khi lưu.
- `purgeItem` chỉ xóa hẳn mục đã nằm trong thùng rác.
- Thêm phụ thuộc `ts-fsrs` 5.4.2, cùng thư viện app cũ dùng để tính lịch FSRS.

- Bổ sung [lộ trình riêng](docs/product/specs/path.md) cho US-10: mục tiêu, sao chép 23 mẫu, một bài dùng chung nhiều mục tiêu, thứ tự, khóa, ngày học, ngày thi, phiên bản và khôi phục. **Cần chạy migration mới** `20261226070000_study_docs` trước khi dùng bản có tài khoản. TC-10 và kịch bản hai thiết bị đạt trên máy. Đã thử lưu trên PostgreSQL nhúng tạm thời, chưa chạy trên DB dùng thật.
- Bổ sung [ôn thẻ theo ngữ cảnh](docs/product/specs/review.md) cho US-09: lật thẻ, tự đánh giá Nhớ hoặc Quên, hạn ôn kèm lý do, sửa lượt mà vẫn giữ bản cũ, thẻ đến hạn ở Hôm nay. Thêm biến `STUDY_TIMEZONE`, mặc định `Asia/Ho_Chi_Minh`. Không cần migration mới. TC-09 và kịch bản trình duyệt đạt trên máy. Hai migration và luồng lưu đã thử trên PostgreSQL nhúng tạm thời, chưa chạy trên DB dùng thật.
- Đã bắt đầu [kế hoạch web và Windows](docs/delivery/development-plan.md). Bổ sung `/hoc`, manifest PWA, đọc Markdown, quiz, gõ theo ngữ cảnh, lịch sử và [kiểm thử](docs/engineering/first-release.md). Có chế độ thử loopback và kiểm kê backup LearnAndType v1.
- **Trước khi dùng bản có tài khoản**, đối chiếu `STUDY_OWNER_ID` với ID chủ có sẵn. Khi thiếu hoặc sai ID, truy cập kho bị chặn. Có migration bổ sung StudyEdition, StudyPointer và StudyEvent, chưa chạy trên DB. Xem [setup](docs/engineering/setup.md).

- Bổ sung [kiểm kê LearnAndType](docs/architecture/legacy-desktop.md), [đặc tả desktop Anh–Trung](docs/product/specs/desktop-practice.md) và truy vết US-20 đến US-24.

- Bổ sung chỉ dẫn từ README tới khảo sát mã tại `9670757`, đặc tả sản phẩm, thiết kế, kế hoạch thực hiện và bộ kịch bản nghiệm thu trong [docs](docs/README.md).
- Liên kết [hợp đồng nội dung](https://github.com/organizelearn/kowledge-base/blob/main/docs/import-contract.md) và [hồ sơ môi trường](https://github.com/organizelearn/learning-infrastructure/blob/main/docs/environments.md).

Đã có · Rà soát 26/12/2026 theo diff tài liệu. Ghi tiếp khi có thay đổi kiểm chứng được. Chưa xác minh bản phát hành.
