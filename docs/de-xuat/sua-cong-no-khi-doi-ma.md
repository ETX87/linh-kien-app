# Sửa lỗi: đổi mã linh kiện nhưng công nợ vẫn theo mã cũ

App Đặt linh kiện · 28/12/2026 · sửa lỗi, chủ hệ thống cho làm luôn · **đã làm v1.649**

## Hiện trạng (số thật, chỉ đọc, chiều 28/12/2026)

- Đổi mã bằng "✎ Sửa" (`PATCH /don-hang/:id`) hoặc Kho đổi linh kiện tương đương (`applyThieuLkLog`) không tính lại `so_tien_cong_no`.
- Từ 01/12, Kế toán đổi mã 10 đơn công nợ: 5 đơn lệch, tổng 148.100đ. Từ trước tới nay: "✎ Sửa" 64 / 85 đơn, Kho đổi tương đương 26 / 26 đơn (so với giá công nợ hiện nay).
- Công nợ KTV hiện tại vẫn đúng: lần nạp tồn kho MISA 08:54 28/12 sau mọi đơn lệch. Lỗi chỉ gây sai từ lúc đổi mã đến lần nạp kế tiếp.

## Cách sửa (chủ hệ thống chốt 28/12/2026)

1. "✎ Sửa": đổi mã, số lượng hoặc loại đề xuất thì công nợ = giá công nợ của mã mới × số lượng. Đơn 0 đồng vẫn 0đ; đơn mua hàng và TRỪ CÔNG NỢ không đổi cách tính.
2. Kho đổi linh kiện tương đương: tính lại giống vậy.
3. Dùng chung một công thức với nút "Đổi mã LK" (`lib/doiMaDonDoiTra.ts`). Nhật ký đơn ghi "Công nợ cũ → mới".
4. **Vượt trần công nợ sau khi đổi: cảnh báo, vẫn cho lưu.** Nguyên văn: "Cảnh báo, vẫn cho lưu. … hiện cảnh báo vượt trần, đơn vẫn ở phiếu".
   - Trước khi lưu, form hiện: trần, công nợ sau khi đổi, số vượt; người sửa bấm "Vẫn lưu".
   - Đơn giữ nguyên trạng thái và phiếu, không chuyển Giám sát duyệt. Nhật ký ghi số vượt và người đã xác nhận.
   - Khi tính vượt trần, trừ công nợ cũ của chính đơn đó trước để không tính hai lần.
   - Loại đơn không xét trần hiện nay (0 đồng, CÔNG NỢ SỬA CHỮA, linh kiện nhóm B2B, người nhận là Giám sát…) thì không cảnh báo.
5. Đơn cũ để nguyên.

## Cách kiểm

- Đổi sang mã đắt hơn, rẻ hơn: công nợ đúng giá mã mới, nhật ký có số cũ và mới. Đổi số lượng, đổi loại: tính lại đúng.
- Vượt trần: có cảnh báo; bấm "Vẫn lưu" thì lưu được, đơn vẫn ở phiếu cũ, không sang Chờ GS duyệt. Không vượt: lưu ngay, không hỏi.
- Đơn 0 đồng vẫn 0đ, không cảnh báo. Đơn mua hàng như cũ. Kho đổi tương đương: kiểm cùng các ca trên.
