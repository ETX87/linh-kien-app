# Rà soát giao diện mới (v1.603, `?gd=moi`) theo skill `giao-dien-apple` + `khung-giao-dien-3t` — 08/12/2026

> Yêu cầu (nguyên văn): "giao diện vẫn chưa chuyển đổi hoàn toàn => rà soát lại từng màn hình và kiểm tra với skill giao diện apple => xác định các phân chưa đạt"

**Cách rà:** chạy local với dữ liệu local trên máy, bật `?gd=moi`. Ở 1440×900, script đo tự động lần lượt **86 màn + tab con** (15 mục menu, mọi tab viên trong trang, mọi mục menu giai đoạn
của Đơn hàng / Phiếu xuất / Hàng trả). Ở 390×844 đo 14 màn điện thoại. Chụp ảnh 12 màn để xem bằng mắt. Đếm mã nguồn để bổ sung những gì script không thấy
(ô chọn 1 giá trị dạng `<Select>`, nút sao chép).
Số liệu trong bảng là số phần tử đang hiện trên màn lúc đo (phụ thuộc dữ liệu local), dùng để thấy mức độ, không phải số tuyệt đối.

## 1. Đã đạt

| Tiêu chí skill | Kết quả |
|---|---|
| Thẻ không viền 1px, phân lớp bằng bóng | 0 thẻ có viền / 86 màn |
| Ô nhập không viền, nền xám, focus vòng xanh | 0 ô có viền / 86 màn |
| Khung 3 cột: cột icon màu thương hiệu + logo thật, cột 2 kính mờ, thanh trên kính mờ 1 dòng | Đạt ở 15 màn |
| Tab nhiều mục dạng viên, tab chọn nền đen | Đạt (mọi `.filter-tab`) |
| Popup / tấm trượt: lớp phủ mờ, bo 20, phóng 0.97→1 | Đạt (Modal, Drawer dùng chung) |
| Không tràn ngang toàn trang | 0 / 86 màn máy tính, 0 / 14 màn điện thoại |
| Điện thoại: thanh ứng dụng màu thương hiệu + tấm ⊞ lưới icon iOS | Đạt |

## 2. Chưa đạt — áp dụng chung toàn app

| # | Luật skill | Hiện trạng đo được | Mức |
|---|---|---|---|
| C1 | **Thanh hành động đáy cố định** cho nút tác động / xác nhận (1 nút chính + phụ / ⋯) | **0 / 86 màn có**. Nút tác động nằm giữa trang: "+ Tạo phiếu xuất kho", "Import tồn kho MISA", "+ Thêm KTV", "Import công nợ / MISA", "Đồng bộ", "+ Thêm nhóm", "+ Thêm linh kiện", nút duyệt / từ chối từng dòng… | Cao |
| C2 | **Ô tìm, bộ lọc, tab xem, số dòng, Cột, Excel ở thanh trên** — không để giữa trang trên đầu bảng | Chỉ **Đơn hàng** đã lên thanh trên. 14 màn còn lại để ô tìm / bộ lọc / Tải Excel / tab con trong thân trang (vd Phiếu xuất: hàng "Tất cả · Mua hàng · Công nợ · Trả hàng" + ô tìm + Bộ lọc + Tải xuống nằm trên bảng) | Cao |
| C3 | **Mọi mã / ID có nút ⧉ sao chép bên cạnh** | Toàn app chỉ **Cài đặt** có chức năng chép. Mã không có nút ⧉ đếm được trên 1 màn: Vi phạm 88, Sổ quỹ 27, Phiếu xuất 20, Hoàn tiền / Đã giải trình / Tồn CEO 1–6… (mã DDH-, PMH-, PCN-, TLK-, PXK-, MISA…) | Cao |
| C4 | **Bảng kiểu Excel: lọc + sắp xếp trên mọi tiêu đề cột** | **43 / 86** màn có bảng không có nút lọc trên tiêu đề: Trang chủ (3 bảng), Thiếu hàng (2 tab), Công nợ (3 tab), Danh sách KTV (3 tab), Quỹ (cả 9 tab), Báo cáo tốc độ (7 tab), BC KPIs, Vi phạm › Tổng hợp theo dõi / Cấu hình SLA, Bảng giá › Linh kiện thay thế (51 bảng nhỏ) / Combo, Cài đặt (4 tab), Quản lý người dùng (6 tab) | Cao |
| C5 | **Bộ lọc mặc định chọn nhiều** (không dùng ô chọn 1 giá trị) | Ô chọn 1 giá trị còn ở: Bảng giá 8 (Đặc thù, Only sửa chữa, Hiển thị, Cấm bán, Đã bỏ mã, Phân loại, Nhóm LK, Trạng thái mã), Quỹ 1–2/tab (Người chuyển, Kết quả…), Quản lý người dùng (Mọi cấp, Mọi khu vực), Báo cáo tốc độ (Loại đề xuất), Danh sách KTV, bộ lọc Đơn hàng / Phiếu xuất (Còn tồn, Người tạo…). Theo mã nguồn: `<Select` dùng 15 lần ở UsersModule, 13 ở DonCuaToiTab, 8 ở Bảng giá, 5 ở Quỹ, 5 ở Tiền ngoài… (một phần là ô nhập form, được phép) | Cao |
| C6 | **Tối đa 1 nút chính xanh mỗi vùng** | Vi phạm › Chờ giải trình / Đang quá hạn / Tất cả / Đặt hàng: 50 nút xanh (mỗi dòng 1 nút); Quản lý người dùng › KTV hiện trường: 28 (công tắc tài khoản + nút); Cấu hình SLA: 12; Bảng giá › Combo: 11; Bảng giá: 5; Phiếu xuất: 2 ("+ Tạo đơn" + "+ Tạo phiếu xuất kho") | Trung bình |
| C7 | **Thẻ số gọn** (đệm nhỏ, số ~21px, ưu tiên chỗ cho bảng) | Trang chủ: 28 thẻ số chữ > 22px (26–28px), có icon nền mờ lớn; Quỹ: 3–6 thẻ số lớn trên đầu mọi tab | Trung bình |
| C8 | **Icon = bộ icon nét của app**, không icon trần nhiều màu | Nút mở đầu bằng biểu tượng emoji / ký hiệu (⬇ ☰ 👤 ⭐ 📦 ✓ ⏳…): Thiếu hàng 84, Đơn hàng › Chờ thanh toán 39, Đơn hàng 38, Phiếu xuất 25, Chờ duyệt đơn / Chờ hàng 23, Cài đặt › Loại đề xuất 9… | Trung bình |
| C9 | **Huy hiệu = nền nhạt + chữ đậm cùng tông**, không khối màu đặc chữ trắng | Cài đặt › Loại đề xuất: chip nhóm "MUA HÀNG / CÔNG NỢ / TRẢ HÀNG KHÁC…" nền xanh đặc chữ trắng. Luồng & logic: mốc tròn nhiều màu (xanh, tím, cam) theo vai trò, không theo nghĩa màu (xong / đang xử lý / chưa tới) | Thấp |
| C10 | **Màu theo bảng token Apple** | Còn màu cũ: Trang chủ 22 icon thẻ KPI màu cyan cũ (`--kpi-cyan-*` chưa đổi) + chấm xanh cũ `#1467E8`; biểu đồ dùng `--chart-*` cũ | Thấp |
| C11 | **Cỡ chữ**: nhãn nhỏ nhất 11px | Chữ < 11px: Luồng & logic 3–14 chỗ/tab, Phiếu xuất 4–7/tab, Đơn hàng 1–2, Trang chủ 17 | Thấp |
| C12 | **Nút viên thuốc** | Nút góc bo < 10px còn 1–3/màn: Luồng 3, Phiếu xuất 2, Hàng trả 2, các màn khác 1 | Thấp |
| C13 | **Chữ hệ thống SF / Segoe + `tabular-nums`** | Mã / số ở Phiếu xuất, Công nợ, Người dùng còn chữ đơn cách IBM Plex Mono | Thấp |
| C14 | **Cột 2 = menu phụ của mục đang chọn** | Chỉ 3 / 15 mục có cột 2 (Đơn hàng, Phiếu xuất, Hàng trả). 12 mục còn lại có tab con (Bảng giá 5, Công nợ 5, Quỹ 9, Vi phạm 12, Cài đặt 8, Người dùng 7, Báo cáo tốc độ 7, Luồng 8, Thiếu hàng 2 tầng…) nằm trong thân trang thành 1–2 hàng viên → tốn chiều cao, trái mẫu khung 3 cột | Trung bình |

## 3. Chưa đạt — điện thoại (390×844)

| # | Luật skill | Hiện trạng |
|---|---|---|
| M1 | Bảng → thẻ (mã – số tiền, tên – sản phẩm, huy hiệu – trạng thái) | Còn bảng rộng hơn màn: **Thiếu hàng**, **Báo cáo tốc độ xử lý**, **BC KPIs tháng** (phải cuộn ngang trong bảng) |
| M2 | Vùng chạm 40–46px | Nút cao < 32px: Đơn hàng 54, Phiếu xuất 50, Quỹ 30, Trang chủ 18, Vi phạm 14, Bảng giá 13, Thiếu hàng 12, Cài đặt 11… |
| M3 | Ô nhập chữ 16px (chống iOS tự phóng to) | Còn ô < 16px: Thiếu hàng, Đơn hàng, Công nợ, Danh sách KTV (2), Báo cáo tốc độ, BC KPIs, Vi phạm, Luồng, Người dùng |
| M4 | Lọc / sắp xếp = hàng chip cuộn ngang + tấm đáy cho từng cột | Bộ lọc vẫn là `<select>` / ô nhập xếp dọc trong trang (Bảng giá 8 ô chọn, Quỹ 2…) |
| M5 | Thanh đáy cố định tối đa 2 dòng (bước · vai trò · Làm ngay + ⋯) | Chưa có (cùng C1) |

## 4. Theo từng màn (điểm chưa đạt chính)

| Màn | Chưa đạt |
|---|---|
| Trang chủ | C7 thẻ số to (28 thẻ) · C10 icon cyan cũ · C4 3 bảng không lọc cột · C8 · C11 |
| Thiếu hàng (2 tầng tab, 12 tab) | C14 2 hàng tab trong trang · C2 ô tìm trong trang · C4 bảng không lọc cột · C8 (84 nút emoji) · M1 bảng không thành thẻ |
| Hàng trả (3 mục) | C1 chưa có thanh đáy · C12 nút góc vuông · C3 mã không ⧉ |
| Đơn hàng (9 mục) | C1 nút duyệt / từ chối từng dòng, chưa có thanh đáy · C3 mã DDH không ⧉ · C5 ô chọn 1 trong ≡ Bộ lọc · C8 · M2 (54 nút nhỏ) |
| Phiếu xuất (10 mục) | C2 hàng loại phiếu + ô tìm + Bộ lọc + Tải xuống trong trang · C1 "+ Tạo phiếu xuất kho" giữa trang · C6 2 nút chính · C3 20 mã không ⧉ · C13 chữ mono · C11 · M2 (50 nút nhỏ) |
| Bảng giá (5 tab) | C5 8 ô chọn 1 · C6 5 nút chính (Combo 11) · C2 ô tìm + nút Xuất / Nhập / Đồng bộ / Thêm trong trang · C4 Linh kiện thay thế, Combo không lọc cột · C14 |
| Công nợ (5 tab) | C1 "Import tồn kho MISA" nút chính giữa trang · C2 · C4 cả 3 tab · C13 · C14 |
| Danh sách KTV (3 tab) | C4 · C5 · C2 · C14 |
| Quỹ & chuyển tiền (9 tab) | C7 3–6 thẻ số lớn mọi tab · C5 Người chuyển / Kết quả · C4 cả 9 tab · C3 27 mã không ⧉ (Sổ quỹ) · C2 · C14 |
| Báo cáo tốc độ (7 tab) | C2 khối lọc Tháng / Tuần / tháng / loại đề xuất / khu vực trong thẻ giữa trang · C5 · C4 · M1 |
| BC KPIs tháng | C4 bảng không lọc cột · M1 bảng không thành thẻ trên điện thoại · C1 |
| Quá hạn & vi phạm (12 tab) | C6 50 nút xanh "Giải trình" mỗi dòng (nên tick chọn + 1 nút ở thanh đáy) · C3 88 mã không ⧉ · C14 2 hàng tab · C2 ô tìm trong trang · C4 Tổng hợp theo dõi / Cấu hình SLA |
| Luồng & logic | C9 mốc nhiều màu · C11 chữ nhỏ · C12 · (màn tĩnh, không có bảng) |
| Cài đặt (8 tab) | C9 chip khối xanh đặc · C6 · C4 · C14 · C1 nút Lưu / Thêm giữa trang |
| Quản lý người dùng (7 tab) | C1 + C2 hàng 6 nút (Thêm KTV, Import, Nhập, Tải ×2) + ô tìm + 2 ô chọn 1 trong trang · C6 28 nút xanh · C4 · C5 · C13 |

## 5. Gốc rễ

Đợt v1.603 chỉ đổi **khung + token màu** (đúng phạm vi đã ghi ở `docs/DEMO_GIAO_DIEN_APPLE.md` mục "Chưa làm"). Các điểm C1–C6, C14, M1–M4 là **bố cục bên trong từng module**
(vị trí nút, cấu trúc bảng, kiểu bộ lọc), không đổi được bằng CSS mà phải sửa mã từng màn: thay bảng bằng `BangDemo`, đưa công cụ lên `#tb-tren` / thanh trên,
đưa nút tác động vào `ThanhViec`, chuyển tab con lên cột 2, thay ô chọn 1 bằng ô chọn nhiều dùng chung. C7–C13 sửa được phần lớn bằng CSS / token dùng chung.

## 6. Kết quả sau khi làm lại từng màn (v1.604, 09/12/2026)

Đo lại cùng cách trên 86 màn + tab con (1440px) và 14 màn (390px):

| # | Tiêu chí | Trước (v1.603) | Sau (v1.604) |
|---|---|---|---|
| C1 | Thanh hành động đáy cố định | 0 / 86 màn | Có ở mọi màn có nút tác động (Tạo đơn, Tạo phiếu xuất kho, Import, Thêm…, Đồng bộ, Quét ngay, Tính lại, Nộp tiền, Hoàn tiền); thao tác hàng loạt khi tick dòng (Đơn hàng, Hàng trả, Thiếu hàng) cũng vào thanh đáy; nút chính đúng màn (cụm khác hạ nút phụ) |
| C2 | Tìm / lọc / Excel ở thanh trên | 1 / 15 màn | 15 / 15 màn. Còn lại trong trang (có lý do): ô tìm trong bảng "Người nhận hàng" bên trái danh sách đơn / phiếu, ô tìm KTV trong khối "Đơn tồn theo KTV" của Trang chủ, ô tìm tài liệu có gợi ý của Luồng & logic, thanh công cụ bảng phụ "Thanh toán đối tác" |
| C3 | Nút ⧉ cạnh mã / ID | chỉ Cài đặt | Tự gắn mọi màn + tấm chi tiết (đếm được 20 – 178 nút / màn có mã) |
| C4 | Lọc + sắp xếp trên tiêu đề | 43 / 86 thiếu | Đã thêm: Tồn kho KTV, Chưa khớp mã kho, Kho công ty, Công nợ 0 đồng, Hạn mức dự trữ, Công nợ đối tác. **Còn lại** — xem mục 7 |
| C5 | Bộ lọc chọn nhiều | nhiều ô chọn 1 | Đã đổi 16 ô (kèm backend). Giữ chọn 1 theo ngoại lệ của luật: ô 2 giá trị đối lập, ô chế độ, ô nhập trong form; trạng thái danh sách Đơn hàng (giá trị đặc biệt, đã có menu giai đoạn cột 2 + lọc cột Trạng thái chọn nhiều) |
| C6 | 1 nút chính / vùng | tới 50 nút xanh / màn | Nút xanh trong dòng bảng → nền nhạt; còn 0 – 1 nút chính / màn |
| C7 | Thẻ số gọn | 28 thẻ to (Trang chủ), Quỹ 3–6 | 21px mọi thẻ |
| C8 | Icon nét thay emoji | — | **Chưa đổi** (chữ trên nút giữ nguyên để không đổi nhãn quen dùng) |
| C9 | Chip khối xanh đặc | Cài đặt | Nền nhạt chữ xanh. Luồng & logic: mốc màu theo VAI TRÒ (có chú giải), không phải trạng thái — giữ |
| C10 | Màu cũ còn sót | cyan, chart | Đã đổi sang màu hệ thống iOS |
| C11 | Chữ ≥ 11px | 1–17 chỗ / màn | 0 chỗ, trừ nhãn trục biểu đồ SVG ở Trang chủ (10.5px, 17 nhãn) |
| C12 | Nút viên thuốc | 1–3 / màn | Nút có nền → viên thuốc |
| C13 | Chữ đơn cách | Phiếu xuất, Công nợ, Người dùng | Chữ hệ thống + số canh đều |
| C14 | Tab con lên cột 2 | 3 / 15 mục | 14 / 15 mục (BC KPIs không có tab). Thiếu hàng: 2 tab cấp 1 + danh sách trạng thái có số đếm ở cột 2 |
| M1–M5 | Điện thoại | tràn / bảng / nút / ô nhập | 0 / 14 màn tràn ngang; thanh đáy fixed sát đáy (bottom = innerHeight); ô nhập 16px; nút thanh đáy + tab lọc ≥ 40px. Bảng Báo cáo tốc độ / BC KPIs trên điện thoại vẫn là bảng cuộn ngang |

Giao diện cũ (`?gd=cu`) kiểm lại: không có phần tử khung mới, tab / ô tìm / nút vẫn tại chỗ, không có nút ⧉.

## 7. Còn lại (chưa làm, cần làm tiếp)

- **Lọc + sắp xếp trên tiêu đề cho bảng phân trang SERVER** (phải thêm `lib/locCot` vào từng API, như Đơn hàng / Phiếu xuất / Vi phạm đã có): Quản lý người dùng (6 tab),
  Quỹ (Khoản chuyển tiền, Sổ quỹ, Số dư, KH lẻ, Nộp tiền, Hoàn tiền, Tiền ngoài), KTV báo nhận thiếu, Thiếu hàng (bảng nhóm theo KTV).
- Bảng tải hết về máy chưa thêm: Cài đặt (Lý do chậm, Loại chiết khấu, Khu vực, API đối tác), Vi phạm › Tổng hợp theo dõi / Cấu hình SLA, Combo, BC KPIs (3 bảng),
  Báo cáo tốc độ (bảng tổng quan 14 dòng cố định — mỗi dòng tự tính, lọc ít giá trị).
- Đổi biểu tượng emoji trên nút sang bộ icon nét (C8).
- Điện thoại: Báo cáo tốc độ / BC KPIs chuyển bảng thành thẻ.

## 8. Cập nhật v1.605 (09/12/2026) — lọc cột cho bảng còn lại

Đã làm mục 7 phần "lọc cột": mọi bảng phân trang server (Người dùng 6 bảng, Quỹ 6 bảng, KTV báo nhận thiếu) và bảng tải hết về máy (Số dư quỹ, Công nợ đối tác trong Quỹ,
Cài đặt 4 bảng, Vi phạm 3 bảng, Combo, BC KPIs danh sách bản chụp, Báo cáo tốc độ xếp hạng giai đoạn, Giám sát phụ trách) đều có lọc + sắp xếp trên tiêu đề.
Đo lại: bấm 1 nút lọc trên từng bảng ở mọi màn — server trả danh sách giá trị kèm số dòng, 0 lỗi (bảng rỗng trên dữ liệu local trả danh sách rỗng, HTTP 200).

Giữ không lọc (có lý do):
- Danh sách **Thiếu hàng**: gộp 2 nguồn (ticket TLK từ SQL + ticket bảo hành THB trộn trong bộ nhớ rồi mới cắt trang) — lọc cột phải làm trên cả 2 nguồn; hiện lọc bằng
  danh sách trạng thái cột 2 + ô tìm + "≡ Bộ lọc" (khu vực, nguồn, người nhận) + lọc nhanh mã LK.
- 2 bảng pivot BC KPIs (có dòng cộng theo miền + Tổng cộng, đúng mẫu Excel), bảng tổng quan Báo cáo tốc độ (14 giai đoạn cố định, mỗi dòng tự tính).
- Bảng con trong từng thẻ nhóm Linh kiện thay thế (2–5 mã / nhóm; tìm theo mã / tên nhóm ở thanh trên), bảng phụ trong khối "Đơn tồn theo KTV" của Trang chủ (có "Xem danh sách →").

Còn lại: đổi emoji trên nút sang icon nét (C8); điện thoại: bảng Báo cáo tốc độ / BC KPIs chuyển thành thẻ; cột số ở bảng server lọc theo danh sách giá trị (chưa có khoảng Từ – Đến).

## 9. Cập nhật v1.606 — danh sách Thiếu hàng

Danh sách Thiếu hàng (gộp TLK + THB) đã có lọc + sắp xếp trên 12 tiêu đề cột, lọc ở cả 2 nguồn; số đếm trạng thái cột 2 và file tải theo bộ lọc cột.
Chưa lọc: cột "Kho công ty" (tính trong bộ nhớ theo tồn kho) và "Loại chiết khấu".

## 10. Cập nhật v1.607 — rà soát theo cỡ màn laptop / điện thoại

| Lỗi tìm thấy | Cỡ màn | Đã sửa |
|---|---|---|
| Cột 2 chiếm chỗ, bảng bị bóp / mất cột | laptop < 1280px | Cột 2 thu lại; nút "☰ tên mục ▾" mở tấm nổi |
| Tab chữ / công cụ thanh trên tràn, bị khuất không biết | 1024–1366px | Thanh trên vẫn 1 dòng, vùng khuất có nút ‹ › + mép mờ |
| Nhãn nút cột 2 bị co thành "Khoả…" | laptop hẹp | Nút không co (`flex:none`, tối đa 200px) |
| Thanh đáy 2 hàng vẫn bị cắt nút | điện thoại | 1 hàng cuộn ngang, nút chính đứng đầu, nút › |
| Cột ẩn theo cỡ màn (Cài đặt 16 chỗ) | < 1024px | Khung mới luôn hiện đủ cột (bảng cuộn ngang) |
| Thẻ điện thoại chỉ hiện vài cột | điện thoại | "▾ Xem thêm n mục" hiện đủ các cột còn lại |
| Không lọc / sắp xếp được cột (tiêu đề bị ẩn) | điện thoại | Hàng chip lọc từng cột luôn hiện trên bảng |
| Thanh đáy trống (dải trắng) khi vai trò không có nút | mọi cỡ | Chỉ hiện khi có phần tử bấm được |

Còn lại: bảng Báo cáo tốc độ / BC KPIs trên điện thoại vẫn là bảng cuộn ngang (không mất cột); chưa thử trên máy thật.

## 11. Cập nhật v1.608

- Tab cấp 2 chuyển từ thanh trên vào cột 2 (lõm dưới mục cấp 1 đang chọn) — theo yêu cầu chủ hệ thống.
- Sửa tấm Thông báo chỉ hiện phần đầu (Drawer vẽ ra `<body>`).

## 12. Rà soát lần 2 — 100% màn so với skill Apple (09/12/2026, v1.609)

Yêu cầu: *"rà soát lại sao giao diện vẫn có chỗ kiểu này, chỗ kiểu khác. hãy rà lại 100% giao diện hiện tại. so sánh với skill apple => phân tích vấn đề còn tồn đọng => đưa phương án"*.

**Cách rà:** script đo tự động qua **64 màn** (15 mục cột 1 × mọi mục cột 2) ở 1440px, giao diện mới: kiểu nút, huy hiệu, khối có viền, ô nhập, select,
bảng (tiêu đề / kẻ / lọc), tab kiểu cũ, số đếm; chụp ảnh 14 màn tiêu biểu; đếm mẫu trong mã nguồn.

### 12.1 Đã đạt (đo được)
Không còn: nút có viền 1px (0), ô nhập viền (0), huy hiệu khối màu đặc chữ trắng (0), bảng kẻ dọc / tiêu đề nền đậm (0), radio (0), tiêu đề trùng thanh trên (0), tab trên thanh trên (0).

### 12.2 Gốc rễ "chỗ kiểu này, chỗ kiểu khác"
Khung (cột 1 / 2, thanh trên, thanh đáy, bảng dùng chung) đã thống nhất, nhưng **phần thân từng màn vẫn do module tự vẽ**: không có component dùng chung cho
số đếm, thẻ số (KPI), nút lọc nhanh, dòng mô tả trang → mỗi màn một kiểu. Trong mã: 274 `<button>` tự vẽ / 88 file, 760 lớp `rounded*`, 793 cỡ chữ tự chọn `text-[Npx]`,
0 component Button dùng chung, 0 segmented dùng chung. CSS khung mới đang "vá đè" lên các lớp này nên nhìn gần giống, nhưng chỗ nào lọt là lệch.

### 12.3 Tồn đọng (theo nhóm)

| # | Vấn đề | Ở đâu (đo / ảnh) | So với skill |
|---|---|---|---|
| A | **Số đếm 5 kiểu**: viên đỏ (Đơn hàng, Tabs) · "(n)" lẫn trong chữ (Hạn mức, Công nợ đối tác, KTV báo nhận thiếu, Nộp tiền, Hoàn tiền — *đã sửa v1.609*) · viên cam / xám có hiện số 0 (menu trạng thái Thiếu hàng — *đã sửa v1.609*) · "(x16)" xám (bảng Người nhận hàng ở Đơn hàng / Phiếu xuất / Hàng trả) · viên xám / cam trên thanh trên ("Mua hàng 11 · Công nợ 4" ở Phiếu xuất, "Cần làm 80") · chip "Chờ giải trình 34" (Vi phạm) | 7 màn | Cột 2: số trong viên; số việc = viên đỏ |
| B | **Tiêu đề trang không thống nhất**: Đơn hàng / Phiếu xuất / Hàng trả hiện "Cần làm 80" thay tên màn; màn khác hiện tên mục | 3 màn | Tiêu đề = tên màn 17px 700 |
| C | **Lọc nhanh nằm giữa trang** (viên đen): nhóm Mã LK Thiếu hàng; chip Vi phạm; khối "Người nhận hàng" như 1 cột thứ 4 trong nội dung (Đơn hàng, Phiếu xuất, Hàng trả) | 5 màn | Lọc / tìm → thanh trên (≡ Bộ lọc) hoặc cột 2 |
| D | **Thẻ số (KPI) 3 kiểu**: ô màu cam / xanh to, chữ xuống dòng từng chữ (Trang chủ, 10 ô ép 1 hàng) · thẻ nền gradient màu (Quỹ) · chip (Vi phạm) | 3 màn | Ô `surface-100` radius 16, số đậm, nhãn xám 1 dòng; không tô khối màu lớn; thu gọn |
| E | **Dòng mô tả xám dài** dưới thanh trên — màn có, màn không, dài 1–3 dòng (Vi phạm, Công nợ, Hạn mức, Hoàn tiền, BC tốc độ, Cài đặt) | ~15 màn | Không có trong mẫu; chiếm chỗ của bảng |
| F | **Ô chọn hệ thống `<select>`** 10 ô (Cài đặt › Loại đề xuất 9, Quỹ › Công nợ đối tác 1); 18 chỗ / 10 file trong mã | 2 màn | Ô nhập nền xám radius 10, popover kính |
| G | **Hộp xác nhận của trình duyệt** `window.confirm / alert`: 30 chỗ / 15 file | khi bấm xoá / huỷ… | Popup Apple (phủ mờ, hộp radius 20, nút chính 1) |
| H | **Bảng chưa có lọc cột**: 51 bảng con trong Bảng giá › Linh kiện thay thế, 3 bảng phụ Trang chủ, 1 bảng tổng quan BC tốc độ | 3 màn | Mọi bảng kiểu Excel (đã ghi ngoại lệ ở mục 8 — cần anh chốt giữ hay làm) |
| I | **Tiêu đề cột bảng** chữ thường 12px (104/104 bảng) | mọi bảng | Skill có 2 câu khác nhau: "tiêu đề viết hoa 11.5px" (bố cục 3 cột) và "chữ 12px xám 600" (thành phần) — cần anh chốt 1 |
| J | **Popup / tấm trượt chưa rà**: 99 chỗ `Modal` / 42 file, 7 `Drawer` — script chỉ đo màn chính | — | Tiêu đề kính mờ, nút đóng tròn, nút tác động ở chân, điện thoại = bottom-sheet |
| K | Nút vuông còn sót: 17 nút ▼ mở dòng + "Tất cả (x16)" (Phiếu xuất), 1 (Đơn hàng) | 2 màn | Nút viên thuốc / nút tròn |

### 12.4 Phương án (đề xuất làm theo đợt, mỗi đợt 1 phiên bản)

| Đợt | Làm gì | Màn ảnh hưởng | Cỡ việc |
|---|---|---|---|
| **1** | Component chung **`SoDem`** (viên đỏ, ẩn 0, dòng chọn viên trắng chữ đỏ) thay mọi kiểu số đếm còn lại (A); tiêu đề trang = tên màn, "Cần làm n" thành nút viên cạnh tiêu đề (B); nút ▼ / "Tất cả (x16)" thành nút tròn / viên (K) | Đơn hàng, Phiếu xuất, Hàng trả, Vi phạm | nhỏ |
| **2** | Lọc nhanh giữa trang → **thanh trên** (gộp vào ≡ Bộ lọc dạng ô chọn nhiều) hoặc **cột 2** (nhóm Mã LK của Thiếu hàng thành nhóm "LỌC NHANH" trong cột 2); khối "Người nhận hàng" → ô lọc chọn nhiều "Người nhận hàng" trong ≡ Bộ lọc (giữ ô tìm + số dòng mỗi người) (C) | Thiếu hàng, Vi phạm, Đơn hàng, Phiếu xuất, Hàng trả | vừa |
| **3** | Component chung **`TheSo`** (KPI thu gọn): Trang chủ thành lưới tự xuống hàng (ô ≥150px, nhãn 2 dòng cắt …), Quỹ / Vi phạm / Công nợ dùng chung; bỏ nền khối màu, giữ chấm màu nghĩa trạng thái (D) | Trang chủ, Quỹ, Vi phạm, Công nợ | vừa |
| **4** | Dòng mô tả → nút ⓘ trên thanh trên (bấm xổ nội dung), hoặc giữ 1 dòng cắt "…" thống nhất mọi màn (E) | ~15 màn | nhỏ |
| **5** | `<select>` → ô chọn dùng chung kiểu Apple (F); `window.confirm` → hộp **`XacNhan`** dùng chung (G) | Cài đặt, Quỹ + 15 file | vừa |
| **6** | Rà riêng 99 popup + 7 tấm trượt (J), đo điện thoại 375 / 390 | toàn app | lớn |
| — | Cần anh chốt: H (làm lọc cho bảng con / giữ ngoại lệ) và I (tiêu đề cột viết hoa hay giữ chữ thường) | | |

### 12.5 Đã làm ngay ở v1.609
Số đếm cột 2 / tab / menu trạng thái về **1 kiểu viên đỏ** (ẩn khi 0): Thiếu hàng (menu trạng thái + 4 nút lọc nhanh Mã LK), KTV báo nhận thiếu, Hạn mức dự trữ,
Công nợ đối tác, Nộp tiền quỹ, Hoàn tiền.

### 12.6 Đã làm v1.610 — đợt 1 + 2
A (số đếm) · B (tiêu đề) · K (nút vuông) · C (lọc nhanh vào cột 2: Người nhận hàng, Lọc nhanh Thiếu hàng; Vi phạm bỏ ô đếm trùng).

### 12.7 Đã làm v1.611 — đợt 3 + 4
D (thẻ số một kiểu, lưới tự xuống hàng) · E (25 dòng mô tả → nút "i" cạnh tiêu đề).

### 12.8 Đã làm v1.612 — đợt 5
F (ô chọn một kiểu iOS) · G (31 confirm + 5 prompt → hộp dùng chung `xacNhan` / `nhapChu`).

### 12.9 Đã làm v1.613 — đợt 6
J (popup + tấm trượt một kiểu, điện thoại = tấm đáy) · đo 375 / 390px 14 màn sạch · sửa lỗi lớp phủ mờ (mất gợi ý datalist) + thẻ số điện thoại bị bóp (v1.611).

### 12.10 Tổng kết 6 đợt
Đã xử lý A, B, C, D, E, F, G, J, K. Còn chờ anh chốt: **H** (51 bảng con Linh kiện thay thế + 3 bảng phụ Trang chủ + bảng tổng quan BC tốc độ — đang giữ ngoại lệ không lọc cột)
và **I** (tiêu đề cột: đang giữ chữ thường 12px xám 600 theo bảng "Thành phần" của skill).

### 12.11 v1.614 — H (một phần)
Linh kiện thay thế: 51 bảng con → 1 bảng phẳng có lọc cột. Giữ ngoại lệ: bảng phụ "Đơn tồn theo KTV" Trang chủ (có nút sang Đơn hàng đủ lọc) và bảng tổng quan BC tốc độ (14 dòng cố định).

