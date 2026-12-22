# 01 · Mô tả sản phẩm — HOLO Gas

## Đối tượng

Đại lý, cửa hàng gas quy mô nhỏ và vừa: bán và giao bình gas dân dụng (12 kg…), bình công nghiệp (45 kg…), bình mini, phụ kiện bếp gas (van điều áp, dây dẫn) cho hộ gia đình, nhà hàng, bếp ăn tập thể, doanh nghiệp và đại lý cấp dưới. Bán theo kiểu **giao đổi bình**: giao bình đầy, thu vỏ rỗng về; khách mới đặt cọc vỏ. Khách lẻ thường gọi khi hết gas; nhà hàng, bếp ăn nhận theo **lịch định kỳ**. Tài xế đi giao theo **tuyến**, kiểm tra an toàn khi lắp bình, thu vỏ và tiền tại chỗ hoặc ghi nợ trả cuối tháng.

## Vấn đề cần giải quyết

| Vấn đề thực tế | Cách HOLO Gas xử lý |
|---|---|
| Nhiều loại bình, nhiều cỡ, nhầm giá cọc | Sản phẩm bình ghi loại (dân dụng, công nghiệp, mini), khối lượng gas, nhà cung cấp mặc định, tiền cọc và giá vỏ |
| Vỏ thất lạc, không biết khách nào đang giữ bao nhiêu vỏ | Sổ vỏ theo từng khách và loại bình: giao bình đầy, thu vỏ rỗng, đổi bình hỏng, cọc, trả cọc, mất vỏ; khách nợ vỏ = giữ nhiều hơn số đã cọc |
| Giao bình không kiểm tra van, dây, nơi đặt bình; có sự cố không có ghi nhận | Danh sách kiểm tra bàn giao an toàn do cửa hàng đặt; xác nhận giao phải đánh dấu đủ hoặc ghi lý do bỏ qua; in kèm phiếu giao; báo cáo các lần bỏ qua |
| Bình nghi rò rỉ, móp méo, quá hạn kiểm định lẫn vào kho, bị giao lại cho khách | Khu bình cách ly riêng, không xuất giao; thu từ khách hoặc tách từ kho; xử lý bằng trả trạm, hủy, hoặc đưa về kho vỏ rỗng khi có quyền hoặc quản lý duyệt |
| Không biết vỏ nào sắp hết hạn kiểm định, vỏ quá hạn còn ở nhà khách | Sổ bình theo số sê-ri (không bắt buộc): hạn kiểm định, vỏ ở kho hay nhà khách nào; cảnh báo sắp đến hạn, quá hạn; có thể chặn giao vỏ quá hạn |
| Xe về, tiền và vỏ không khớp, khó biết tài xế nào hay lệch | Đối soát cuối chuyến: bình đầy, vỏ rỗng, vỏ hỏng, vỏ cách ly, tiền nộp; lệch phải ghi lý do. Báo cáo đối soát theo tài xế |
| Nhà hàng trả tiền cuối tháng, bán chịu quá tay | Đơn ghi công nợ, hạn thanh toán, nợ quá hạn, hạn mức nợ, đối chiếu công nợ in cho khách |
| Nhà hàng, bếp ăn giao định kỳ, quên giao | Lịch giao theo chu kỳ ngày hoặc theo thứ; mỗi ngày xem danh sách đến hạn, xác nhận rồi mới tạo đơn |

## Phạm vi bản 0.1

- Sản phẩm bình theo loại, khối lượng gas, nhà cung cấp; phụ kiện có quy đổi đơn vị.
- Giao đổi bình: phiếu giao thu vỏ rỗng, vỏ cách ly, đổi bình hỏng, cọc thêm, thu tiền tại chỗ; giao thiếu, khách vắng.
- Kiểm tra bàn giao an toàn khi giao (bật/tắt, sửa danh sách mục trong Cài đặt).
- Vỏ bình: cọc, trả cọc, nợ vỏ, mất vỏ, điều chỉnh có duyệt; kho vỏ rỗng, vỏ hỏng, bình cách ly; mua vỏ, trả trạm, hủy, kiểm kê vỏ.
- Sổ bình theo số sê-ri và hạn kiểm định (tùy chọn); chặn giao vỏ quá hạn (bật/tắt).
- Tuyến, lịch giao định kỳ, chuyến giao, đối soát cuối chuyến, đối soát theo tài xế.
- Giá theo nhóm khách (hộ gia đình, nhà hàng/doanh nghiệp, đại lý); công nợ khách, công nợ nhà cung cấp; nhập hàng, kho, ca làm việc.
- Báo cáo doanh thu, nợ đến hạn, tuyến, đối soát chuyến, đối soát tài xế, hao hụt vỏ và cách ly, khách nợ vỏ, giao bỏ qua kiểm tra an toàn, vỏ cần kiểm định; xuất Excel.
- Vai trò: Chủ cửa hàng, Quản lý, Bán hàng/thu ngân, Thủ kho - điều phối, Kế toán.

## Ngoài phạm vi 0.1

Ứng dụng riêng cho tài xế (hiện dùng trình duyệt điện thoại ở chế độ máy chủ), chụp ảnh, chữ ký khách khi bàn giao, quét mã QR trên vỏ, cân bình kiểm tra khối lượng, định vị xe, tối ưu lộ trình, nhắn tin nhắc khách, nhiều kho/chi nhánh, hóa đơn điện tử (xem ADR 0005), kết nối hệ thống của trạm chiết nạp hay hãng gas.

Phần mềm chỉ ghi nhận; không thay cho quy định an toàn chuyên ngành (xem `MIEN-TRU-TRACH-NHIEM.md` mục 6).
