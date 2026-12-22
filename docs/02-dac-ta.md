# 02 · Đặc tả — HOLO Gas

Quy tắc nghiệp vụ đánh mã **BR-xx**; test đặt tên theo mã trong `tests/gas.test.ts` (BR-01…BR-22: giao hàng, công nợ), `tests/gas-route.test.ts` (BR-26, BR-29…BR-46: tuyến, lịch, chuyến, vỏ) và `tests/gas-safety.test.ts` (BR-47…BR-52: loại bình, kiểm tra an toàn, cách ly, sổ bình, kiểm định, đối soát tài xế). Quy tắc chung kế thừa từ khuôn (tiền số nguyên đồng, thời gian ms UTC, tồn chỉ đổi qua `postMovement`, audit, chống gửi trùng) vẫn áp dụng; test nghiệm thu khuôn ở `tests/acceptance.test.ts`.

## 1. Đơn vị và giá

- **BR-01 Quy đổi đơn vị.** Mỗi sản phẩm có một đơn vị gốc (hệ số 1). Đơn vị khác có hệ số `factor_milli` quy về đơn vị gốc; có thể khai theo đơn vị cha (Hộp = 4 Lon, Thùng = 24 Lon). Số lượng quy về gốc làm tròn half-up đến 0,001. Tồn, giá vốn, thẻ kho luôn theo đơn vị gốc.
- **BR-02 Giá theo đơn vị bán.** Giá khai riêng cho từng đơn vị (không suy từ hệ số). Không sửa hệ số của đơn vị đã có giao dịch; muốn đổi phải tạo đơn vị mới.
- **BR-03 Giá theo nhóm khách.** Nhóm khách có mức giá `retail` (hộ gia đình/khách lẻ), `business` (nhà hàng/doanh nghiệp), `dealer` (đại lý). Đơn vị thiếu giá riêng thì dùng giá lẻ. Đổi khách trên đơn tạm thì tính lại giá các dòng chưa sửa tay.
- **BR-04 Sửa giá tay, giảm giá** vượt hạn mức vai trò cần quản lý duyệt PIN, lưu người duyệt và lý do.

## 2. Giao hàng

- **BR-05 Đơn giao hàng** bắt buộc có khách và địa chỉ (nhập tay hoặc lấy từ điểm giao). Lúc bán **không trừ tồn**; phần chưa giao được giữ. Không bán vượt tồn khả dụng = tồn thực − giữ.
- **BR-06 Trừ tồn khi xác nhận giao**, theo số lượng thực giao, ghi giá vốn tại thời điểm giao.
- **BR-07 Giao nhiều lần.** Một đơn có nhiều phiếu giao; tổng đã lên phiếu không vượt phần còn lại. Trạng thái đơn: chờ giao → giao một phần → đã giao đủ.
- **BR-08 Xác nhận phiếu giao** ghi người nhận, số thực giao từng dòng (được ít hơn kế hoạch, phần thiếu quay lại chờ giao), ký nhận. Phiếu đã xác nhận không sửa; gửi lại do mất mạng trả kết quả cũ. Phiếu chưa giao hủy được kèm lý do (khách vắng).
- **BR-09 Phí giao.** Theo km, theo chuyến, hoặc miễn phí; cộng phí bốc xếp, ghi vào công nợ khách khi xác nhận. Chi phí giao chỉ dùng tính lãi giao hàng = phí vận chuyển + bốc xếp − chi phí.

## 3. Trả hàng, hủy

- **BR-10 Trả hàng.** Không trả vượt số đã giao trừ phần đã trả. Hàng trả cộng lại tồn. Tiền trừ công nợ hoặc hoàn tiền. Cần quyền `returns.create` hoặc quản lý duyệt.
- **BR-11 Hủy phần chưa giao.** Chỉ với đơn giao hàng, không vượt phần chưa giao và chưa lên phiếu, không đụng tồn.
- **BR-20 Không hủy cả đơn** đã có phiếu giao được xác nhận hoặc đã có phiếu trả.

## 4. Công nợ khách

- **BR-12 Công nợ theo điểm giao.** Mỗi bút toán công nợ có thể gắn điểm giao. Điểm giao thuộc một khách; đơn chỉ gắn điểm giao đang giao của chính khách đó. Điểm giao đã có công nợ hoặc lịch giao không đổi sang khách khác.
- **BR-13 Hạn mức nợ.** Bán ghi nợ làm dư nợ vượt hạn mức bị chặn, cần quyền `debt.override_limit` hoặc quản lý duyệt PIN.
- **BR-14 Nợ quá hạn chặn bán.** Khi bật cài đặt (mặc định bật), khách có nợ quá hạn thì bán ghi nợ thêm cần quản lý duyệt.
- **BR-15 Hạn thanh toán.** Mỗi khoản tăng nợ có `due_at` = thời điểm phát sinh + số ngày hạn của khách. Khoản giảm phân bổ FIFO vào khoản tăng cũ nhất.
- **BR-16 Thu nợ từng phần**, có thể chỉ định điểm giao, chống gửi trùng bằng `Idempotency-Key`, in phiếu thu.
- **BR-17 Đối chiếu công nợ** theo kỳ: nợ đầu kỳ + phát sinh tăng − phát sinh giảm = nợ cuối kỳ; in biên bản có chỗ ký hai bên.

## 5. Nhà cung cấp, ca, kiểm soát

- **BR-18 Công nợ nhà cung cấp.** Xác nhận phiếu nhập có nhà cung cấp ghi tăng nợ phải trả; trả tiền từng phần không vượt số đang nợ.
- **BR-19 Đối soát ca.** Tiền mặt dự kiến = đầu ca + bán tiền mặt + thu nợ tiền mặt (gồm tiền thu tại chỗ) − hoàn hủy đơn − hoàn trả hàng − trả nhà cung cấp + cọc vỏ thu − cọc vỏ trả (tiền mặt) + lệch tiền chuyến giao.
- **BR-21 Kiểm kê.** Phiếu kiểm kê nháp sửa được số đếm; đã chốt thì không.
- **BR-22 Phân quyền.** Thủ kho - điều phối: nhập kho, kiểm kê, tuyến, xe, lập chuyến, xác nhận giao, vỏ bình; không bán, không đối soát tiền chuyến, không xem báo cáo. Thu ngân: bán, thu nợ, lịch giao, chuyến, đối soát chuyến, vỏ bình. Kế toán: công nợ, thu nợ, báo cáo, đối soát chuyến; không bán, không nhập kho.
- **BR-23 Xóa sản phẩm** chỉ khi chưa có giao dịch (đơn bán, phiếu kho, sổ vỏ, sổ bình theo số sê-ri, chuyến, lịch giao); còn lại đề nghị Ngừng bán.
- **BR-24 Chống gửi trùng.** Thanh toán, thu nợ, cọc/trả cọc/mất vỏ dùng `Idempotency-Key`; tạo đơn theo lịch dùng khóa (điểm giao, ngày); đối soát chuyến đã xong thì gửi lại trả kết quả cũ.
- **BR-25 Nhật ký và chứng từ liên kết.** Sửa, hủy, giảm giá, duyệt, nghỉ lịch, bỏ qua lịch, điều chỉnh vỏ, đối soát đều ghi audit (ai, lúc nào, lý do). Giao dịch đã chốt không sửa; điều chỉnh bằng chứng từ mới (trả hàng, hủy phần chưa giao, điều chỉnh vỏ, kiểm kê vỏ).
- **BR-28 Báo cáo** doanh thu, nợ đến hạn, điểm giao, tuyến, đối soát chuyến, hao hụt vỏ, khách nợ vỏ; xuất Excel (thêm báo cáo riêng ngành gas ở BR-51, BR-52).

## 6. Thu tiền tại chỗ, giao thiếu

- **BR-26 Thu tiền tại chỗ.** Đơn giao gas ghi nợ toàn bộ khi tạo; khi xác nhận giao có thể thu tiền mặt hoặc chuyển khoản, không vượt nợ hiện tại của khách. Phiếu không thuộc chuyến: phiếu thu ghi ngay vào ca đang mở. Phiếu trong chuyến: tài xế giữ tiền, phiếu thu ghi khi đối soát chuyến.
- **BR-27 Giao thiếu, khách vắng.** Giao thiếu ghi số thực giao, phần còn lại chờ lần sau hoặc hủy phần chưa giao (BR-11); khách vắng thì hủy phiếu giao kèm lý do.

## 7. Tuyến, lịch giao định kỳ

- **BR-29 Tuyến.** Tên tuyến không trùng; tuyến có tài xế, xe mặc định. Điểm giao gắn một tuyến và thứ tự trên tuyến; lọc điểm giao, lịch, đơn chờ giao theo tuyến.
- **BR-30 Quy tắc lịch.** Lịch thuộc một điểm giao, một đơn vị bán và số lượng mỗi lần. Kiểu `interval`: đến hạn vào ngày bắt đầu + k × chu kỳ ngày. Kiểu `weekly`: đến hạn vào các thứ đã chọn (từ ngày bắt đầu). Không đến hạn trước ngày bắt đầu, sau ngày kết thúc hoặc khi lịch ngừng. Ngày tính theo số ngày UTC của chuỗi `YYYY-MM-DD`, không phụ thuộc múi giờ máy.
- **BR-31 Tạo đơn theo lịch có xác nhận.** Danh sách đến hạn hiện tạm tính, cảnh báo vượt hạn mức, nợ quá hạn, lý do không tạo được (khách ngừng, điểm giao đóng, sản phẩm ngừng bán). Người dùng chọn rồi xác nhận; các lịch cùng điểm giao gộp một đơn giao hàng ghi nợ. Lỗi của một điểm (vượt hạn mức chưa được duyệt…) không chặn điểm khác, được báo kèm lý do.
- **BR-32 Nghỉ lịch, bỏ qua.** Khách nghỉ lịch từ ngày đến ngày (hoặc chưa hẹn), có lý do; ngày trong khoảng nghỉ không đến hạn. Bỏ qua một lần ghi lý do.
- **BR-33 Một lần mỗi ngày.** Mỗi lịch chỉ có một kết quả mỗi ngày (đã tạo đơn hoặc đã bỏ qua); bấm lại không tạo trùng.

## 8. Vỏ bình

- **BR-34 Bình có vỏ.** Sản phẩm đánh dấu có vỏ, khai tiền cọc mỗi vỏ và giá vỏ (bồi thường khi mất). Giao bình có vỏ phải là số bình nguyên và đơn có khách. Đã có sổ vỏ thì không bỏ cờ có vỏ.
- **BR-35 Vỏ khách giữ.** Giao bình đầy tăng số vỏ khách giữ; thu vỏ rỗng giảm. Không thu quá số khách giữ sau khi giao. Phiếu không thuộc chuyến: vỏ rỗng vào kho ngay; phiếu trong chuyến: vào kho khi đối soát theo số đếm.
- **BR-36 Nợ vỏ = giữ − đã cọc** (không âm). Số vỏ đã cọc không vượt số vỏ khách giữ.
- **BR-37 Đổi bình hỏng.** Khách trả bình hỏng, nhận bình đầy mới không tính tiền: số vỏ khách giữ không đổi, vỏ hỏng vào kho, tồn bình đầy giảm.
- **BR-38 Cọc vỏ.** Thu cọc khi giao hoặc tại quầy, không vượt số vỏ đang nợ; tiền mặt/chuyển khoản, cần ca đang mở (trừ khi trong chuyến). Tiền cọc không phải doanh thu.
- **BR-39 Trả cọc.** Khách trả vỏ đã cọc: trả lại tiền theo giá cọc bình quân khách đã đặt (trả hết vỏ cọc thì trả hết tiền cọc), bằng tiền mặt/chuyển khoản từ ca hoặc trừ vào công nợ; vỏ nhập kho vỏ rỗng.
- **BR-40 Mất vỏ, điều chỉnh.** Khách mất vỏ (chỉ phần còn nợ): tính giá vỏ vào công nợ. Điều chỉnh số vỏ khách giữ cần quyền `shells.adjust` hoặc quản lý duyệt PIN, kèm lý do; không làm số vỏ giữ thấp hơn số đã cọc.
- **BR-46 Kho vỏ.** Mua vỏ mới, trả vỏ nhà cung cấp (không vượt tồn vỏ), hủy vỏ hỏng, kiểm kê vỏ (cần quyền điều chỉnh kho hoặc duyệt, có lý do). Vỏ rỗng/hỏng không âm.

## 9. Chuyến giao, đối soát

- **BR-41 Chuyến giao.** Một tài xế, có thể theo tuyến và xe. Gắn đơn chờ giao: dùng lại phiếu giao chờ chưa thuộc chuyến, phần còn lại lập phiếu giao mới. Một đơn không nằm ở hai chuyến đang chạy. Số bình đầy xuất lên xe mặc định theo đơn, sửa được khi chuyến đang chạy. Hủy chuyến chỉ khi chưa có phiếu đã giao.
- **BR-42 Đối soát** chỉ khi không còn phiếu giao chờ xác nhận, cần ca đang mở và số đếm cho mọi loại hàng trên chuyến.
- **BR-43 Lệch phải có lý do.** Bình đầy mang về dự kiến = xuất − đã giao (gồm bình đổi hỏng). Lệch bình đầy, vỏ rỗng, vỏ hỏng, vỏ cách ly hoặc tiền (tiền phải nộp = tiền mặt thu tại chỗ + cọc tiền mặt) đều cần ghi lý do.
- **BR-44 Bình đầy.** Mang về nhiều hơn dự kiến bị chặn (kiểm tra lại số thực giao); thiếu thì trừ tồn (thất thoát) kèm lý do.
- **BR-45 Ghi sổ khi đối soát.** Vỏ rỗng, vỏ hỏng, vỏ cách ly vào kho theo số đếm; tiền thu tại chỗ thành phiếu thu nợ vào ca đang mở; cọc tiền mặt gắn ca; lệch tiền tính vào tiền mặt dự kiến của ca. Đối soát lần hai trả kết quả cũ.

## 10. Ngành gas: loại bình, an toàn, cách ly, kiểm định, đối soát tài xế

- **BR-47 Loại bình, khối lượng gas.** Sản phẩm ghi loại bình (`household` dân dụng, `industrial` công nghiệp, `mini`, `other`), khối lượng gas tịnh (gam, hiển thị kg) và nhà cung cấp mặc định (phải tồn tại). Danh sách sản phẩm hiện loại, khối lượng, nhà cung cấp. Sản phẩm đã có vỏ trong sổ bình theo số sê-ri không xóa được.
- **BR-48 Kiểm tra bàn giao an toàn.** Cửa hàng đặt danh sách mục kiểm tra (1–12 mục) trong Cài đặt và bật/tắt bắt buộc. Khi bắt buộc và phiếu có giao bình đầy, xác nhận giao phải đánh dấu đủ mọi mục (`passed`) hoặc ghi lý do bỏ qua (`skipped`, lưu các mục chưa kiểm tra); thiếu cả hai bị chặn (422). Phiếu lưu bản chụp danh sách mục tại lúc giao (`safety_json`) để sửa danh sách sau không làm đổi phiếu cũ. Phiếu giao in danh sách (ô trống khi chưa giao, kết quả khi đã giao) và câu lưu ý phần mềm chỉ ghi nhận.
- **BR-49 Bình cách ly.** Kho có ngăn cách ly riêng (`quarantine_delta`), không xuất giao. Vào cách ly: thu từ khách trên phiếu giao (giảm vỏ khách giữ; trong chuyến thì vào kho khi đối soát theo số đếm), tách từ kho bình đầy (trừ tồn bình đầy) hoặc từ kho vỏ rỗng; phải ghi lý do. Ra cách ly: trả nhà cung cấp/trạm, hủy (vỏ hỏng) hoặc về kho vỏ rỗng; không vượt số đang cách ly, phải ghi lý do; về kho vỏ rỗng cần quyền `quarantine.release` hoặc quản lý duyệt PIN. Báo cáo hao hụt vỏ có số đưa vào cách ly, trả trạm, lệch cách ly của chuyến.
- **BR-50 Sổ bình theo số sê-ri, hạn kiểm định.** Không bắt buộc. Nhập vỏ vào sổ theo loại bình, danh sách số sê-ri (chuẩn hóa chữ hoa, bỏ trùng; trùng trong danh sách là lỗi, trùng sổ là 409; tối đa 500 mỗi lần) và hạn kiểm định (ms UTC, nhập theo ngày giờ máy). Trạng thái: ở kho, ở nhà khách, cách ly, đã loại. Hạn: quá hạn khi hạn ≤ hiện tại; sắp đến hạn khi còn ≤ số ngày cảnh báo (Cài đặt, mặc định 30). Ghi số sê-ri trên phiếu giao: vỏ giao đi phải ở kho, không vượt số bình giao theo loại, vỏ quá hạn bị chặn khi bật chặn (409); vỏ thu về phải đang ở nhà khách, về kho hoặc cách ly. Gia hạn kiểm định phải là ngày trong tương lai; cách ly, loại bỏ cần lý do và không làm khi vỏ đang ở nhà khách; giải phóng cách ly cần quyền như BR-49. Mọi thay đổi ghi lịch sử vỏ.
- **BR-51 Đối soát theo tài xế.** Báo cáo theo kỳ, mỗi tài xế: số chuyến, đã đối soát, đang chạy, số phiếu giao, số phiếu bỏ qua kiểm tra an toàn, bình xuất, bình giao, lệch bình đầy, vỏ mang về, lệch vỏ, tiền phải nộp, đã nộp, lệch tiền; xuất Excel.
- **BR-52 Báo cáo an toàn, kiểm định; tổng quan.** Báo cáo phiếu giao bỏ qua kiểm tra an toàn (lý do, mục chưa kiểm tra) và báo cáo vỏ quá hạn, sắp đến hạn kiểm định (vị trí, khách đang giữ). Tổng quan hiện số bình cách ly, vỏ quá hạn kiểm định, vỏ sắp đến hạn, phiếu bỏ qua kiểm tra 7 ngày gần nhất.

## 11. Chứng từ

| Tiền tố | Chứng từ |
|---|---|
| `BH` | Đơn bán (gồm đơn theo lịch) |
| `PG` | Phiếu giao |
| `CG` | Chuyến giao |
| `TH` | Trả hàng |
| `HG` | Hủy phần chưa giao |
| `TN` | Thu nợ khách (gồm thu tại chỗ) |
| `TNCC` | Trả nhà cung cấp |
| `CV` / `TC` / `BV` / `DCV` | Cọc vỏ / trả cọc / mất vỏ / điều chỉnh vỏ khách |
| `NV` / `TV` / `HV` / `KV` | Nhập vỏ / trả vỏ nhà cung cấp / hủy vỏ / kiểm kê vỏ |
| `CL` / `GCL` | Đưa bình vào cách ly / giải phóng bình cách ly |
| `DG`, `LG`, `T` | Mã điểm giao, lịch giao, tuyến |
