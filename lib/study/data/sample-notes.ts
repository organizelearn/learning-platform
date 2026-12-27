import type { Note } from "../words";

/** Sổ tay mẫu: ghi chú ngữ pháp tiếng Anh cơ bản. Người dùng nạp thủ công, sửa/xóa tự do. */
export const SAMPLE_NOTES: Omit<Note, "archived" | "legacy">[] = [
  {
    title: "📘 Cách dùng sổ tay",
    tags: ["hướng dẫn"],
    pinned: true,
    links: [],
    body: `Đây là nơi lưu **kiến thức tiếng Anh** của riêng bạn.

- Viết bằng **Markdown**: \`## tiêu đề\`, \`- gạch đầu dòng\`, \`**đậm**\`, \`> ví dụ\`, bảng…
- Liên kết tới từ vựng: gõ \`[[deadline]]\` để liên kết tới từ trong *Từ của tôi*.
- Liên kết tới ghi chú khác: \`[[note:Thì hiện tại hoàn thành]]\`.
- Gắn **nhãn** để lọc nhanh, **ghim** ghi chú hay dùng.

> Các ghi chú mẫu dưới đây chỉ là gợi ý — cứ sửa, bổ sung hoặc ẩn đi.`,
  },
  {
    title: "Thì hiện tại đơn vs hiện tại tiếp diễn",
    tags: ["ngữ pháp", "thì"],
    pinned: false,
    links: [],
    body: `| | Hiện tại đơn | Hiện tại tiếp diễn |
|---|---|---|
| Cấu trúc | S + V(s/es) | S + am/is/are + V-ing |
| Dùng khi | thói quen, sự thật, lịch trình | việc đang diễn ra, tạm thời, kế hoạch gần |
| Dấu hiệu | always, usually, every day | now, at the moment, this week |

> She **works** in a bank. (công việc cố định)
> She **is working** from home this week. (tạm thời)

**Động từ trạng thái** (know, like, want, believe, own…) thường **không** dùng tiếp diễn:
❌ I am knowing him. → ✅ I **know** him.`,
  },
  {
    title: "Thì hiện tại hoàn thành",
    tags: ["ngữ pháp", "thì"],
    pinned: false,
    links: [],
    body: `**Cấu trúc:** \`S + have/has + V3\`

**Dùng khi:**
1. Trải nghiệm (không nói thời điểm): *I have visited Japan twice.*
2. Hành động bắt đầu trong quá khứ, còn tiếp diễn: *She has worked here **since** 2020 / **for** five years.*
3. Kết quả liên quan hiện tại: *I have lost my keys.* (giờ vẫn chưa thấy)

**Dấu hiệu:** already, yet, just, ever, never, since, for, so far, recently.

⚠️ Có thời điểm quá khứ cụ thể (yesterday, in 2019, last week) → dùng **quá khứ đơn**.
❌ I have seen him yesterday. → ✅ I **saw** him yesterday.`,
  },
  {
    title: "Câu điều kiện loại 0, 1, 2, 3",
    tags: ["ngữ pháp", "câu điều kiện"],
    pinned: false,
    links: [],
    body: `| Loại | If-clause | Main clause | Ý nghĩa |
|---|---|---|---|
| 0 | hiện tại đơn | hiện tại đơn | sự thật hiển nhiên |
| 1 | hiện tại đơn | will + V | có thể xảy ra ở tương lai |
| 2 | quá khứ đơn (were) | would + V | không có thật ở hiện tại |
| 3 | had + V3 | would have + V3 | không có thật ở quá khứ |

> If you heat ice, it **melts**.
> If it rains tomorrow, we **will cancel** the trip.
> If I **were** you, I **would accept** the offer.
> If she **had studied**, she **would have passed**.

**Đảo ngữ (văn trang trọng, hay gặp TOEIC):**
- Should you have any questions, please contact us. (= If you have…)
- Had I known, I would have called. (= If I had known…)`,
  },
  {
    title: "Câu bị động",
    tags: ["ngữ pháp", "bị động"],
    pinned: false,
    links: [],
    body: `**Công thức chung:** \`be (chia theo thì) + V3\`

| Thì | Bị động |
|---|---|
| Hiện tại đơn | The report **is checked** every day. |
| Quá khứ đơn | The contract **was signed** yesterday. |
| Hiện tại hoàn thành | The order **has been shipped**. |
| Tương lai / modal | The meeting **will be held** / **must be finished**. |
| Tiếp diễn | The room **is being cleaned**. |

**Khi nào dùng:** không biết / không quan trọng ai làm; văn trang trọng, thông báo.
**Have something done:** *I had my car repaired.* (nhờ người khác làm)`,
  },
  {
    title: "Mạo từ a / an / the",
    tags: ["ngữ pháp", "mạo từ"],
    pinned: false,
    links: [],
    body: `- **a / an**: danh từ đếm được số ít, nhắc lần đầu, chưa xác định. *an* trước **âm** nguyên âm: an hour, an MBA, **a** university, **a** European.
- **the**: đã xác định / duy nhất / đã nhắc trước: *the sun, the manager of our team, the best option*.
- **Không mạo từ**: danh từ số nhiều / không đếm được nói chung: *Information is power. Prices are rising.*

Cụm cố định: go to **bed / school / work** (không "the"); play **the** piano; in **the** morning; at night.`,
  },
  {
    title: "Giới từ chỉ thời gian: in / on / at",
    tags: ["ngữ pháp", "giới từ"],
    pinned: false,
    links: [],
    body: `- **at** + giờ, thời điểm: at 7 a.m., at noon, at night, at the weekend (BrE)
- **on** + ngày, thứ: on Monday, on 5 May, on my birthday, on time (đúng giờ)
- **in** + tháng, năm, mùa, buổi: in July, in 2025, in the morning, in time (kịp lúc)

Mẹo nhớ: **in** (rộng nhất) → **on** → **at** (hẹp nhất).
Không dùng giới từ trước: next, last, this, every, tomorrow → *I'll see you **next week**.*`,
  },
  {
    title: "Danh động từ vs động từ nguyên mẫu (V-ing / to V)",
    tags: ["ngữ pháp", "cấu trúc"],
    pinned: false,
    links: [],
    body: `**+ V-ing:** enjoy, avoid, finish, consider, suggest, mind, keep, deny, look forward to, be used to
**+ to V:** want, decide, plan, hope, agree, refuse, promise, afford, manage, expect

**Đổi nghĩa:**
- stop **doing** (ngừng làm) / stop **to do** (dừng lại để làm)
- remember **doing** (nhớ đã làm) / remember **to do** (nhớ phải làm)
- try **doing** (thử làm) / try **to do** (cố gắng làm)

> I look forward to **hearing** from you. (to ở đây là giới từ!)`,
  },
  {
    title: "Mệnh đề quan hệ: who / which / that / whose",
    tags: ["ngữ pháp", "mệnh đề quan hệ"],
    pinned: false,
    links: [],
    body: `- **who**: người — *The woman **who** called you is my boss.*
- **which**: vật; hoặc cả mệnh đề — *He was late, **which** annoyed everyone.*
- **that**: người / vật, **chỉ** trong mệnh đề xác định (không có dấu phẩy)
- **whose**: sở hữu — *the company **whose** profits doubled*
- **where / when**: nơi chốn / thời gian

**Có dấu phẩy** (không xác định): thông tin thêm, **không** dùng *that*.
❌ My brother, that lives in Hanoi, … → ✅ My brother, **who** lives in Hanoi, …`,
  },
  {
    title: "Từ dễ nhầm: affect / effect, lose / loose…",
    tags: ["phân biệt"],
    pinned: false,
    links: [],
    body: `| Cặp từ | Phân biệt |
|---|---|
| [[affect]] / [[effect]] | affect (v) ảnh hưởng · effect (n) tác động |
| lose / loose | lose (v) mất, thua · loose (adj) lỏng |
| rise / raise | rise (nội động từ) tăng · raise sth (ngoại động từ) nâng |
| borrow / lend | borrow **from** (mượn) · lend **to** (cho mượn) |
| economic / economical | thuộc kinh tế · tiết kiệm |
| advice / advise | advice (n, không đếm được) · advise (v) |
| fewer / less | fewer + số nhiều đếm được · less + không đếm được |`,
  },
  {
    title: "Cụm từ email công việc",
    tags: ["viết", "email", "toeic"],
    pinned: false,
    links: [],
    body: `**Mở đầu:**
- I am writing to inquire about / to confirm / to follow up on…
- Thank you for your prompt reply.

**Đề nghị lịch sự:**
- Could you please send me…? / I would appreciate it if you could…
- Please let me know if you have any questions.

**Đính kèm:** Please find attached the revised proposal.

**Kết thư:**
- I look forward to hearing from you.
- Best regards, / Kind regards,`,
  },
  {
    title: "Mẹo nghe – chép chính tả",
    tags: ["phương pháp", "nghe"],
    pinned: false,
    links: [],
    body: `1. Nghe cả câu **1 lần** không gõ, nắm ý chính.
2. Nghe lại, gõ theo **cụm** (3–5 từ), chú ý từ nối âm.
3. Chú ý âm hay bị nuốt: đuôi **-s / -ed**, mạo từ **a / the**, trợ động từ **have / will** rút gọn ('ve, 'll).
4. Sau khi xem đáp án, **đọc to** lại câu theo máy (shadowing).
5. Từ sai nhiều lần → ghi vào sổ tay và luyện lại trong phần Ôn tập.

Nối âm thường gặp: *want to → wanna*, *going to → gonna*, *did you → didja*, *an apple → a-napple*.`,
  },
];
