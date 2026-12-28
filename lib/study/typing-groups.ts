import { cardIdsOf, type Summary } from "./types";

// Numbers refer to stable vocabulary IDs within a course, never list positions.
const assignments: Record<string, Record<string, number[]>> = {
  "en-toeic-225": {
    "Văn phòng": [1, 3, 4, 11],
    "Không gian và lối vào": [2, 6, 9, 12],
    "Nhân sự": [5, 7, 10],
    "Bưu phẩm": [8],
  },
  "en-toeic-400": {
    "Lịch hoạt động": [1, 4, 6, 7, 12],
    "Di chuyển": [2, 5, 8, 11],
    "Thay đổi và dịch vụ": [3, 9, 10],
  },
  "en-toeic-550": {
    "Đặt hàng": [1, 3, 4, 7, 11],
    "Chứng từ và giá": [2, 8],
    "Bảo hành và hoàn tiền": [5, 6, 9],
    "Vận chuyển": [10, 12],
  },
  "en-toeic-785": {
    "Họp và văn bản": [1, 2, 6, 10, 12],
    "Quản lý và phân công": [3, 9, 11],
    "Thiết bị và công suất": [4, 5],
    "Chi phí": [7, 8],
  },
  "en-toeic-900": {
    "Tuyển dụng": [1, 2, 4, 10],
    "Hợp đồng": [3, 6, 8, 9],
    "Điều chỉnh và giới hạn": [5, 7, 11, 12],
  },
  "en-toeic-945": {
    "Đánh giá kinh doanh": [1, 2, 5, 7, 11],
    "Hiệu suất vận hành": [3, 4, 6, 10],
    "Triển khai sản phẩm": [8, 9, 12],
  },
  "en-toeic-990": {
    "Điều khoản và hiệu lực": [1, 2, 4, 8, 10, 11],
    "Phân bổ nguồn lực": [3, 5, 6],
    "Vận hành và dự phòng": [7, 9, 12],
  },
  "en-ielts-to-3-5": {
    "Gia đình và quan hệ": [1, 5, 11],
    "Nơi ở và môi trường": [2, 4, 7],
    "Sinh hoạt": [3, 9, 12],
    "Học tập và nghỉ ngơi": [6, 8, 10],
  },
  "en-ielts-4-0-4-5": {
    "Sức khỏe": [1, 2],
    "Mua sắm": [3, 4],
    "Giải trí": [5, 8, 11],
    "Đi lại": [6, 7, 9],
    "Cộng đồng và môi trường": [10, 12],
  },
  "en-ielts-5-0-5-5": {
    "Giáo dục": [1, 3, 4, 7, 9, 11],
    "Nghề nghiệp": [2, 5, 8, 12],
    "Sinh hoạt và đi lại": [6, 10],
  },
  "en-ielts-6-0-6-5": {
    "Môi trường": [1, 2, 3, 5, 6, 10, 12],
    "Công nghệ": [4, 7, 9],
    "Giao thông và vận tải": [8, 11],
  },
  "en-ielts-7-0-7-5": {
    "Giáo dục": [1, 5],
    "Văn hóa": [2, 7, 10, 12],
    "Đời sống xã hội": [3, 6, 8, 11],
    "Việc làm": [4, 9],
  },
  "en-ielts-8-0-8-5": {
    "Tâm lý và nhận thức": [1, 2, 5, 12],
    "Nghiên cứu": [3, 7, 10],
    "Đạo đức và giao tiếp": [4, 6, 11],
    "Kinh tế và việc làm": [8, 9],
  },
  "en-ielts-9-0": {
    "Xã hội và công bằng": [1, 7, 10],
    "Bản sắc văn hóa": [2, 4, 5, 8],
    "Nghiên cứu và đo lường": [3, 6, 12],
    "Động lực": [9, 11],
  },
  "zh-hsk-01": {
    "Giới thiệu và gia đình": [1, 2, 3, 4, 5],
    "Sinh hoạt và sở thích": [6, 7, 11],
    "Thời gian và địa điểm": [8, 9, 10, 12],
  },
  "zh-hsk-02": {
    "Mua sắm": [1, 2, 3, 6],
    "Phương hướng và đi lại": [4, 5, 11, 12],
    "Giao tiếp": [7, 8],
    "Sinh hoạt và thời gian": [9, 10],
  },
  "zh-hsk-03": {
    "Di chuyển": [1, 3, 5, 6, 11, 12],
    "Du lịch": [2, 4, 9],
    "Dịch vụ": [7, 8, 10],
  },
  "zh-hsk-04": {
    "Công việc": [1, 2, 3, 6, 12],
    "Năng lực và thái độ": [4, 5, 10],
    "Chi tiêu và thu nhập": [7, 8, 11],
    "Giao tiếp": [9],
  },
  "zh-hsk-05": {
    "Dịch vụ": [1, 8, 10],
    "Văn hóa": [3, 12],
    "Tin tức và đánh giá": [2, 4, 5, 6],
    "Học tập và phát triển": [7, 9, 11],
  },
  "zh-hsk-06": {
    "Diễn đạt": [1, 2, 4, 10],
    "Môi trường và đổi mới": [3, 5, 7, 8],
    "Lập luận và trách nhiệm": [6, 9, 11, 12],
  },
  "zh-hsk-07": {
    "Thống kê và báo cáo": [1, 2, 5, 10],
    "Chính sách kinh tế": [3, 4, 8],
    "Vận hành và hợp tác": [6, 7, 9, 11, 12],
  },
  "zh-hsk-08": {
    "Phân tích và quyết định": [1, 2, 3, 9],
    "Xã hội và giao tiếp": [5, 7, 10, 12],
    "Nguồn lực và thay đổi": [4, 6, 8, 11],
  },
  "zh-hsk-09": {
    "Nghiên cứu và đo lường": [1, 4, 7, 10],
    "Ngôn ngữ và diễn giải": [2, 3, 6, 8, 9],
    "Xã hội và lập luận": [5, 11, 12],
  },
};

const names = new Map<string, string>();
for (const [course, groups] of Object.entries(assignments))
  for (const [title, numbers] of Object.entries(groups))
    for (const n of numbers) {
      const key = "vocab-" + course + "-" + String(n).padStart(2, "0");
      if (names.has(key)) throw Error("Thẻ được xếp vào nhiều nhóm: " + key);
      names.set(key, title);
    }

export const groupName = (id: string) => names.get(id);

export type TypingGroup = Summary & { sources?: string[] };
export function typingGroups(items: Summary[]): TypingGroup[] {
  const result = new Map<string, TypingGroup>();
  for (const item of items) {
    const cards = cardIdsOf(item);
    if (!cards.length) continue;
    if (item.packId || item.deckVersion || item.personal) {
      result.set(item.id, item);
      continue;
    }
    if (!["TOEIC", "IELTS", "HSK"].includes(item.track)) continue;
    cards.forEach((cardId, i) => {
      const title = groupName(cardId) ?? "Từ vựng khác";
      const id = ["group", item.track, item.level, title].join(":");
      let group = result.get(id);
      if (!group) {
        group = {
          id,
          title,
          level: item.level,
          track: item.track,
          number: result.size + 1,
          version: 1,
          minutes: 0,
          keyword: "",
          quiz: false,
          revision: "",
          cardId,
          cardIds: [],
          terms: [],
          sources: [],
        };
        result.set(id, group);
      }
      group.cardIds!.push(cardId);
      group.terms!.push(item.terms?.[i] ?? item.keyword);
      group.sources!.push(item.id);
    });
  }
  return [...result.values()];
}
export const sourceIds = (group: TypingGroup) => group.sources ?? [group.id];
export function groupFor(items: Summary[], source: Summary) {
  return typingGroups(items).find((group) => sourceIds(group).includes(source.id));
}
