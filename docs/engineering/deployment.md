# Phát hành và quay lui

> Đề xuất · Rà soát 26/12/2026 · Kế hoạch cho web, Windows, dữ liệu và quyền. Có CI, chưa có pipeline triển khai
> Căn cứ từ [setup](setup.md), [hồ sơ môi trường](https://github.com/organizelearn/learning-infrastructure/blob/main/docs/environments.md) và [test-plan](../quality/test-plan.md). Cập nhật khi đổi hosting, schema, cơ chế cập nhật hay ngưỡng phát hành.

## Chuỗi đề xuất

1. **Chuẩn bị.** Ghim commit platform, commit nội dung đã duyệt, mã migration, phiên bản client tối thiểu và cấu hình môi trường đã che. Chạy các bước local trên DB thử. Điền [mẫu biên bản phát hành](https://github.com/organizelearn/learning-infrastructure/blob/main/evaluations/release-record-template.md). Kiểm diff schema cùng SQL thủ công, biến server và quota. Không dùng db:migrate của dev cho production.
2. **CI cách ly.** Từ checkout sạch theo lockfile, xác nhận sinh Prisma client, chạy `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` và `npm run test:account`. Dùng biến môi trường thử khi build. Trên Windows, đặt `STUDY_PACKAGED` trỏ tới tệp EXE để kiểm tra cả Electron. Lưu artifact theo commit, không tải DB thật vào CI. [ci.yml](../../.github/workflows/ci.yml) làm phần web, [desktop-windows.yml](../../.github/workflows/desktop-windows.yml) đóng gói và thử bản Windows. Cả hai không dùng secret.
3. **Môi trường thử.** Thử migration tương thích ngược trên bản giả, xác minh extension, FK, index, quyền role runtime và các trường hợp từ chối. Triển khai web thử theo quy trình nhà cung cấp sau lựa chọn. Mở bằng điện thoại ngoài mạng máy dev. Thử cả PWA cũ và mới, có nháp offline.
4. **Duyệt.** Chủ kiểm [điều kiện từng mốc](../delivery/roadmap.md), đăng nhập đúng/sai chủ, bản sao đã restore, dung lượng và kế hoạch quay lui. Chặn nếu phải bật billing, chưa kiểm quyền hoặc có dữ liệu chưa đối soát.
5. **Dữ liệu và quyền.** Đề xuất áp migration đã duyệt bằng quy trình phát hành Prisma riêng với kết nối trực tiếp và role giới hạn, trước hết chỉ thêm cột/bảng/index tương thích. Áp quyền từ chối trước khi cho truy cập. Chưa có Firebase Rules. Kiểm index tìm kiếm cũ và unique thao tác mới. Dời xóa cột cũ sang lần sau khi hết cửa sổ quay lui.
6. **Web và Windows.** Phát hành cùng artifact đã thử, mặc định tắt tính năng mới, bật từng phần sau smoke test. PWA dùng bản cùng origin. Gắn version cho shell, giữ kho nháp qua update, cho hoãn tải lại khi còn việc chờ. Chưa có installer native.
7. **Sau phát hành.** Kiểm phiên, trang Hôm nay, đọc bài, số lượt cũ, hoạt động trên mobile và Windows, lỗi và tỷ lệ quota. Dùng tài khoản chủ với bài thử riêng được duyệt khi cần ghi, không tạo user thứ hai trên production. Ghi quyết định vào biên bản môi trường, chỉ cập nhật changelog theo kết quả.

## Quay lui

Nếu sai quyền thì cô lập truy cập trước. Nếu sai điểm, tăng lỗi, trùng ID hoặc không mở được nháp thì dừng ghi và đóng cờ tính năng. Ghim lại artifact và shell tương thích, buộc kiểm phiên và version khi mở. Không xóa IndexedDB để chữa lỗi. Giữ cột bổ sung, ưu tiên migration sửa tiếp. Nếu dữ liệu hỏng, phục hồi ở DB cách ly, đối chiếu delta sau snapshot trước khi chuyển. Kiểm lại TC-02, TC-03, TC-07, TC-08 và TC-12 theo mốc. [Runbook](../operations/runbook.md) hướng dẫn khi không thể quay lui ngay.
