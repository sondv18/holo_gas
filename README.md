# HOLO Gas

Phần mềm quản lý **đại lý, cửa hàng gas** (bình gas dân dụng, công nghiệp, bình mini có vỏ phải thu hồi, phụ kiện bếp gas), dùng theo một trong hai cách:

- **Cài trên một máy Windows** tại cửa hàng: không cần Internet, dữ liệu nằm trên máy của bạn.
- **Cài lên máy chủ (VPS)**: chủ, kế toán, điều phối, tài xế vào bằng trình duyệt từ bất cứ đâu, kể cả điện thoại.

Phần mềm tự do, giấy phép **GPL-3.0-or-later**, dùng miễn phí.

## Tính năng chính (bản 0.1)

- **Bình theo loại và trọng lượng**: mỗi sản phẩm bình ghi loại (dân dụng, công nghiệp, mini), khối lượng gas (12 kg, 45 kg…), nhà cung cấp mặc định, tiền cọc và giá vỏ.
- **Giao đổi bình**: khách gọi, giao bình đầy, thu vỏ rỗng về; lịch giao định kỳ cho nhà hàng, bếp ăn tập thể (chu kỳ ngày hoặc theo thứ), xác nhận rồi mới tạo đơn.
- **Kiểm tra bàn giao an toàn khi giao**: danh sách mục kiểm tra do cửa hàng tự đặt (van, dây dẫn, vị trí đặt bình, hướng dẫn khách). Xác nhận giao phải đánh dấu đủ hoặc ghi lý do bỏ qua; phiếu giao in kèm danh sách. Báo cáo các lần bỏ qua kiểm tra.
- **Vỏ bình, tiền cọc, nợ vỏ**: mỗi lần giao ghi vỏ rỗng thu, đổi bình hỏng, cọc thêm. Theo dõi vỏ khách đang giữ, đã cọc, **nợ vỏ**; trả cọc, báo mất vỏ, điều chỉnh cần quản lý duyệt. Kho vỏ: vỏ rỗng, vỏ hỏng, mua thêm vỏ, trả trạm chiết nạp, kiểm kê vỏ.
- **Bình cách ly**: bình nghi rò rỉ, móp méo, quá hạn kiểm định đưa vào khu cách ly (từ kho bình đầy, kho vỏ rỗng hoặc thu từ khách), không xuất giao; xử lý bằng trả trạm, hủy hoặc đưa về kho vỏ rỗng (cần quyền hoặc quản lý duyệt PIN).
- **Sổ bình theo số sê-ri, hạn kiểm định** (không bắt buộc): nhập vỏ vào sổ theo số sê-ri và hạn kiểm định; biết vỏ đang ở kho hay nhà khách nào; cảnh báo vỏ sắp đến hạn, quá hạn; có thể chặn giao vỏ quá hạn.
- **Tuyến, chuyến giao và đối soát tài xế**: lập chuyến cho tài xế, in phiếu chuyến; cuối chuyến đếm bình đầy mang về, vỏ rỗng, vỏ hỏng, vỏ cách ly và tiền nộp, lệch phải ghi lý do. Báo cáo đối soát theo tài xế.
- **Thu tiền tại chỗ hoặc ghi nợ tháng**: đơn giao ghi nợ khách, tiền thu khi giao trừ nợ. Nhà hàng, doanh nghiệp trả cuối tháng theo hạn thanh toán.
- **Giao thiếu, khách vắng**: xác nhận số thực giao, phần thiếu chờ lần sau hoặc hủy phần chưa giao; khách vắng thì hủy phiếu giao.
- **Quy đổi đơn vị** cho phụ kiện (cái, hộp, thùng, mét dây dẫn); giá theo từng đơn vị bán, tồn quy về đơn vị gốc.
- **Giá theo nhóm khách**: hộ gia đình/khách lẻ, nhà hàng/doanh nghiệp, đại lý; sửa giá tay cần quản lý duyệt PIN.
- **Công nợ khách theo điểm giao**: hạn mức nợ, hạn thanh toán, chặn bán khi vượt hạn mức hoặc có nợ quá hạn, thu nợ từng phần, biên bản đối chiếu công nợ.
- **Công nợ nhà cung cấp**, nhập hàng, giá vốn bình quân, kiểm kê, xuất hủy, thẻ kho. Ca làm việc, đối chiếu két (gồm cọc vỏ, tiền chuyến).
- Vai trò Chủ cửa hàng / Quản lý / Bán hàng-thu ngân / Thủ kho - điều phối / Kế toán; nhật ký ai sửa, hủy, giảm giá, duyệt.
- Báo cáo doanh thu, lãi gộp, nợ đến hạn, theo điểm giao, **theo tuyến**, **đối soát chuyến**, **đối soát tài xế**, **hao hụt vỏ và bình cách ly**, **khách nợ vỏ**, **giao bỏ qua kiểm tra an toàn**, **vỏ cần kiểm định**; xuất Excel/CSV.
- In hóa đơn 58/80 mm, phiếu giao A4 (có vỏ thu, tiền thu, danh sách kiểm tra an toàn), phiếu chuyến, báo giá, biên bản đối chiếu; sao lưu tự động, mã hóa tùy chọn.

## Cài đặt (người dùng)

Tải tại [trang Releases](https://github.com/sondv18/holo_gas/releases): `GasHoloAI-<phiên bản>-Setup.exe` (cài cho người dùng hiện tại, không cần quyền Administrator) hoặc bản `portable.zip` (giải nén và chạy `GasHoloAI.exe`). Yêu cầu Windows 10/11 64-bit có Microsoft Edge. Xem [hướng dẫn nhanh](docs/user-guide/HUONG-DAN-NHANH.txt).

## Cài lên máy chủ (VPS)

Một lệnh trên VPS Ubuntu/Debian (Docker + HTTPS tự động):

```bash
curl -fsSL https://raw.githubusercontent.com/sondv18/holo_gas/main/deploy/install.sh -o install.sh
sudo bash install.sh
```

Chi tiết: [Cài HOLO Gas lên máy chủ](docs/user-guide/cai-dat-may-chu-vps.md). Image: `ghcr.io/sondv18/holo_gas`.

## Phát triển

Mã nguồn: https://github.com/sondv18/holo_gas

Yêu cầu: Node.js ≥ 26 (dùng `node:sqlite`), pnpm 10, Windows để build launcher.

```powershell
pnpm install
TZ=UTC pnpm test     # kiểm thử (vitest): nghiệm thu khuôn gốc + quy tắc BR-01…BR-52 (tests/gas*.test.ts)
pnpm typecheck
pnpm build           # build web (Vite) + bundle server (esbuild)
pnpm package         # đóng gói release/ (launcher C#, runtime Node, portable zip, Setup.exe nếu có NSIS)
```

Chạy thử khi phát triển: `pnpm --filter @gas/server dev` (cổng 48290, dữ liệu theo `GA_DATA_DIR`) và `pnpm --filter @gas/web dev` (Vite proxy `/api`).

Cấu trúc:

| Thư mục | Nội dung |
|---|---|
| `apps/server` | Fastify + node:sqlite, nghiệp vụ trong `src/application` (nghề gas: `gas.ts`, `schedules.ts`, `trips.ts`, `shells.ts`, `cylinders.ts`), HTTP trong `src/http` |
| `apps/web` | React + Vite + Tailwind, màn bán hàng tại `src/pages/pos` |
| `packages/shared` | Tiền tệ số nguyên, VietQR, mã vạch, phân quyền, schema zod, hàm thuần lịch giao, vỏ, cách ly, kiểm tra an toàn, hạn kiểm định (`gas.ts`) |
| `launcher` | Launcher C# .NET Framework 4.8 (khay hệ thống, chạy server ẩn, mở Edge `--app`) |
| `installer` | Script NSIS |
| `docs` | Mô tả sản phẩm, đặc tả (mã BR), kế hoạch, kiến trúc, ADR, hướng dẫn |

## Giấy phép

Copyright © HOLO Gas contributors. Phát hành theo [GNU GPL v3 hoặc mới hơn](LICENSE). Phần mềm cung cấp **nguyên trạng**, không bảo hành. Các thành phần bên thứ ba giữ giấy phép riêng (xem `THIRD_PARTY_LICENSES.txt` trong bản phát hành).

## Miễn trừ trách nhiệm, điều khoản bổ sung, bảo mật

**An toàn:** HOLO Gas chỉ là công cụ ghi chép. Danh sách kiểm tra an toàn, hạn kiểm định, bình cách ly trong phần mềm **không thay cho quy định an toàn chuyên ngành** về kinh doanh khí dầu mỏ hóa lỏng, kiểm định chai chứa, phòng cháy chữa cháy; cửa hàng tự chịu trách nhiệm tuân thủ các quy định đó.

HOLO Gas được cung cấp **nguyên trạng, không có bảo hành**. Tác giả chỉ chịu trách nhiệm về bản phát hành chính thức tại kho mã này; **bản do người khác sửa đổi, đóng gói lại hoặc tải từ nguồn khác thuộc trách nhiệm của người sửa đổi, phân phối**, kể cả lỗi bảo mật do họ gây ra.

- [MIEN-TRU-TRACH-NHIEM.md](MIEN-TRU-TRACH-NHIEM.md): miễn trừ trách nhiệm (tiếng Việt, có tóm tắt tiếng Anh).
- [DIEU-KHOAN-BO-SUNG.md](DIEU-KHOAN-BO-SUNG.md): điều khoản bổ sung theo Điều 7 GPL-3 (bản sửa đổi phải ghi rõ, không dùng tên và thương hiệu HOLO, bồi hoàn).
- [SECURITY.md](SECURITY.md): cơ chế bảo mật và cách báo lỗ hổng (báo riêng, không mở issue công khai).

The additional terms under GPLv3 section 7 in `DIEU-KHOAN-BO-SUNG.md` apply to this program and all modified versions.
