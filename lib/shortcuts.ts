// One list for the window that opens with ? and for the guide, so the two never disagree.
export type Shortcuts = { title: string; keys: [keys: string[], what: string][] }[];
export const shortcuts: Shortcuts = [
  {
    title: "Trong phần học",
    keys: [
      [["Ctrl", "K"], "Tìm nhanh bài, từ, ghi chú và màn hình"],
      [["?"], "Mở bảng phím tắt này"],
      [["Esc"], "Đóng cửa sổ hoặc bảng đang mở"],
    ],
  },
  {
    title: "Khi ôn thẻ",
    keys: [
      [["Enter"], "Lật thẻ"],
      [["1"], "Chấm Quên"],
      [["2"], "Chấm Nhớ"],
    ],
  },
  {
    title: "Khi luyện gõ",
    keys: [
      [["Enter"], "Nộp từ vừa gõ"],
      [["Ctrl", "Space"], "Nghe phát âm, với từ tiếng Anh"],
      [["Esc"], "Tạm dừng phiên"],
    ],
  },
  {
    title: "Ứng dụng Windows",
    keys: [
      [["Ctrl", "1"], "Học tập"],
      [["Ctrl", "2"], "Kho tài liệu máy"],
      [["Ctrl", "3"], "Tiện ích & Tra nhanh"],
      [["Ctrl", "B"], "Ẩn hoặc hiện thanh bên của Kho tài liệu máy"],
      [["Alt", "←"], "Quay lại tài liệu vừa đọc"],
    ],
  },
  {
    title: "Thư viện",
    keys: [[["Ctrl", "D"], "Nhân đôi ô đang chọn trong Canvas"]],
  },
];
