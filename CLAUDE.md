# HOLO Gas — ghi chú cho AI/agent

Phần mềm quản lý đại lý gas (bình gas có vỏ, giao đổi bình, cọc vỏ, bình cách ly, hạn kiểm định, kiểm tra an toàn khi giao, đối soát tài xế), dựng từ khuôn `holo_water` (giao định kỳ, chuyến giao, sổ vỏ).

- Monorepo pnpm: `apps/server` (Fastify + node:sqlite), `apps/web` (React/Vite/Tailwind 4), `packages/shared`, `launcher` (C# 5, .NET 4.8, build bằng `launcher/build.ps1`), `installer` (NSIS).
- Tên kỹ thuật: `GasHoloAI`, biến môi trường `GA_`, cổng 48290, gói `@gas/...`, localStorage `ga.`, cookie phiên `gasid`, CSDL `gas.db`, sao lưu `.gabak`.
- Node portable ở `.tools/node` (gitignore): trong bash `export PATH="$PWD/.tools/node:$PATH"`.
- Lệnh: `TZ=UTC pnpm test` (test không được phụ thuộc múi giờ máy), `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm package`.
- Tài liệu: `docs/01-mo-ta-san-pham.md`, `docs/02-dac-ta.md` (quy tắc mã BR-xx), `docs/03-ke-hoach.md`, `docs/architecture.md`, `docs/adr/`. Test theo mã BR ở `tests/gas.test.ts` (khuôn giao hàng, công nợ) `tests/gas-route.test.ts` (tuyến, lịch, chuyến, vỏ) và `tests/gas-safety.test.ts` (BR-47…BR-52: loại bình, kiểm tra an toàn, cách ly, sổ bình, kiểm định, đối soát tài xế).
- Nghiệp vụ nghề gas: `apps/server/src/application/schedules.ts` (lịch giao định kỳ), `trips.ts` (chuyến giao, đối soát), `shells.ts` (sổ vỏ, cọc, cách ly), `cylinders.ts` (sổ bình theo số sê-ri, hạn kiểm định), `gas.ts` (tuyến, điểm giao, phiếu giao, trả hàng, báo cáo). Hàm thuần dùng chung ở `packages/shared/src/gas.ts`.
- Sổ vỏ: một bảng `shell_movements` ghi chênh lệch (`held_delta` vỏ khách giữ, `deposit_qty_delta`/`deposit_minor_delta` cọc, `empty_delta`/`broken_delta`/`quarantine_delta` kho vỏ); số dư = SUM. Sổ bình theo số sê-ri (`cylinders`, `cylinder_events`) là sổ phụ, không thay số đếm của sổ vỏ. Bình đầy là tồn kho thường (`postMovement`).
- Ngày nghiệp vụ dạng `YYYY-MM-DD`, tính bằng `dateToDays` (UTC) nên không phụ thuộc múi giờ; giờ lưu ms UTC, hiển thị theo giờ máy.
- Bất biến: tiền = số nguyên đồng; số lượng = milli; hệ số quy đổi = `factor_milli`; tồn chỉ đổi qua `postMovement`; ghi trong `tx()` + audit; migration chỉ thêm mới; API lỗi dạng `{code,message,details}` (lỗi nhập liệu 422); 428 APPROVAL_REQUIRED ⇒ client hỏi PIN rồi gửi lại với `X-Approval-Token`; thao tác tiền dùng `Idempotency-Key`.
- Mỗi câu `t('...')` mới phải có bản tiếng Anh trong `packages/shared/src/i18n/en/*.ts` (phần riêng ngành ở `en/gas.ts`); `tests/i18n-coverage.test.ts` kiểm tra. Tour hướng dẫn dịch ở `apps/web/src/onboarding/i18n.en.ts`.
- `tests/industry-words.test.ts` chặn chữ ngành khác còn sót (khi làm app mới từ khuôn này, sửa danh sách từ cấm cho đúng ngành).
- Không đưa dữ liệu khách/thật vào test; dữ liệu thử ở `.devdata/` (gitignore). Dữ liệu mẫu đánh dấu **(mẫu)**.
- Giữ `MIEN-TRU-TRACH-NHIEM.md`, `DIEU-KHOAN-BO-SUNG.md`, `SECURITY.md` và ô đồng ý ở Thiết lập lần đầu.
- An toàn: phần mềm chỉ ghi nhận; mọi chữ về kiểm tra an toàn, kiểm định phải giữ ý không thay cho quy định an toàn chuyên ngành (xem `MIEN-TRU-TRACH-NHIEM.md` mục 6).
