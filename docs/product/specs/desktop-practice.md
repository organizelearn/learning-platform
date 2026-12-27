# Desktop mới · Luyện ngoại ngữ từ LearnAndType

> Một phần · Rà soát 26/12/2026 · Đã chạy ở bản thử local, gồm tiện ích Electron tùy chọn của F-24. Chưa nghiệm thu
> Căn cứ từ [kiểm kê](../../architecture/legacy-desktop.md), [ADR Windows](../../architecture/decisions/002-windows.md) và [thư viện Anh–Trung](https://github.com/organizelearn/kowledge-base/blob/main/docs/language-library.md). Cập nhật khi đổi chức năng kế thừa, cơ chế gõ hoặc chiến lược Windows.

## Phạm vi nghiệm thu trên Study Hub

Đối chiếu từng dòng với [test-plan](../../quality/test-plan.md) và [truy vết](../../delivery/traceability.md). Các kịch bản dưới đây chưa chạy.

| Story | Kết quả cần chứng minh | Mốc |
| --- | --- | --- |
| US-20 / TC-20 | IME không nộp nhầm, gõ sửa không nâng lịch, nối mạng không nhân đôi | M2 |
| US-21 / TC-21 | Hai nhánh IELTS dùng chung một topic, dịch mở không bị chấm sai theo một câu mẫu | M3 |
| US-22 / TC-22 | Hủy chuyển lịch thì giữ nguyên hạn và thuật toán của bản cũ | M3 |
| US-23 / TC-23 | Hai nghĩa có hai ID, từ trùng không tạo thêm thẻ, note không tự công khai | M3 |
| US-24 / TC-24 | Tắt các tùy chọn thì không đọc clipboard, không chạy nền, không sửa điểm thi | M4 |

## Từ màn hình cũ đến desktop mới

Đường dẫn trong bảng tương đối từ `LearnAndType-main/src/renderer/src/` ở tag `archive/learn-and-type-ref`. Đã có là bằng chứng trong source cũ. Tất cả quyết định ở cột cuối là đề xuất cho Study Hub.

| Trải nghiệm đã có | Nơi đối chiếu | Quyết định cho bản mới |
| --- | --- | --- |
| Tổng quan, mục tiêu từ và phút, tổng kết tuần | pages/Dashboard.tsx, core/goals.ts, core/weekly.ts, components/GoalCard.tsx | Đưa vào Hôm nay M2. Tách phút học, lượt gõ và số từ khác nhau |
| Duyệt, chủ đề, gói thi, phân loại | pages/Browse.tsx, pages/Packs.tsx, core/packs.ts, core/examPlan.ts | Lọc theo ngôn ngữ, mốc, kỹ năng, từ yếu và hạn ôn. M3 xem gợi ý khối lượng rồi duyệt thủ công |
| Học theo nhóm, gõ chỉ chữ, nhớ, nghe, điền | [buildQueue](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/core/queue.ts), store/practiceStore.ts, pages/TextTyping.tsx | F-20. Dùng chung bộ gõ cho hai ngôn ngữ, có chế độ ẩn hình và ẩn độ dài |
| Trắc nghiệm, định nghĩa, họ từ, gần nghĩa, kết hợp từ | core/choice.ts, core/definitions.ts, core/drill.ts | F-21. Chỉ bật khi có dữ liệu, không tự sinh đáp án nhiễu chưa kiểm duyệt |
| Nghe chép, gõ chép, dịch, đọc hiểu | pages/TextPractice.tsx, core/textDiff.ts, db/textRepo.ts | F-21. Giữ vị trí từng câu, phân biệt chép chính xác với dịch mở |
| Lịch ôn thẻ và đoạn | [applyReview và applyGrade](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/core/srs.ts), pages/Review.tsx | F-22. Giữ lịch cũ, chỉ áp dụng thuật toán mới sau xem trước |
| Phân tích lỗi, tốc độ, heatmap, luyện lại | [mistakeReport](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/core/mistakes.ts), pages/Stats.tsx, components/ActivityHeatmap.tsx | F-20 và F-13. Lọc lỗi theo ngôn ngữ, nhấn luyện lại tạo phiên mới |
| Nhập CSV, dán đoạn, tự phân loại | core/smartParse.ts, core/csv.ts, core/classify.ts, components/SmartImport.tsx | F-23. Preview trước ghi, lọc trùng theo nghĩa, không yêu cầu Gemini |
| Sổ tay Markdown, ghim, liên kết hai chiều | [parseWikiLinks](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/core/notes.ts), db/noteRepo.ts | F-23. Lưu riêng theo chủ, nối tới ID ổn định thay vì chỉ ghép tên |
| Tra nhanh clipboard, khay, mở cùng Windows, giọng đọc và nhắc | [Electron main](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/main/index.ts), pages/QuickLookup.tsx, hooks/useSpeech.ts, hooks/useReminder.ts | F-24. Dán thủ công trong PWA, đánh giá Electron cho tích hợp hệ điều hành. Không mặc định cấp quyền |
| Trò chơi, XP, huy hiệu và chuỗi ngày | pages/Games.tsx, core/game.ts, core/xp.ts, core/achievements.ts | F-24. Tùy chọn sau MVP, lọc riêng khỏi mức sẵn sàng thi và báo cáo ghi nhớ |
| Sao lưu | db/repo.ts, pages/Settings.tsx | US-01 và US-03. [Đối soát từng bảng](../../architecture/legacy-desktop.md) trước chuyển |

## F-20 · Phiên luyện bàn phím M2

**Nhu cầu.** Tôi muốn từ một bài đã đọc có thể che đáp án, tự gõ, biết sai ở đâu và luyện lại. Điều kiện là đã chọn chủ đề có thẻ, đúng chủ và có phiên bản nội dung đã lưu. Web có nút thay phím tắt. Windows ưu tiên bàn phím. Mở offline từ gói đã chọn.

1. **Hôm nay → Luyện gõ**. Chọn Anh hoặc Trung, mục tiêu, chủ đề, loại bài và số thẻ, gợi ý 10 hoặc số thẻ có sẵn nếu ít hơn. Bài học ưu tiên từ mới, bổ sung từ đến hạn. Ôn chỉ lấy thẻ đến hạn. Nếu rỗng, cho chọn nhóm khác hoặc mở hồ sơ để bổ sung thẻ.
2. **Màn luyện**. Thanh trên hiện tiến độ và số chờ đồng bộ. Chính giữa hiển thị câu, vùng nhập, IPA hoặc Pinyin tùy chế độ. Cạnh phải cho bật nghĩa, giọng, gợi ý và ghi chú. Chép trước rồi xáo thứ tự, che từ và tự nhớ. Khi điền câu phải che đáp án trong cả câu lẫn gợi ý. Nếu không có ngữ cảnh phù hợp, chuyển sang nhớ từ sau thông báo.
3. **Gõ và phản hồi**. Enter nộp hoặc chuyển, Ctrl+Space nghe lại khi không xung đột bộ gõ, Esc tạm dừng và xác nhận thoát. Dùng nút Gợi ý, giữ Tab cho di chuyển focus. Không có giọng thì đổi chế độ sau khi người dùng chọn. Tô ký tự sai kèm chỉ dấu bằng chữ. Không tự nộp trong lúc IME đang ghép hoặc bằng chính phím Enter chốt ứng viên.
4. **Chấm**. Tiếng Anh chuẩn hóa NFC, khoảng trắng, dấu nháy, gạch ngang và tùy chọn phân biệt hoa thường theo [normalize](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/core/typing.ts). Tiếng Trung tách bài gõ chữ Hán và bài Pinyin. Chỉ so sau xác nhận IME. Pinyin chuẩn giữ thanh và ü, không tính ní hǎo là cách viết từ điển của nǐ hǎo. Không dùng kết quả bấm phím tạo âm để kết luận lỗi chữ. Không tự quy đổi phồn thể nếu bài chưa cho phép.
5. **Luyện lại**. Chép chỉ để làm quen. Sai ở pha kiểm tra thì hiện bản đúng, cho gõ sửa và xếp lại sau tối đa ba câu khác, tối đa ba lần xếp lại mỗi mục. Hết hàng đợi thì đưa về cuối. Mỗi lần thực sự nộp có ID mới, retry mạng dùng ID cũ. Gõ sửa theo mẫu không làm tăng trí nhớ.
6. **Tổng kết**. Hiện đúng lần đầu, số dùng gợi ý, thời gian hoạt động, danh sách khó và nút luyện lỗi. Tiếng Anh dùng WPM bằng ký tự đúng / 5 / phút gõ, tiếng Trung dùng số chữ đúng/phút sau xác nhận. Thời gian bằng 0 hiển thị thiếu mẫu. Không so sánh hai đơn vị. Tách vòng lặp sửa khỏi tính đúng lần đầu.

**Dữ liệu.** Lưu PracticeSession, PracticeAttempt theo [mô hình](../../architecture/data-model.md). Đồng bộ theo ID qua outbox. Chỉ chốt điểm sau xác nhận máy chủ, offline ghi tạm. Ở M2, tự chấm Nhớ/Quên theo F-09 là nguồn lịch thẻ, không cộng thêm lần tự đánh giá do đã gõ. Mở lại phiên dở từ vị trí đã lưu. Hết dung lượng thì dừng nhận lượt và giữ nội dung đang gõ trên màn hình.

| Given | When | Then |
| --- | --- | --- |
| Quầy lễ tân có thẻ reception desk | Chép đúng, tự gõ sai rồi sửa theo mẫu | Một lỗi lần đầu, không coi chép là đã nhớ, có một mục luyện lại |
| Chào hỏi có thẻ 你好 | Nhấn Enter chọn chữ khi IME đang ghép rồi Enter nộp | Chỉ một lượt, không ghi lỗi từ các phím nihao trung gian |
| Thiết bị mất mạng và đã chọn gói | Nộp, đóng, mở lại rồi nối mạng hai lần | Giữ đúng tiến độ, một bản ghi cho mỗi ID, không lưu nội dung clipboard |
| Một thẻ luôn sai | Nộp sai liên tục | Kết thúc sau lượt gốc và tối đa ba lần thử lại, vẫn thấy thẻ trong mục khó |

## F-21 · Câu, đoạn và bài tập M3

**Xếp câu** mở từ bài đã xác nhận hoặc Hôm nay. Chọn bài để luyện từng câu, gồm cả hai nhánh IELTS. Gợi ý giữ phần đầu đúng và thêm một ô. Chấm theo thứ tự từ tiếng Anh hoặc chữ Hán trong câu gốc, bỏ dấu câu ngoài từ. Đây là bài nhớ lại câu đã đọc, không đánh giá các cách diễn đạt tương đương. Khi hết bài, có thể chỉ làm lại các câu sai hoặc đã cần gợi ý. Lưu bằng lượt `passage` có `task=order`, giữ nhánh, chỉ số câu và phiên bản bài. Kết quả khi mất mạng là tạm tính cho tới khi máy chủ xác nhận.

Chọn câu/đoạn có thứ tự, ngôn ngữ và nguồn. Hiển thị từng câu, nghe nếu có giọng, cho gõ hoặc dịch, lưu vị trí theo revision. Chép so với văn bản gốc, hiển thị thêm, thiếu, thay thế và độ chính xác. Không dùng cách tách theo khoảng trắng của tiếng Anh cho chữ Hán. Dịch và nói có thể có nhiều câu đúng, chỉ tự so với mẫu và checklist. Câu đọc hiểu xác định mới chấm theo quiz. IELTS giữ riêng branch academic/general trong lượt, chung contentId của topic. HSK có hai chiều dịch. Thiếu ghi âm không cấp điểm nghe. Offline chỉ dùng văn bản, giọng và đáp án được phép trong gói.

## Luyện gõ theo chủ đề

> Thêm 27/12/2026, chưa nghiệm thu. Dùng chung US-20.

Mở từ **Luyện tập → Luyện gõ** hoặc nút **Luyện gõ chủ đề này** trong bài có thẻ từ.

- **Trước khi đọc bài.** Lượt gõ phải nêu đúng thẻ. Máy chủ nhận mọi chế độ gõ, chỉ mở ôn thẻ đó và không đánh dấu bài đã đọc.
- **Trạng thái từ.** Đã học là từng trả lời đúng hoặc đã ôn thẻ. Đã thuộc là khoảng ôn từ 14 ngày, giống báo cáo. Cần ôn là đến hạn theo lịch thẻ.
- **Chọn từ.** Học bài mới và Chép từ lấy từ chưa học trước. Các chế độ khác lấy từ đến hạn và hay sai trước. Cùng mức thì từ lâu chưa luyện đi trước. Mỗi phiên tối đa 50 từ, riêng Học bài mới tối đa 200.
- **Chép từ.** Chỉ có pha chép, không có gợi ý, không đổi lịch và không tính vào từ hay sai.
- **Chưa đủ dữ liệu.** Pinyin, họ từ, đồng nghĩa và cụm từ chỉ hiện khi chủ đề có dữ liệu. Điền câu, đoán nghĩa và nghe nói rõ còn thiếu gì.

## Luyện theo kỹ năng

> Đã chạy trên máy phát triển 26/12/2026 bằng dữ liệu thử, chưa nghiệm thu. Dùng chung US-20, US-21 và US-24.

Mở từ **Hôm nay** hoặc **Ôn thẻ**. Trang lọc theo tiếng Anh, tiếng Trung hoặc kiến thức. Mỗi dạng cho biết số thẻ hoặc câu của bài **đã học**. Khi chưa có, trang chỉ ra bài cần học trước hoặc nói rằng chưa bài nào có dữ liệu.

| Nhóm | Dạng | Dữ liệu cần |
| --- | --- | --- |
| Từ vựng | Lật thẻ, ghép cặp, đoán nghĩa theo câu, từ cùng họ, đồng nghĩa, cụm từ | Thẻ. Ba dạng cuối cần `x-family`, `x-synonyms`, `x-collocations` |
| Gõ | Gõ mẫu rồi gõ nhớ, Pinyin, thử thách 60 giây, từ hay sai | Thẻ. Thử thách cần bật trò chơi trong Cài đặt |
| Nghe | Nghe rồi gõ, nghe chép câu, nghe hiểu | Giọng đọc của máy. Nghe hiểu cần `x-skill: listening` và `x-listen` |
| Đọc và ngữ pháp | Đọc hiểu, điền khuyết, xếp câu, tìm lỗi, ngữ pháp | Câu hỏi. `x-skill` cho biết dạng, bỏ trống là đọc hiểu |
| Ôn tập và động lực | Câu sai theo dạng, bài yếu 30 ngày, thẻ đến hạn, chuỗi ngày, mục tiêu, thử thách tuần | Lượt học đã lưu |

- **Đáp án.** Lựa chọn sai chỉ lấy từ thẻ khác đã duyệt. Từ đồng nghĩa hoặc cùng họ với thẻ đang hỏi không bị đưa vào làm lựa chọn sai. Không đủ lựa chọn thì chuyển sang gõ, và mục nào trong danh sách đã duyệt cũng được tính đúng.
- **Câu hỏi.** Mỗi phiên tối đa 20 câu từ 10 bài. Câu chưa làm đứng trước, rồi tới câu sai lần gần nhất. Mỗi câu có kết quả riêng, có đoạn gốc và nút mở bài. Tra được các từ là thẻ của bài.
- **Nghe hiểu.** Nghe lại bao nhiêu lần cũng được. Lời đọc hiện sau khi trả lời. Máy thiếu giọng đọc thì trang nói rõ và các dạng khác vẫn dùng được. Câu nghe không vào đề thi thử.
- **Thử thách tốc độ.** Enter chọn chữ của bộ gõ không nộp. Điểm và kỷ lục lưu riêng. Phần luyện lại từ sai là phiên gõ nhớ bình thường.
- **Động lực.** Ngày tính theo múi giờ tài khoản. Làm lại cùng một thẻ hoặc câu trong ngày chỉ tính một lần. Hôm nay chưa học thì chuỗi tới hôm qua còn nguyên. Thử thách tuần là đạt mục tiêu 5 trong 7 ngày gần nhất.

Nói và viết hiện chỉ là chủ đề để đọc.

## F-22 · Lịch luyện nâng cao M3

Thử trên bản sao các ca trong [srs.test.ts](https://github.com/organizelearn/learning-platform/blob/e69809c/LearnAndType-main/src/renderer/src/core/srs.test.ts). Thẻ cũ giữ nguyên hạn cho tới khi chọn thuật toán. Chỉ một bộ lập lịch được quyền ghi cho mỗi thẻ. Ghim phiên bản thuật toán, hiển thị chênh lệch trước khi chuyển và khôi phục snapshot khi hủy. Xem [luật kế thừa](../../engineering/learning-engine.md).

## F-23 · Nhập nhanh và sổ tay M3

Dán danh sách hoặc CSV, chọn ngôn ngữ, xem từng dòng hợp lệ, trùng, thiếu nghĩa và gợi ý nhóm. Không suy nghĩa bằng AI tự động. Cho sửa, bỏ qua hoặc tạo nghĩa mới. Nội dung cá nhân mặc định riêng tư, chỉ xuất Markdown khi chủ chọn rồi duyệt. Từ đoạn đã học, ghi chú và gắn ID tới thẻ hoặc câu, hỗ trợ đọc liên kết cũ, báo mơ hồ thay vì chọn sai. Không tải ảnh ngoài tự động.

## F-24 · Tích hợp Windows và tùy chọn M4

Thử tách tiện ích Electron nhỏ chỉ khi cần phím toàn cục. Chủ bật riêng tra nhanh, khay, khởi động cùng Windows, nhắc học. Khi người dùng gọi mới đọc cụm đã sao chép, cho duyệt trước khi lưu. Mặc định không gửi clipboard ra mạng, không thao tác khi ứng dụng đã thoát. Phím bị chiếm thì báo đổi hoặc dán thủ công. Trò chơi dùng cùng kho từ, XP riêng và không tự tác động lịch thi. Có thể bỏ cả phần này nếu không cần. Xem [backlog](../../delivery/backlog.md).
