# 03 · Kế hoạch xây dựng — HOLO Gas

Nguyên tắc:
- **Dựng từ khuôn `holo_water` 0.1.0** (trước đó là HOLO Building): giữ đăng nhập, phân quyền, ca, kho, in ấn, sao lưu, i18n, giao diện, hướng dẫn, launcher Windows, bộ cài, Docker, CI, quy đổi đơn vị, giá nhóm khách, giao hàng, công nợ theo điểm giao, công nợ nhà cung cấp. Giữ tuyến, lịch giao định kỳ, chuyến giao, vỏ bình và tiền cọc của khuôn; bổ sung loại bình, kiểm tra bàn giao an toàn, bình cách ly, sổ bình theo số sê-ri và hạn kiểm định, đối soát theo tài xế.
- **Mỗi giai đoạn kết thúc bằng một bản dùng được.** Quy tắc theo mã trong `02-dac-ta.md`, test đặt tên theo mã.
- Giấy phép & miễn trừ bắt buộc: `MIEN-TRU-TRACH-NHIEM.md`, `DIEU-KHOAN-BO-SUNG.md`, `SECURITY.md`, ô đồng ý ở Thiết lập lần đầu.
- Hàm thuần ngành để ở `packages/shared/src/gas.ts` và `money.ts`. Phần mềm chỉ ghi nhận, không thay cho quy định an toàn chuyên ngành.

## Tên

| | Giá trị |
|---|---|
| Tên hiển thị | HOLO Gas |
| Tên kỹ thuật (exe, thư mục dữ liệu, registry, mutex) | `GasHoloAI` |
| Repo | GitHub `sondv18/holo_gas` (thư mục máy `D:/ai_code/holo_gas`) |
| Thư mục dữ liệu Windows | `%LOCALAPPDATA%\GasHoloAI\data` |
| Tiền tố biến môi trường | `GA_` (`GA_DATA_DIR`, `GA_WEB_DIR`, `GA_PORT`, `GA_MODE`…) |
| Khóa localStorage | `ga.` |
| Cookie phiên | `gasid` |
| Gói | `@gas/shared`, `@gas/web`, `@gas/server` |
| Cổng mặc định | 48290 |
| Ảnh Docker | `ghcr.io/sondv18/holo_gas` |

> Đã phát hành thì **không đổi tên kỹ thuật**.

## Giai đoạn 0 — Dựng khung ✔

- Sao chép khuôn, đổi tên theo bảng; icon bình gas có ngọn lửa; màu chủ đạo cam.
- Đơn vị mẫu ngành (Bình, Cái, Bộ, Hộp, Thùng, Mét, Kg), nhóm khách Hộ gia đình / Nhà hàng, doanh nghiệp / Đại lý, dữ liệu mẫu gas (tên giả, không thương hiệu thật).
- Quét chữ ngành khác còn sót (`tests/industry-words.test.ts`).

**Xong khi:** typecheck, lint, test, build qua; đăng nhập được.

## Giai đoạn 1 — Lõi ngành → bản 0.1 ✔

| STT | Hạng mục | Mã |
|---|---|---|
| 1 | Quy đổi đơn vị, giá theo nhóm khách | BR-01…BR-04 |
| 2 | Giao hàng, trả hàng, công nợ, nhà cung cấp, ca (kế thừa khuôn) | BR-05…BR-22 |
| 3 | Xóa sản phẩm, chống gửi trùng, nhật ký, báo cáo | BR-23…BR-25, BR-28 |
| 4 | Thu tiền tại chỗ, giao thiếu, khách vắng | BR-26, BR-27 |
| 5 | Tuyến, điểm giao theo tuyến | BR-29 |
| 6 | Lịch giao định kỳ, tạo đơn có xác nhận, nghỉ lịch, bỏ qua | BR-30…BR-33 |
| 7 | Vỏ bình, cọc, trả cọc, đổi bình hỏng, mất vỏ, kho vỏ | BR-34…BR-40, BR-46 |
| 8 | Chuyến giao, đối soát cuối chuyến | BR-41…BR-45 |
| 9 | Báo cáo theo tuyến, đối soát chuyến, hao hụt vỏ, khách nợ vỏ; Tổng quan | BR-28 |
| 10 | Loại bình, khối lượng gas, nhà cung cấp mặc định | BR-47 |
| 11 | Kiểm tra bàn giao an toàn khi giao, in kèm phiếu giao | BR-48 |
| 12 | Bình cách ly: thu từ khách, tách từ kho, giải phóng có duyệt | BR-49 |
| 13 | Sổ bình theo số sê-ri, hạn kiểm định, chặn giao vỏ quá hạn | BR-50 |
| 14 | Đối soát theo tài xế; báo cáo an toàn, kiểm định; Tổng quan | BR-51, BR-52 |

**Xong khi:** test BR qua với `TZ=UTC`, kiểm trên trình duyệt cổng 48290 với dữ liệu mẫu (sáng/tối, tiếng Anh).

## Giai đoạn 2 — Mở rộng (sau 0.1)

- Màn riêng cho tài xế trên điện thoại: danh sách điểm giao của chuyến, xác nhận nhanh, đánh dấu kiểm tra an toàn từng điểm.
- Chụp ảnh nơi đặt bình, chữ ký khách khi bàn giao; quét mã QR/mã vạch trên vỏ thay gõ số sê-ri.
- Cân bình khi nhập từ trạm (kiểm tra khối lượng gas thiếu), theo dõi hao hụt theo trạm chiết nạp.
- Nhắc khách khi đến lịch hoặc theo lượng dùng ước tính; nhắc kiểm tra định kỳ đường ống, van cho nhà hàng.
- Nhiều kho, chi nhánh; giá riêng theo hợp đồng nhà hàng, bếp ăn.
