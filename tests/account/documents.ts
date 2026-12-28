// A few original documents, shaped like the knowledge base: folders, a page that opens each, links between them.
const doc = (path: string, title: string, body: string) => ({ path, title, body: "# " + title + "\n\n" + body, category: "Thử" });
const part = (name: string) => "## " + name + "\n\n" + "Một đoạn để đọc và cuộn qua. ".repeat(60) + "\n\n";

export const documents = [
  doc("README.md", "Kho kiến thức thử", "Mở [TOEIC](english/toeic/README.md), [thư mục tiếng Trung](chinese/) hoặc [bài học](content/a.md)."),
  doc("english/README.md", "Tiếng Anh", "Xem [Ngữ pháp](reference/grammar.md#thì-hiện-tại)."),
  doc("english/reference/chart.md", "Sơ đồ minh họa", [
    "## Lưu đồ", "```mermaid", "flowchart LR", 'A[Mở bài (TOEIC)] --> B{"Đã học?"}', 'B -->|Có| C["Luyện tập"]', 'B -->|Chưa| D["Đọc tiếp"]', "```",
    "## Trình tự", "```mermaid", "sequenceDiagram", "An->>Lan: Xin chào", "Lan-->>An: Chào bạn", "```",
    "## Ví dụ lỗi", "```mermaid", "invalidDiagram", "```", "```ts", "const a = 1;", "```"
  ].join("\n")),
  doc("english/reference/grammar.md", "Ngữ pháp tiếng Anh", part("Câu đơn") + part("Thì hiện tại") + part("Câu hỏi") + part("Đảo ngữ")),
  doc("english/toeic/README.md", "Lộ trình TOEIC", "Bắt đầu từ mốc 225."),
  ...Array.from({ length: 35 }, (_, i) => doc(`english/toeic/225/topics/sample-${i + 1}.md`, `Chủ đề công sở ${i + 1}`, "Nội dung ngắn.")),
  doc("chinese/hsk/README.md", "Lộ trình HSK", "Chín cấp."),
];
