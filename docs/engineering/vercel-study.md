# Study Hub cá nhân trên Vercel và Neon

Web và cửa sổ Học tập của Windows dùng chung một địa chỉ HTTPS và một tài khoản. Dữ liệu mới gồm bài đã duyệt, bộ bài, từ, ghi chú học tập, lượt làm bài và lịch ôn. Chỉ ảnh từ vựng dùng Blob. PDF, ghi chú theo tệp, Canvas và bản nháp của Kho tài liệu máy ở lại Windows. Không nhập lịch sử demo.

## Kho kiến thức trên bản thử

Trong **Bài học → Kho bài học**, chọn **Duyệt và tìm trong toàn kho** để mở `/hoc/tai-lieu`. Đăng nhập bằng tài khoản chủ trên web và desktop. Đăng nhập thử cũ đã ngừng hoạt động. Mật khẩu chủ được băm trong Neon và không lưu trong kho mã.

Để bật Google, dùng OAuth client loại Web application với Authorized JavaScript origins trùng gốc HTTPS của website. Đặt `GOOGLE_CLIENT_ID` trong môi trường triển khai rồi build lại. Luồng nút Google Identity Services dùng ID token, không cần Client Secret. Chỉ ba địa chỉ đã xác minh trong `lib/study-google.ts` được đăng nhập làm cùng một chủ. Cả ba có quyền xem và sửa toàn bộ dữ liệu học. Ứng dụng Windows có thể dùng email và mật khẩu nếu trình duyệt nhúng không mở được Google.

Bản nhập `2a7b087aca682ccab7911f67` lấy từ commit `53982b69e162792ba56e11a586ad3343b61b151d` của `kowledge-base`. Bản học gồm 623 mục với 40 mục CLF-C02 được duyệt trong bản chụp. Các tệp Markdown gốc vẫn giữ trạng thái trước khi duyệt. Bản tham khảo riêng gồm 4.092 tài liệu, có cả PDF Note SAA, dữ liệu bài thực hành, đề luyện, bản chép lời AWS và biểu mẫu. Đây là kho cá nhân cần đăng nhập. Không bật chia sẻ công khai.

- Xem trước bằng `node --import tsx scripts/publish-knowledge-test.ts`. Thử ghi, nhập lại và so từng tài liệu bằng `node --import tsx scripts/check-knowledge.ts` trên PostgreSQL tạm.
- Lệnh có `--publish` và đúng mã lô mới kết nối Neon thử. Nó tạo `study_kb.documents` cùng lần công bố bài học đầu tiên trong một giao dịch. Web chỉ có quyền đọc bảng này. Trình nhập từ chối ghi đè một lô khác. Khi đổi tài liệu cần duyệt bản chụp mới.
- Gói sao lưu tiến độ không chứa bảng tham khảo. Giữ kho Git nguồn để dựng lại phần này. Các tài liệu gốc cần mạng. Mặc định danh sách hiển thị 30 mục mỗi trang. Liên kết đến trang ngoài chỉ mở khi người dùng chọn.
- Chạy `node scripts/connect-study-desktop.mjs` sau khi kiểm tra web để lưu địa chỉ vào `%APPDATA%\study-hub-helper\helper.json`. Muốn quay về máy, đặt lại địa chỉ trong ứng dụng thành `http://127.0.0.1:3147`. Không xóa hồ sơ.

## Kho kiến thức và trạng thái đọc

- Trước khi chạy bản web mới, áp dụng migration `20261228000100_reading_state` qua quy trình phát hành bên dưới. Kiểm tra tài khoản web có thể đọc, thêm và cập nhật bảng `ReadingState`. Dùng biến môi trường của đúng máy chủ, gồm `BETTER_AUTH_URL` và `BETTER_AUTH_SECRET`.
- Cây thư mục dùng lô nhập đã công bố có mã danh mục trùng với danh mục đang chạy. Nếu thiếu thông tin nhập, bài vẫn có đường dẫn theo môn và mã bài. Tệp độc lập vẫn dùng đường dẫn gốc. Tìm kiếm toàn kho và lịch sử đọc lấy từng trang từ máy chủ. Thư viện cá nhân chia trang sau khi lọc danh sách đã tải.
- Mở **Bài học → Kho kiến thức**, tìm “quay le tan”, đánh dấu yêu thích và đọc đến phần **Nghe**. Sau khi lưu, kiểm tra **Đọc tiếp** và **Yêu thích** trên thiết bị khác. Vị trí mới khi mất mạng có thể mất nếu đóng tab. Nếu có xung đột, tải lại để đọc bản đã lưu trên máy chủ.
- Bản sao lưu mới bao gồm trạng thái đọc của chủ kho. Khôi phục bản cũ chưa có bảng này sẽ bắt đầu với lịch sử đọc trống. Nếu cần quay lại bản web trước, giữ nguyên bảng mới và bản sao lưu mới.
- Khi đổi giáo trình, cập nhật ánh xạ mã thẻ ở `lib/study/typing-groups.ts`. Kiểm tra lại thẻ chưa phân loại, thẻ trùng và số đường dẫn trong `tests/topics.test.ts`. Mỗi lượt luyện vẫn lưu mã thẻ và mã bài nguồn.

## Điều kiện phát hành

Kiểm tra [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing) và [Neon Free](https://neon.com/pricing) trên đúng tài khoản cá nhân. Chỉ tiếp tục nếu phí bằng 0 và không cần bật thanh toán. Không chọn dùng thử Pro, thêm thẻ hay kết nối API tính phí. Nếu có yêu cầu thanh toán, dừng trước bước đó.

Tách riêng môi trường thử với môi trường thật. Mỗi môi trường có cơ sở dữ liệu, tài khoản, khóa và kho ảnh riêng. Kiểm tra số tài nguyên còn được cấp miễn phí trước khi tạo. Không trỏ bản xem trước vào dữ liệu thật.

## Tạo cấu hình

1. Trong Neon, tạo PostgreSQL 17, chọn vùng gần nơi chạy hàm Vercel. Dùng tài khoản quản trị riêng để cài `unaccent`, `pg_trgm` và chạy `npx prisma migrate deploy` với `DIRECT_URL` trực tiếp. Chỉ cấp tài khoản chạy web quyền kết nối, dùng schema và đọc ghi dữ liệu cần thiết. Không đưa mật khẩu quản trị vào Vercel.
2. Từ thư mục `learning-platform`, dùng Node 24, chạy `npm ci --legacy-peer-deps`. Dùng phiên shell riêng với biến môi trường của đúng kho đích. Biến môi trường trống trong tệp mẫu không phải cấu hình hợp lệ. Kiểm tra kỹ đích trước khi chạy lệnh ghi.
3. Với kho trống, đặt `DATABASE_URL` cho tài khoản chạy web qua pooler, `BETTER_AUTH_URL` bằng gốc HTTPS đã chọn, `BETTER_AUTH_SECRET` ngẫu nhiên, `SEED_EMAIL`, `SEED_PASSWORD` và để trống `STUDY_OWNER_ID`. Chạy `npm run seed:account` một lần. Đặt mã tài khoản được in ra vào `STUDY_OWNER_ID`, gỡ hai biến seed. Chạy lại seed có thể đổi mật khẩu.
4. Trong dự án Vercel, kết nối [kho Blob riêng tư](https://vercel.com/docs/vercel-blob/private-storage) dành riêng cho ảnh và đặt `STORAGE_DRIVER=vercel-blob`. Dùng thông tin xác thực phía máy chủ của đúng kho. Khi sao lưu ngoài Vercel, cấp riêng `BLOB_READ_WRITE_TOKEN` trong phiên chạy lệnh. Không đưa khóa vào mã nguồn, biến công khai, nhật ký hay tệp ZIP.
5. Đặt `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `STUDY_OWNER_ID` trong đúng môi trường web. Đặt `STUDY_TIMEZONE=Asia/Ho_Chi_Minh`, `STUDY_DB_LIMIT_MB` và `STUDY_FILES_LIMIT_MB` dương, thấp hơn phần dung lượng miễn phí còn dùng được sau khi chừa dự phòng. Các giá trị dung lượng này tính theo MiB. Không đặt khóa Gemini hay AI trả phí.
6. Chạy `npm run study:preview` từ máy có kho `kowledge-base` cùng cấp. Soát commit, mã lô, lỗi và số tài liệu. Chạy `npm run study:publish -- <mã-lô>` đúng kho và chạy xem trước lần nữa. Kết quả lần hai không được nhân đôi bài. Không đưa thư mục kho bài lên Vercel.
7. Kiểm tra danh sách tệp trước khi gửi bằng [Vercel CLI](https://vercel.com/docs/cli/deploy). Dùng thư mục web sạch, có `vercel.json`, không chứa `.env*`, `.storage`, bản sao hay tệp desktop. Xác nhận tài khoản, dự án, môi trường và URL trước khi phát hành. Dùng cùng địa chỉ ổn định trong cấu hình Windows và `BETTER_AUTH_URL`.

## Xác minh và khôi phục

- Trên bản thử, mở hai phiên cùng chủ. Thêm ảnh, mở lại từ trên thiết bị kia, thu hồi phiên và kiểm tra phiên cũ nhận 401. Không dùng liên kết ảnh công khai. Khi Blob dừng, thử lưu từ không có ảnh và kiểm tra vẫn ghi được tiến độ.
- Tải gói ngoại tuyến trên thiết bị tin cậy. Ngắt mạng, ôn một thẻ, đóng hẳn Windows rồi mở lại và kết nối. Kiểm tra đúng một lượt trên web. Ôn chiều ngược lại rồi đưa cửa sổ Windows lên trước để nhận lịch mới.
- Ứng dụng cảnh báo tại 80% dung lượng và khóa ghi tài nguyên liên quan ở 95% hoặc khi không đo được. Kiểm tra thêm thời gian tính toán, lượt gọi, lưu lượng và số thao tác trong bảng điều khiển nhà cung cấp. Chỉ mở lại khi đã kiểm tra số đo. Không nâng gói tự động.
- Bản JSON trong trình duyệt chỉ mang dữ liệu chữ và tham chiếu ảnh. Dùng `npm run export -- <thư-mục-mới>` ngoài dự án để lưu cả ảnh. Xác thực bằng `npm run restore -- <thư-mục>`. Chỉ thêm `--apply` khi đích là kho trống có đúng một chủ và kho ảnh riêng. So sánh số dòng, hạn ôn và thử mở ảnh trước khi chuyển kết nối.
- Khi lỗi web, quay lại bản Vercel tương thích gần nhất. Nếu nghi sai lệch dữ liệu, dừng ghi và bảo toàn bản hiện tại trước khi khôi phục thử. Không xóa hồ sơ Windows có lượt chờ gửi.
- Sau khi thử đạt, phát hành môi trường thật với tài khoản mới, kho bài đã duyệt và 0 lượt học. Kiểm tra địa chỉ HTTPS từ điện thoại khi laptop tắt.
