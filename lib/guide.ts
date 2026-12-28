import { shortcuts } from "./shortcuts";
import { fold } from "./study/types";

// The guide, kept in the code so it is in every build. Names in bold are the names on the screen.
// Anyone can read it: no address of a server, no account and nothing personal belongs here.
export type Article = { slug: string; title: string; about: string; body: string };

const articles: Article[] = [
  {
    slug: "bat-dau",
    title: "Bắt đầu",
    about: "Học bài đầu tiên trong mười phút",
    body: `
Study Hub gom bài học, từ vựng, ghi chú và lịch ôn vào một nơi. Bạn học trên web, trên điện thoại hoặc trong ứng dụng Windows bằng cùng một tài khoản.

## Học bài đầu tiên

1. Mở phần học rồi bấm **Bắt đầu phiên hôm nay**. Hoặc vào **Bài học**, chọn một chương trình rồi chọn bài.
2. Đọc bài. Bôi đen một từ để **Lưu từ**, trích vào **Ghi chú** hoặc **Tra nhanh**.
3. Bấm **Xác nhận đã học**. Trắc nghiệm, luyện gõ và các dạng luyện khác của bài sẽ mở ra.
4. Làm vài câu. Hôm sau, thẻ của bài tự quay lại trong phiên ôn.

## Năm màn hình chính

| Màn hình | Dùng để |
| --- | --- |
| **Hôm nay** | Xem phiên học được xếp sẵn, chuỗi ngày và lịch lộ trình |
| **Luyện tập** | Ôn thẻ đến hạn, luyện gõ, luyện từng kỹ năng và chơi trò chơi |
| **Bài học** | Tìm bài, bật gói từ, soạn bộ bài, quản lý từ và ghi chú |
| **Lộ trình** | Đặt mục tiêu, xếp thứ tự bài và số phút học mỗi ngày |
| **Tiến độ** | Xem báo cáo, thi thử và lịch sử |

Bấm **Ctrl + K** hoặc nút kính lúp ở bất kỳ màn hình nào để [tìm nhanh](/huong-dan/phim-tat).

## Nên làm trong tuần đầu

- Đặt **Mục tiêu mỗi ngày** trong **Cài đặt**. Bắt đầu với số nhỏ mà ngày bận vẫn làm được.
- Bật một gói từ ở **Bài học → Gói có sẵn** nếu muốn luyện gõ ngay mà chưa cần đọc bài.
- Tạo [lộ trình](/huong-dan/lo-trinh) nếu bạn có ngày thi.

Lúc mới dùng, **Hôm nay** có khung **Các bước bắt đầu** dẫn bạn qua những việc này. Bấm **Ẩn** nếu không cần.
`,
  },
  {
    slug: "hom-nay",
    title: "Hôm nay",
    about: "Phiên học xếp sẵn, chuỗi ngày và lịch lộ trình",
    body: `
**Hôm nay** trả lời một câu: bây giờ nên học gì. Bạn không cần tự chọn.

## Phiên học hôm nay

Phiên gồm tối đa ba chặng, theo thứ tự này:

1. **Ôn thẻ đến hạn**.
2. **Sửa lỗi gần đây**, gồm những câu và từ bạn vừa làm sai.
3. **Học bài mới**, lấy từ lộ trình nếu bạn có.

Chặng nào không có việc thì được bỏ qua. Số phút bên cạnh là ước tính. Bấm **Bắt đầu phiên hôm nay** để đi hết các chặng, hoặc chọn **Chỉ mở bài** và **Chỉ ôn thẻ** ở ngay bên dưới. Kết quả được lưu sau từng câu nên dừng giữa chừng không mất gì.

Phiên đang dở được giữ trong ngày, trên thẻ trình duyệt đang mở. Tải lại trang hoặc xem màn hình khác rồi quay về, bấm **Tiếp tục phiên** để học tiếp từ đúng bước. Thẻ và câu đã trả lời không hỏi lại. Muốn xếp phiên mới thì bấm **Bắt đầu lại từ đầu**.

Hết phiên, màn hình tổng kết gợi ý việc tiếp theo: luyện lại mục còn sai, học thêm một phiên ngắn hoặc **Luyện gõ**.

Không học hôm nay cũng được: nếu lộ trình đặt 0 phút cho ngày đó thì không có phiên nào được xếp.

## Chuỗi ngày và mục tiêu

Chuỗi ngày đếm số ngày liên tiếp có học. Nếu đã đặt **Mục tiêu mỗi ngày**, bạn thấy thêm số mục đã làm trong ngày. Làm lại cùng một mục chỉ tính một lần.

## Học tiếp

Dưới phiên học là các chương trình đang học dở và ba bài gần nhất. Bấm để mở lại ngay.

## Lịch lộ trình hôm nay

Phần này chỉ hiện khi bạn có [lộ trình](/huong-dan/lo-trinh). Nó xếp bài theo số phút bạn dành cho ngày đó. Đổi số phút để xem đề xuất khác, rồi bấm **Áp dụng lịch này** nếu đồng ý.

## Tổng kết tuần trước

Đầu tuần, một bảng ngắn tóm tắt tuần trước. Bấm **Đã xem** để ẩn cho tới tuần sau.
`,
  },
  {
    slug: "bai-hoc",
    title: "Bài học và gói có sẵn",
    about: "Tìm bài, đọc thoải mái, bật gói từ và tra tài liệu gốc",
    body: `
## Tìm bài

Trong **Bài học → Kho bài học**, gõ tên bài, từ khóa hoặc nhãn. Không cần gõ dấu. Kết hợp thêm chương trình, trạng thái học và thời lượng tối đa. Trên điện thoại, bấm **Bộ lọc** để mở các lựa chọn này. Điều kiện đang dùng hiện ngay trên danh sách, bấm vào để bỏ từng cái.

Bộ lọc và số trang nằm trong địa chỉ, nên nút Quay lại của trình duyệt đưa bạn về đúng chỗ. Từ khóa đã gõ không nằm trong địa chỉ.

## Đọc bài

- Thanh **Đọc**, **Luyện**, **Bài tiếp** cho biết bạn đang ở đâu và đưa bạn tới phần đó. Trên điện thoại, thanh nằm ngay trên menu dưới.
- **Mục lục** nằm bên trái trên màn hình rộng. Trên màn hình nhỏ, bấm **Mục lục** ở đầu bài để mở.
- Nút **−** và **+** đổi cỡ chữ. Máy nhớ cỡ bạn chọn.
- **Đọc tập trung** dồn chỗ cho nội dung, phần thực hành chuyển xuống cuối bài.
- **Ghi chú** và **Lưu từ** mở một bảng bên cạnh để viết trong lúc đọc.

## Bôi đen để tra và lưu

Chọn một từ hoặc một câu trong bài:

- **Lưu từ** đưa cụm từ kèm câu chứa nó vào **Từ của tôi**.
- **Ghi chú** trích đoạn đã chọn vào ghi chú của bài.
- **Tra nhanh** tìm trong từ của bạn, thẻ của bài và gói có sẵn. Chỉ khi bạn bấm **Tra từ điển trên mạng**, cụm đã chọn mới được gửi ra ngoài.

## Xác nhận đã học

Bấm **Xác nhận đã học** khi đọc xong. Bài có trắc nghiệm, thẻ, câu hoặc phần thực hành sẽ mở ra ngay. Một số bài cần học bài trước đó. Bạn vẫn đọc được, chỉ chưa xác nhận được.

## Gói có sẵn

**Bài học → Gói có sẵn** có các bộ từ vựng, thành ngữ, câu song ngữ và đoạn đọc. Bật gói để học, tắt gói để ẩn khỏi danh sách. Lịch sử đã học vẫn còn.

## Tài liệu gốc

**Duyệt và tìm trong toàn kho** mở cây thư mục của **Kho kiến thức**. Mở bài đã liên kết để đọc, làm bài tập và xem tiến độ ngay trên một trang. Cây thư mục ở bên trái, mục lục của tài liệu ở bên phải. Ô tìm kiếm dò trong tiêu đề và đường dẫn. Phần này cần đăng nhập và có mạng. Chọn **Yêu thích** để lưu bài. Mở **Đọc gần đây** để quay lại vị trí đã lưu trên thiết bị khác. Nếu thấy “Chưa lưu”, hãy thử lại trước khi đóng trang.
`,
  },
  {
    slug: "tu-ghi-chu-bo-bai",
    title: "Từ, ghi chú và bộ bài",
    about: "Thêm từ, viết ghi chú, soạn thẻ và câu hỏi của riêng bạn",
    body: `
## Từ của tôi

**Nhập thông minh** nhận hai kiểu:

- **Danh sách từ**: dán danh sách ở gần như mọi dạng, kể cả từ Excel hoặc CSV.
- **Đoạn văn tiếng Anh**: dán bài báo, email hoặc phụ đề. Máy lọc ra các từ đáng học và lấy luôn câu chứa từ làm ví dụ.

Bấm **Xem trước & Tra từ**, sửa những ô chưa đúng rồi mới lưu. Muốn thêm từng từ, chọn **Thêm → Thêm từ**.

Mở một từ rồi bấm **Sửa** để điền thêm họ từ, đồng nghĩa, cụm từ và câu điền khuyết. Có dữ liệu nào thì dạng luyện tương ứng mở ra ở **Kỹ năng & Trò chơi**.

## Ghi chú

Ghi chú viết bằng Markdown, gắn được nhãn, ghim lên đầu và liên kết tới bài học hoặc ghi chú khác. Viết ngay cạnh bài học bằng nút **Ghi chú** thì ghi chú tự gắn với bài đó.

## Bộ bài của tôi

Một bộ bài gồm đoạn đọc, thẻ và câu hỏi do bạn soạn.

1. Bấm **Tạo bộ bài mới**, đặt tên và chọn ngôn ngữ.
2. Dán đoạn đọc rồi bấm **Tách thẻ từ đoạn đọc**. Dòng dạng “khái niệm — giải thích” thành một thẻ.
3. Dùng **Trắc nghiệm từ thẻ** và **Điền khuyết từ thẻ** để tạo câu hỏi nhanh.
4. Bấm **Lưu bộ bài**, rồi **Học ngay**.

**Cất bộ bài** ẩn bộ khỏi phần học nhưng giữ kết quả cũ. Bạn có thể dùng lại sau.

## Đưa ra ngoài

- Từ của tôi xuất được **CSV** và **Anki**.
- Mỗi bộ bài có nút **Anki**. Câu nghe bị bỏ qua vì tệp không kèm âm thanh.
- Trong Anki, chọn **File → Import** rồi mở tệp vừa tải.
`,
  },
  {
    slug: "luyen-tap",
    title: "Luyện tập",
    about: "Ôn thẻ, luyện gõ, luyện kỹ năng và trò chơi",
    body: `
## Ôn thẻ

Lật thẻ, tự nhớ lại rồi chấm **Nhớ** hoặc **Quên**. Thẻ nhớ được hẹn xa dần, thẻ quên quay lại vào ngày hôm sau. Hãy chấm thật: chấm dễ tay làm lịch ôn thưa hơn mức bạn cần.

Thẻ xuất hiện ở đây khi bạn xác nhận đã học một bài, luyện gõ một chủ đề hoặc thêm từ của mình.

## Luyện gõ

Chọn một chủ đề để xem danh sách từ và tiến độ, rồi bấm nút bắt đầu. Nút ghi sẵn cách luyện phù hợp và số từ. Các cách khác nằm ở **Chế độ khác**:

- **Học bài mới**: chép từng từ, sau đó nhìn nghĩa và tự gõ lại.
- Chép từ, gõ từ nghĩa, nghe rồi gõ, điền vào câu.
- Chọn nghĩa, họ từ, đồng nghĩa, cụm từ, khi từ có dữ liệu.

**Đã học** là từng trả lời đúng hoặc đã ôn thẻ. **Đã thuộc** là lịch ôn đã giãn tới 14 ngày trở lên. Bấm **Chọn nhiều chủ đề** để gộp các chủ đề cùng ngôn ngữ vào một phiên, hoặc **Tự chọn thẻ** để lấy từng thẻ.

Đang gõ mà bấm Quay lại thì về chủ đề, phần đã nộp vẫn còn. Bấm **Làm tiếp phiên dở** để gõ nốt.

## Kỹ năng & Trò chơi

Trên cùng là **Cần luyện lại**: từ hay sai, câu sai và điểm yếu. Bấm vào để luyện lại đúng phần đó. Tiếp theo là các dạng theo nhóm từ vựng, nghe, đọc và ngữ pháp. Mỗi dạng cho biết đang có bao nhiêu mục, dạng chưa có dữ liệu sẽ nói cần bổ sung gì.

**Xếp câu** dùng câu của những bài bạn đã học. **Ghép cặp** và **Thử thách tốc độ** mặc định tắt, bật trong **Cài đặt**. Điểm chơi tách khỏi kết quả học.

Khi đang luyện, menu tự ẩn để bạn tập trung. Luôn có nút dừng hoặc thoát trên màn hình.

## Cách tính lịch ôn

Trong **Cài đặt → Cách tính lịch ôn**, bạn chọn FSRS hoặc Leitner cho từng nhóm thẻ. **Xem chênh lệch** cho biết hạn ôn thay đổi ra sao trước khi lưu, và có nút trở lại lần đổi trước.
`,
  },
  {
    slug: "lo-trinh",
    title: "Lộ trình",
    about: "Đặt mục tiêu, xếp bài và số phút mỗi ngày",
    body: `
Lộ trình trả lời “học gì tiếp theo” khi bạn có đích đến, ví dụ một kỳ thi.

## Tạo lộ trình

1. Vào **Lộ trình → Mục tiêu mới**. Đặt tên, chọn loại, mức ưu tiên và ngày thi nếu có.
2. Ở **Bắt đầu từ**, chọn một mẫu có sẵn hoặc **Lộ trình trống**.
3. Ở **Phút học mỗi ngày**, nhập số phút cho từng thứ trong tuần. Ngày nghỉ để 0.
4. Bấm nút **Xem thay đổi**, đọc lại rồi **Xác nhận lưu**. Nút cho biết đang có mấy thay đổi.

## Chỉnh thứ tự

Đưa bài lên hoặc xuống, đổi ngày học và số phút, thêm bài ở mục **Thêm bài**. Khi đã có lộ trình, bài kế tiếp nằm trên cùng, còn **Thêm bài** và **Phút học mỗi ngày** thu gọn ở cuối. Khóa một bài để lịch tự động không dời nó đi.

Phần **Cần để ý** cảnh báo khi số phút không đủ trước ngày thi, hoặc một bài đứng trước bài mà nó cần.

## Khi đổi ý

Thay đổi chưa lưu nằm trong bản nháp, chưa ảnh hưởng tới lịch. Mỗi lần lưu tạo một phiên bản, và bạn khôi phục được bản cũ. Kết quả học luôn giữ nguyên.

Nếu hai máy cùng sửa, ứng dụng cho xem chỗ khác nhau để bạn chọn, không tự ghi đè.
`,
  },
  {
    slug: "tien-do",
    title: "Tiến độ và kỳ thi",
    about: "Đọc báo cáo, thi thử và xem lịch sử",
    body: `
## Tổng quan

Chọn **Phạm vi** (một mục tiêu, một chương trình hoặc một kỳ thi) và khoảng ngày. Báo cáo tách riêng từng trục như độ phủ, ghi nhớ, trắc nghiệm lần đầu, gõ đúng lần đầu, thực hành và thi thử.

Các trục không cộng thành một điểm chung. Đây là số liệu học của bạn, không phải khả năng đậu.

Từ danh sách bài chưa học, chọn nhiều bài rồi đưa thẳng vào lộ trình.

Bảng **Dữ liệu cho từng dạng bài** cho biết mỗi dạng luyện đang có bao nhiêu mục và còn thiếu bao nhiêu.

## Kỳ thi

1. Bấm **Thêm đề cương**, nhập tên, nguồn công khai, các phần và trọng số.
2. Gắn bài học vào từng phần.
3. Thi thử. Giờ chạy trên máy chủ nên rời trang vẫn tính giờ. Hết giờ, máy chủ chấm phần đã nhận.

Thiếu câu ở một phần bắt buộc thì không có điểm tổng.

## Lịch sử

Mọi lượt học, mới nhất ở trên. Bấm một dòng để xem câu đã trả lời và đáp án.
`,
  },
  {
    slug: "cai-dat-ngoai-tuyen",
    title: "Cài đặt, ngoại tuyến và sao lưu",
    about: "Giao diện, học khi mất mạng, tải bản sao dữ liệu",
    body: `
## Học tập và giao diện

Trong **Cài đặt → Học tập & Giao diện** có giao diện sáng, tối hoặc theo hệ thống, múi giờ, giờ nhắc học, mục tiêu mỗi ngày, trò chơi và cách tính lịch ôn. Các mục này theo tài khoản, dùng chung mọi máy.

Phần **Luyện gõ & Phát âm (trên máy này)** chỉ lưu ở trình duyệt đang dùng: tự sang từ tiếp theo, âm thanh, ảnh của từ và giọng đọc.

## Học khi mất mạng

Làm trước khi mất mạng, trên máy riêng của bạn:

1. Mở **Cài đặt → Thiết bị & Dữ liệu**.
2. Ở **Tin cậy máy này**, nhập mật khẩu đăng nhập và đặt một **mã mở** từ 8 ký tự.
3. Ở **Gói học khi mất mạng**, chọn phần muốn tải và số bài.

Gói được mã hóa bằng mã mở và tự khóa sau 15 phút không dùng. Mã mở không lưu ở đâu cả. **Quên mã thì phải xóa gói**, và các lượt chưa gửi trong gói sẽ mất.

Trong lúc mất mạng bạn đọc bài, ôn thẻ và luyện gõ được. Câu trắc nghiệm chờ máy chủ chấm. Có mạng lại, các lượt đang chờ tự gửi đi và không bị tính hai lần.

## Sao lưu

**Tải bản sao** trong **Thiết bị & Dữ liệu** tạo một tệp gồm lượt học, lộ trình, từ, ghi chú và kho bài. Tệp không có mật khẩu. Đặt **Nhắc sao lưu** để không quên. Bản sao này không gồm ảnh từ vựng và tệp trong thư viện.

## Dung lượng

Khi kho đầy trên 80%, ứng dụng dừng các việc phụ. Từ 95% thì khóa ghi để không mất dữ liệu. Sau khi dọn bớt, bấm **Đo lại và mở**.

## Cài như một ứng dụng

Trên Edge hoặc Chrome, bấm nút cài ứng dụng ở góc trên phần học. Trên điện thoại, dùng **Thêm vào màn hình chính** của trình duyệt.
`,
  },
  {
    slug: "ung-dung-windows",
    title: "Ứng dụng Windows",
    about: "Kho tài liệu trên máy, tra nhanh và bộ bài từ tài liệu",
    body: `
Ứng dụng có hai phần: phần học dùng chung máy chủ với web, và **Kho tài liệu máy** chạy hoàn toàn trên máy, không cần mạng.

## Kết nối

1. Mở **Cài đặt ứng dụng Windows & Địa chỉ máy chủ**, nhập **Địa chỉ Study Hub** của bạn.
2. Chọn **Vào học** và đăng nhập. Phiên này tách khỏi trình duyệt.
3. Nếu dòng trạng thái báo chưa kết nối được, sửa rồi bấm **Kiểm tra lại**.

## Kho tài liệu máy

Chọn thư mục đang chứa tài liệu học. Tệp ở nguyên chỗ cũ. Ghi chú, nhãn, bộ sưu tập và chỗ đang đọc nằm trong thư mục con **.study-hub**.

- Kéo tệp vào để chép vào kho.
- Đổi tên hay di chuyển tệp trong Explorer vẫn giữ ghi chú.
- Muốn sao lưu hoặc chuyển máy, chép cả thư mục.
- **Đừng xóa thư mục .study-hub**: tệp thì còn, nhưng ghi chú, nhãn và bộ sưu tập sẽ mất.

## Tạo bộ bài từ tài liệu

Mở một tệp Markdown hoặc văn bản, bôi đen đoạn cần học, chọn **Tạo bộ bài**. Sửa thẻ và câu hỏi rồi bấm **Duyệt bộ bài**. Khi mất mạng, bộ nằm ở **Chờ gửi** và tự gửi lại sau.

## Tra nhanh từ ứng dụng khác

Bật **Phím gọi tra nhanh từ ứng dụng khác**. Sao chép một từ tiếng Anh rồi bấm tổ hợp phím để mở cửa sổ nổi.

Từ vừa sao chép được gửi tới từ điển trên mạng. **Đừng bấm phím này khi vừa sao chép mật khẩu** hay nội dung riêng tư.
`,
  },
  {
    slug: "phim-tat",
    title: "Phím tắt",
    about: "Tìm nhanh và mọi phím tắt trong ứng dụng",
    body: `
## Tìm nhanh

Bấm **Ctrl + K** hoặc nút kính lúp ở phần học. Một ô tìm được tất cả: bài học, từ của bạn, ghi chú, màn hình và các lệnh như bắt đầu phiên hôm nay. Dùng phím mũi tên để chọn và **Enter** để mở.

Trong phần học, bấm **?** để xem bảng phím tắt mà không rời màn hình. Phím này không chạy khi bạn đang gõ trong một ô.

${shortcuts.map((group) => `## ${group.title}

| Phím | Việc |
| --- | --- |
${group.keys.map(([keys, what]) => `| **${keys.join(" + ")}** | ${what} |`).join("\n")}`).join("\n\n")}

Trên máy Mac, dùng **Cmd** thay cho **Ctrl** khi tìm nhanh và khi dùng Canvas.
`,
  },
  {
    slug: "cau-hoi-thuong-gap",
    title: "Câu hỏi thường gặp",
    about: "Khi có gì đó không như bạn nghĩ",
    body: `
## Vì sao tôi không thấy thẻ nào để ôn?

Thẻ chỉ xuất hiện sau khi bạn xác nhận đã học một bài có thẻ, luyện gõ một chủ đề hoặc thêm từ của mình. Nếu đã làm rồi, có thể hôm nay chưa thẻ nào đến hạn.

## Vì sao một dạng luyện bị khóa?

Dạng đó cần loại dữ liệu mà bài hoặc từ của bạn chưa có, như câu ví dụ, đồng nghĩa hay cụm từ. Bổ sung khi sửa từ, hoặc bật thêm một gói có sẵn.

## Tắt gói hoặc cất bộ bài có mất kết quả không?

Không. Cả hai chỉ ẩn khỏi danh sách. Bật lại là thấy như cũ.

## Tôi trả lời khi mất mạng. Kết quả đâu?

Nó đang chờ gửi. Mở **Cài đặt → Thiết bị & Dữ liệu** để xem **Lượt chưa gửi** và bấm **Gửi ngay** khi có mạng.

## Tôi quên mã mở của máy này

Không có cách lấy lại mã. Chọn **Quên mã mở** để xóa gói trên máy rồi tải lại. Mọi thứ đã đồng bộ vẫn còn trên máy chủ, chỉ mất các lượt chưa gửi.

## Vì sao tôi bị đăng xuất hoặc bị khóa?

Sau 15 phút không dùng, máy đã tin cậy sẽ khóa gói học, còn máy chưa tin cậy sẽ đăng xuất.

## Máy không đọc được từ

Trình duyệt dùng giọng đọc của hệ điều hành. Cài thêm giọng tiếng Anh hoặc tiếng Trung trong phần ngôn ngữ của máy, rồi chọn lại ở **Giọng đọc ưu tiên**.

## Ứng dụng báo khóa ghi

Kho dữ liệu gần đầy nên việc ghi tạm dừng để không mất gì. Dọn bớt rồi bấm **Đo lại và mở** trong **Cài đặt**.

## Dữ liệu nào được gửi ra ngoài?

Mặc định là không có. Chỉ khi bạn bấm nút tương ứng: tra từ điển trên mạng gửi đúng cụm đã chọn, nhập thông minh gửi từ cần tra nghĩa, gợi ý bằng AI gửi đúng đoạn hiện trong ô xem trước.
`,
  },
];
export const guide = articles.map((a) => ({ ...a, body: a.body.trim() }));

// What a reader sees, without the marks of Markdown, line by line.
const linesOf = (body: string) => body.replace(/\]\([^)]*\)/g, "").replace(/^\|[-| ]+\|$/gm, "").replace(/[*#[|]/g, " ").split("\n")
  .map((line) => line.replace(/^\s*(-|\d+\.)\s/, "").replace(/\s+/g, " ").trim()).filter(Boolean);
const spaced = (text: string) => " " + fold(text).replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";

/** The articles with every word that was typed, the best first, each with the line that says the most about it. */
export function searchGuide(query: string): (Article & { line: string })[] {
  const phrase = spaced(query).trimEnd(), words = phrase.split(" ").filter(Boolean);
  if (!words.length) return guide.map((a) => ({ ...a, line: a.about }));
  // A word can be half typed, but it starts where a word starts. The whole phrase counts more than its words apart.
  const hits = (text: string) => {
    const plain = spaced(text);
    return words.filter((w) => plain.includes(" " + w)).length + (plain.includes(phrase) ? words.length : 0);
  };
  return guide.flatMap((a) => {
    const lines = [a.about, ...linesOf(a.body)], text = spaced([a.title, ...lines].join(" "));
    if (!words.every((w) => text.includes(" " + w))) return [];
    const line = lines.reduce((best, l) => (hits(l) > hits(best) ? l : best));
    return [{ ...a, line, score: 2 * hits(a.title) + hits(line) }];
  }).toSorted((a, b) => b.score - a.score);
}
export const articleOf = (slug: string) => guide.find((a) => a.slug === slug);
export const headingsOf = (body: string) => [...body.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
