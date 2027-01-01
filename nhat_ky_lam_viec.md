# Nhật ký làm việc — hệ "Đặt mua linh kiện" (độc lập)

## Phiên 1 (2026-08-19) — Tách hệ thống khỏi DVBH gốc

**Yêu cầu**: tách toàn bộ module "Đặt mua linh kiện" (+ Phiếu xuất kho, Trả hàng, Thiếu linh kiện,
Báo cáo, Danh mục linh kiện, các settings liên quan) khỏi hệ DVBH gốc thành 1 hệ Cloudflare
Workers + D1 hoàn toàn độc lập — tự có domain/Worker/database/OAuth/users riêng. Điểm kết nối DUY
NHẤT với hệ cũ: gọi API lấy thông tin 1 case sự cố theo ID (tra cứu, không ghi). Yêu cầu gốc (tiếng
Việt, nguyên văn ý chính): sau khi xong, mở phiên AI mới và triển khai sẽ có đúng giao diện/tính năng
như hệ gốc, không tự suy đoán nếu có điểm chưa rõ.

**Quyết định đã chốt qua hỏi đáp với người yêu cầu** (xem lịch sử hội thoại phiên này để tra lại
nguyên văn nếu cần):
- Auth độc lập hoàn toàn (Google OAuth app riêng, `users` riêng).
- KHÔNG di chuyển dữ liệu lịch sử — hệ mới bắt đầu rỗng.
- Số phận hệ hiện tại: CHƯA QUYẾT, để bàn sau — không đụng code/deploy hệ gốc trong đợt này, ngoại
  trừ 1 endpoint API mới bổ sung thuần tuý.
- Danh bạ KTV: copy 1 lần lúc triển khai, sau đó không đồng bộ tiếp — áp dụng luôn cho các bảng
  tham chiếu khác (`linh_kien`, settings) theo cùng logic.
- Phạm vi API kéo về: CHỈ dữ liệu case sự cố theo ID.

**Kết quả phiên này**: toàn bộ mã nguồn (backend + frontend + migration + scaffold + tài liệu) đã
viết xong trong thư mục này, sẵn sàng deploy — CHƯA provision tài nguyên Cloudflare/Google thật (xem
`DEPLOY.md`), CHƯA chạy `npm run typecheck`/dev server để xác minh biên dịch sạch (việc còn lại cho
phiên tiếp theo hoặc trước khi deploy thật).

**Vài quyết định lệch khỏi bản kế hoạch ban đầu** (đã cân nhắc, ưu tiên giảm rủi ro port hơn là khớp
100% văn bản kế hoạch):
- Giữ nguyên bảng `phieu_dat` (header vestigial của hệ gốc, không còn ý nghĩa nghiệp vụ thật) thay vì
  loại bỏ hẳn như kế hoạch — vì `dat_don_hang.id` vẫn sinh qua `id_counters` với key lịch sử
  `"phieu_dat"`, loại bỏ bảng sẽ phải viết lại logic sinh ID ở nhiều điểm trong
  `routes/datMuaLinhKien.ts`, rủi ro cao hơn lợi ích.
- Giữ nguyên schema đầy đủ `ktv_lien_he` (gồm cả `sdt`/`ghi_chu` vốn là dữ liệu đặc thù CSKH của hệ
  gốc) thay vì cắt gọn — không tốn kém gì để giữ, giảm rủi ro port.
- Sửa 1 CHECK constraint lỗi thời phát hiện được lúc port: `dat_don_hang_log.trang_thai` ở hệ gốc
  thiếu giá trị `'Cho TBP xac nhan'` dù code đã dùng từ 2026-08-17 (migration 0082 hệ gốc) — thêm
  đúng ngay từ đầu trong `migrations/0001_init.sql` của hệ mới.

**Việc còn lại trước khi hệ này có thể dùng thật** — xem checklist đầy đủ trong `DEPLOY.md`: tạo
Google OAuth Client thật (Drive dùng chung, không cần Service Account riêng — xem CLAUDE.md), `wrangler d1 create`, đặt secrets, deploy route
`/api/partner/case-lookup` bên hệ gốc (đã viết code, CHƯA deploy), tạo API key đối tác, copy dữ liệu
tham chiếu 1 lần, deploy Worker lần đầu, đăng nhập bằng `BOOTSTRAP_ADMIN_EMAIL` và khai báo vai trò
cho người dùng thật.

## 2026-11-11 — API `POST /api/partner/v1/don-loi-loc` (v1.469)

- Hệ DVBH (menu "QL NSKX") gửi danh sách mã ca NSKX (+ cặp ID Lada) sang, nhận lại đơn loại "HỖ TRỢ NGOÀI BẢO HÀNH TG12…" còn hiệu lực
  (bỏ đơn huỷ/từ chối) để biết ca nào đã đặt lõi lọc. 3 nhánh khớp đều qua index (dat_don_case, ma_yeu_cau_su_co, ma_lada). Tài liệu §4.16.

## 2026-11-11 — API đặt hàng: đặt thay đúng người bấm (v1.473, migration 0115)

- Hệ DVBH (QL NSKX) đặt lõi lọc "HỖ TRỢ NGOÀI BẢO HÀNH TG12-NSKX" qua `POST /v1/dat-hang`; chủ hệ thống chốt người đặt = tài khoản người bấm bên DVBH.
- Thêm `partner_api_keys.dat_thay_nguoi_dung` + trường body `email_nguoi_dat` (cả `/kiem-tra`); Admin bật ở popup "Tài khoản đặt hàng" (Cài đặt › API đối tác).
  Key chưa bật mà gửi → 403 `KEY_KHONG_DUOC_DAT_THAY_NGUOI_DUNG`. Quyền vẫn do `taoPhieuDat()` kiểm (GS/TN/Admin đặt hộ được).
- Thử local (DVBH → linh-kien-app): 1 ca 2 dòng + 20 ca 40 dòng (2 phiếu 30 + 10) đúng người tạo / người nhận / mã YCSC / partner_key_id;
  gửi lại cùng `ma_yeu_cau` → `trung_lap`; key tắt cờ → 403; email không có → 403.
- **Việc của Admin sau deploy**: bật "đặt thay đúng người bấm" cho khóa API mà DVBH đang dùng.


## 2026-11-17 — Rà soát "đổi tên trạm/KTV làm tách dòng báo cáo" (không sửa code)

Bối cảnh: chủ hệ thống đổi tên trạm hàng loạt bên Odoo; app DVBH bị tách dòng báo cáo KTV và đã sửa ở v1.621 (gom theo `(ma)`).
Rà soát app này: mọi báo cáo/gom/lọc KTV dùng `ma_ktv` (`ktv_lien_he`, khoá chính) hoặc email người nhận (`dat_don_hang.nguoi_nhan_hang`,
`congNoKtv`/`duPhongKtv` GROUP BY `ma_ktv`); tên hiển thị lấy từ `ktv_lien_he.ten_hien_thi` (1 dòng/mã). Chuỗi `ky_thuat_vien` của DVBH chỉ
dùng để hiện trên từng ca (tra cứu trực tiếp, luôn là tên mới nhất) và để khớp KTV khi kiểm tra mã YCSC — đã trích `(ma)` qua `lib/ktvCode.ts
extractMaKtv`. → Không bị ảnh hưởng, không cần sửa.
Dữ liệu thật (SELECT D1 remote): 1.211 mã KTV, 0 mã trùng theo hoa/thường. 2 dòng có `ten_hien_thi` lệch mã (`huytp.ctv-kdtt` mang tên
"(huytp.kdtt)…", và 1 dòng `ma_ktv` dính cả hàng dữ liệu dán có tab "NS-487…") — lỗi nhập liệu danh bạ, chưa sửa (cần người quyết).


## 2026-11-17 — SLA từng bước, quá hạn, giải trình, gắn thẻ vi phạm + API đối tác (v1.517, migration 0125)

**Yêu cầu (quản lý, nguyên văn)**: "A. App đặt linh kiện 1. Trả key API cũ 2. API: Bổ sung: Trả hàng - Các ca quá hạn - giải trình liên quan /
Đặt linh kiện - Các ca quá hạn / Các ca bị gắn thẻ vi phạm 3. Cải tiến Trả hàng … thiếu giải trình gắn thẻ → Đổ về App Tổng hợp vi phạm / Đặt
hàng: … 4. Cải tiến đặt hàng: Trạng thái ghi rõ thuộc bước nào, Đặt SLA từng bước, Các ca quá hạn xử lý 5. Có tình huống nào xử lý loằng
ngoằng ko? Chuyển kho thì ntn?". Chốt thêm: "app vi phạm là 1 app bên ngoài … chỉ cần các thông tin ghi nhận vi phạm trên app linh kiện" →
"triển khai theo hướng mở để đối tác tự kéo, chúng ta cung cấp api là đc".

**Đã làm**: `migrations/0125_vi_pham_sla.sql` (`sla_buoc`, `vi_pham`, `vi_pham_quet`); `lib/viPham.ts` (12 bước, tính hạn, quét theo mốc id
log, giải trình tự động từ lý do chậm, gắn thẻ); `routes/viPham.ts` `/api/vi-pham` (danh sách + lọc cột kiểu Excel, đếm, giải trình, gỡ thẻ,
cấu hình SLA, quét ngay); cron mỗi giờ; `GET /api/partner/v1/vi-pham` + `/v1/vi-pham/buoc` (tài liệu API 1.8 §4.18); badge
`viPhamCanGiaiTrinh`; FE `modules/ViPhamModule.tsx` (menu "Quá hạn & vi phạm", tab theo trạng thái, chi tiết luồng ngang + "Xem chi tiết",
hộp giải trình / gỡ thẻ, Cấu hình SLA); dịch EN/ID.

**Kiểm thử (local, D1 dev)**: quét lần đầu ghi 65 ca đang quá hạn, lần 2 không trùng; đơn trả hàng rời bước kèm lý do chậm → tự "Đã giải
trình" + ghi người / lúc rời bước; hạn giải trình qua → "Gắn thẻ"; giải trình lần 2 → 409, giải trình sau gắn thẻ → `DA_GAN_THE`; gỡ thẻ OK;
API đối tác: con trỏ trang 2 nối đúng, lọc trạng thái/loại, bước sai 400, thiếu key 401; giao diện: giải trình qua form lưu đúng tiếng Việt,
chi tiết hiện 4 mốc, lưu cấu hình SLA. Typecheck 2 phía sạch.

**Còn dở / cần quản lý chốt**: số giờ SLA thật (đang mặc định 24h, Mua hàng 48h, giải trình 24h); bước của KTV chưa tính; "Trả key API cũ"
(key chỉ lưu băm — cần nói rõ cấp lại hay thu hồi); chuyển kho nội bộ chưa có luồng thật; lý do chậm bắt buộc của trả hàng vẫn cố định 24h
(đổi SLA trả hàng ở cấu hình không đổi chỗ bắt buộc đó). Chưa cập nhật nội dung tĩnh "Luồng & logic hệ thống".

## 2026-11-17 — Giải trình quá hạn: người phụ trách cụ thể, thông báo, báo không đúng, tổng hợp + tài liệu HTML (v1.518, migration 0126)

**Yêu cầu (nguyên văn)**: "1. tôi cần phân rõ được tồn theo vai trò nào, ai là người cần giải trình, và nếu họ cần giải trình thì họ làm sao biết
được cần giải trình ở đâu, giải trình như thế nào, xác định được đơn chưa giải trình, đã giải trình, gặp về đề, cần theo dõi như thế nào?
2. Rà soát lại toàn bộ các bước quy trình giải trình tồn theo từng vai trò 3. Xây đựng tài liệu html chi tiết theo từng bước giải trình có hình
ảnh hướng dẫn theo từng vai trò".

**Rà soát v1.517 thấy hở**: "Cần tôi" theo cả bộ phận (Kho MB thấy ca MN, GS thấy ca GS khác); không có thông báo; mở đơn không thấy quá hạn;
giải trình chữ tự do, không có đường báo ghi nhận sai; không có màn theo dõi tồn theo bộ phận / người.

**Đã làm**: migration `0126` (dựng lại `vi_pham`: `nguoi_phu_trach`, `ly_do`, `bao_luc`, `nhac_luc`, `khieu_nai*`, trạng thái `Cho xem xet`);
`lib/viPham.ts` (`nguoiPhuTrach`, thông báo gộp theo người, nhắc 6h); `routes/viPham.ts` (tab của tôi / chờ xem xét, giải trình có lý do, báo
không đúng, Admin xử lý, theo đối tượng, tổng hợp); badge theo người phụ trách; FE `modules/viPham/ViPhamUi.tsx` + banner trong 4 màn chi
tiết + chuông / push mở đúng tab; dịch EN/ID; tài liệu `docs/Huong_dan_giai_trinh_qua_han_theo_vai_tro.html` (16 ảnh); API đối tác 1.9.

**Kiểm thử (local)**: quét gán đúng người (Kho MB2 chỉ nhận ca MB2, Kho không gán khu vực nhận phần còn lại, GS 2 ca, TN không có ai →
Kế toán); thông báo gộp 1 dòng / người, quét lại không gửi trùng, đổi người phụ trách → báo người mới; nhắc khi còn ≤ 6h; giải trình thiếu
lý do → 400; báo không đúng → chặn giải trình khi đang chờ xem xét (409); Admin chấp nhận → Đã gỡ thẻ, từ chối → Chờ giải trình hạn mới +24h;
tổng hợp khớp; giao diện 4 vai trò (Kho, GS, Kế toán, Admin) + điện thoại + banner trong chi tiết đơn / phiếu; typecheck 2 phía sạch.

**Còn dở / cần chốt**: số giờ SLA thật; bước KTV; bước "TN gửi kế toán" và "Kho đã tiếp nhận — chờ hàng về" chưa tính; lý do chậm trả hàng cố
định 24h; chỉ Admin gỡ thẻ / xem xét; nhân sự chưa gán khu vực dễ bị dồn ca.

## 2026-11-18 — Bỏ bước Admin xem xét / gỡ thẻ; ghi nhận sai = giải trình; chỉ BO giải trình (v1.519)

**Yêu cầu (nguyên văn)**: "việc giải trình không đúng cũng chỉ tính là giải trình thôi, không cần phải thêm vai trò của admin. admin không thực
hiện công việc xác nhận bỏ thẻ trên hệ thống này" + "2. KTV không cần giải trình, BO tham gia việc giải trình là được".

**Đã làm**: bỏ route báo không đúng / Admin xử lý / gỡ thẻ, tab "Chờ Admin xem xét" + "Đã gỡ thẻ", các nút + hộp tương ứng, cột khiếu nại / gỡ
thẻ ở API; thêm lý do "Ghi nhận không đúng / không thuộc trách nhiệm" đầu danh sách + dòng gợi ý trong hộp giải trình; thông báo không còn nhắc
"Báo không đúng"; tài liệu HTML viết lại mục 1, 6, 8, 9, 11, 12 + chụp lại 13 ảnh; API đối tác 2.0. KTV vốn không có bước nào → không đổi code,
ghi rõ trong tài liệu. Không migration (cột / giá trị CHECK cũ để nguyên, không dùng).

**Kiểm thử (local)**: giải trình với lý do "Ghi nhận không đúng" → "Đã giải trình"; 3 route cũ → 404; `/dem` không còn số chờ xem xét / đã gỡ;
giao diện Kho / GS / Kế toán / Admin / điện thoại chụp lại; typecheck 2 phía sạch. Production lúc làm không có ca nào ở trạng thái 'Cho xem
xet' / 'Da go the'.

## 2026-11-18 — QC chỉ thấy phiếu xuất của chính mình (v1.520)

- **Yêu cầu (nguyên văn):** "fix lại tài khoản QC đang nhìn thấy phiếu chờ nhận hàng và các phiếu khác của tất cả KTV"
- **Nguyên nhân:** `scopePxkNguoiNhanHang()` (`lib/scopeDatMua.ts`) xếp `vai_tro='QC'` vào nhóm không giới hạn (như TN/Kho/Kế toán) từ trước khi QC được đặt hàng như KTV (v1.451) → menu Phiếu xuất (Tổng phiếu, Chờ KTV nhận 99+…) hiện phiếu của mọi KTV.
- **Đã sửa:** bỏ QC khỏi nhóm không giới hạn → QC thuần chỉ thấy phiếu có người nhận hàng = chính mình (danh sách, số đếm menu, Ctrl+K, nhận thiếu). Chi tiết phiếu vẫn mở được khi phiếu chứa đơn QC xem được (quy tắc v1.443). Tài khoản QC kiêm TN/Kho/Kế toán/Mua hàng/Admin giữ quyền theo vai trò kia. Phạm vi ĐƠN của QC (đơn trả hàng chờ QC xác nhận) không đổi.
- **Kiểm thử:** typecheck backend 0 lỗi. Chưa xem bằng mắt trên giao diện.

## 2026-11-18 — "KH đã chuyển khoản về công ty" không cần xuất hóa đơn, tính giá niêm yết (v1.521)

- **Yêu cầu (nguyên văn):** "đặt hàng cần chuyển tiền, cho phép tích chọn KH chuyển tiền kể cả không xuất hóa đơn => kiểm tra các rủi ro có thể => phân tích"; sau phân tích chốt giá: "Giá niêm yết".
- **Đã làm:**
  - Bỏ điều kiện phải chọn hình thức hóa đơn: form (`duocTichKhChuyenKhoan`), tạo đơn (`KH_CHUYEN_KHOAN_CAN_HOA_DON`), sửa đơn (không còn chặn bỏ hóa đơn). Vẫn chỉ đơn mua / TRỪ CÔNG NỢ không đối tác.
  - Giá: đơn tích ô này tính giá niêm yết, nhãn `KHONG_CK`, lý do `kh_chuyen_khoan` (`tinhToanPxk`), không dùng giá dự phòng; form tạo đơn (`giaUocTinhDong`), chip "KH chuyển khoản · giá niêm yết" và giải thích ở `CoSoChietKhau.tsx` theo cùng quy tắc. Áp cả "HĐ - Xuất cho trạm" (trước được chiết khấu).
  - Đổi tên hiển thị quỹ "Quỹ xuất hóa đơn do KH chuyển" / tab "Quỹ KH chuyển (HĐ)" → "Quỹ KH chuyển khoản" (khoá `khhd:` giữ nguyên); thêm bản dịch EN/ID.
- **Rủi ro đã xem:** tách quỹ / phiếu / trigger không phụ thuộc hóa đơn; tổng ngày chiết khấu không đổi; MISA vẫn ghi khách là KTV (Kế toán nhận biết qua nhãn "KH chuyển khoản" trên phiếu); quỹ KH dư thì Kế toán "Hoàn tiền cho KH".
- **Kiểm thử:** typecheck backend + frontend 0 lỗi. D1 production (chỉ đọc): 8 đơn đang tích ô này, 0 đơn "HĐ - Xuất cho trạm" → không đơn cũ nào đổi giá. Chưa bấm thử trên giao diện.

## 2026-11-18 — Form tạo đơn sửa chữa: ẩn ô "KH chuyển khoản", ưu tiên 3 loại sửa chữa (v1.522)

- **Yêu cầu (nguyên văn):** "1. KTV sủa chữa không hiện tích 2. Ưu tiên hiện 3 lựa chọn phân loại đơn sửa chữa cho nv sửa chữa"
- **Đã làm:**
  - Ô "Khách hàng đã chuyển khoản về công ty" ẩn hẳn với đơn sửa chữa (CÔNG NỢ SỬA CHỮA / HỖ TRỢ SỬA CHỮA 0 ĐỒNG / MUA HÀNG SỬA CHỮA) — `KhChuyenKhoan.tsx`; server cũng chặn cờ này với đơn sửa chữa (`KH_CHUYEN_KHOAN_CHI_DON_MUA`).
  - Người nhận là NV sửa chữa: hàng nút chọn nhanh loại đề xuất đưa cả 3 loại sửa chữa lên đầu (`ldeNhanh` ở `helpers.ts`), trước chỉ có CÔNG NỢ SỬA CHỮA, 2 loại kia nằm trong "Loại khác".
- **Kiểm thử:** typecheck backend + frontend 0 lỗi. Chưa bấm thử trên giao diện.

## 2026-11-18 — Sửa lại v1.522: không ẩn ô "KH chuyển khoản" với đơn sửa chữa (v1.523)

- **Yêu cầu (nguyên văn):** "sai ý tôi rồi, ý tôi là sao nó không hiện" — người dùng hỏi vì sao ô không tích được, không phải muốn ẩn.
- **Giải thích:** ô chỉ dành cho đơn cần chuyển tiền; ảnh đang chọn HỖ TRỢ SỬA CHỮA 0 ĐỒNG (0đ) nên ô mờ. MUA HÀNG SỬA CHỮA vẫn tích được.
- **Đã làm:** gỡ phần ẩn ô + chặn server của v1.522 (giữ ưu tiên 3 loại sửa chữa). Câu dưới ô khi bị mờ ghi rõ "Loại đề xuất đang chọn không cần chuyển tiền nên không tích được — chỉ áp dụng cho đơn cần chuyển tiền (Mua hàng, Mua hàng sửa chữa, Trừ công nợ)" (+ EN/ID).
- **Kiểm thử:** typecheck backend + frontend 0 lỗi. Chưa bấm thử trên giao diện.

## 2026-11-18 — Hàng trả tự hủy chờ Kho 10 ngày, "Tồn CEO", API danh sách Tồn CEO (v1.524, migration 0127)

**Yêu cầu (nguyên văn):** "1. bước chờ kho (trả hàng) => đơn quá hạn 10 ngày cho vào danh sách hủy bỏ (do KTV không gửi hàng). không đếm
trong danh sách cần xử lý nữa. vẫn có thể vào danh sách đơn tự hủy để tìm nếu sau này hàng về muộn. (chia tab đơn đang chờ, đơn tự hủy)
2. Đơn sau mốc hạn giải trình mà không giải trình sẽ chuyển sang trạng thái tồn CEO sau khi hết Hạn giải trình (giờ)) 3. Danh sách các đơn
bị lỗi tồn CEO sẽ bắn API sang cho đối tác. tương tự như cách app DVBH đang bắn đơn tồn CEO sang app vi phạm của đối tác (bên ngoài)"

**Đã làm:**
- `traHangTuHuySql()` (`lib/hanLyDoCham.ts`): đơn trả hàng "Cho kho xac nhan" quá 10 ngày từ lúc vào bước = tự hủy, TÍNH LÚC ĐỌC (không đổi trạng thái → hàng
  về muộn Kho xác nhận bình thường). Loại khỏi: lọc "Cho kho xac nhan", `__CHO_XAC_NHAN__`, `__OPEN__`/còn tồn (`donConTonSql`), số đếm menu, badge
  `choKhoTraHang`, Trang chủ (đang tồn / toàn hệ thống), `/loai-don-counts`. Sentinel mới `__TU_HUY_KHO__` + cột `tu_huy_qua_han`. FE: Hàng trả › Chờ Kho có 2 tab
  "Đơn đang chờ" / "Đơn tự hủy (quá 10 ngày)", badge "Tự hủy — quá 10 ngày".
- Vi phạm: `Gan the` → `Ton CEO` (migration 0127 dựng lại bảng `vi_pham`, đổi dữ liệu cũ), nhãn / thông báo "Tồn CEO". API `/v1/vi-pham` vẫn nhận lọc `Gan the`,
  thêm `ton_ceo`, `ton_ceo_luc`.
- `GET /api/partner/v1/danh-sach-ton?loai=ton-ceo` cùng hình dạng API `danh-sach-ton?loai=canh-bao-ceo` của DVBH (DVBH cũng để đối tác KÉO, không đẩy) — tài liệu §4.19.

**Kiểm thử (Worker + D1 local):** đơn chờ Kho 11 ngày → chỉ ở `__TU_HUY_KHO__`, đơn 3 ngày ở "Chờ kho" (counts 1/1, `choKhoTraHang` = 1); quét vi phạm →
ca hết hạn giải trình thành `Ton CEO`, API danh sách Tồn CEO trả đúng, `trang_thai=Gan the` vẫn ra; giao diện 2 tab xem bằng mắt.

**Còn lại:** app vi phạm phía đối tác cần thêm bước kéo API mới. Ca vi phạm bước "Kho xác nhận (trả hàng)" của đơn tự hủy vẫn giữ như cũ.

## 2026-11-18 — Con trỏ cho API danh sách Tồn CEO (v1.525)

**Yêu cầu (nguyên văn):** "để tránh việc ca vi phạm cấp CEO bị đối tác kéo đi kéo lại mỗi ngày, có giải pháp nào để trách 1 ca bị kéo lại liên tục khoonng?" → chọn "Thêm con trỏ".

**Đã làm:** `GET /api/partner/v1/danh-sach-ton?loai=ton-ceo` nhận `cap_nhat_tu` (+ `after_id`, `limit` ≤ 500): chỉ trả ca có `cap_nhat_luc` sau mốc, thứ tự `cap_nhat_luc, id`, luôn trả
`next` (không có ca mới → giữ con trỏ cũ). Không gửi con trỏ = như cũ (theo ngày). Tài liệu đối tác §4.19 bản 2.2.

**Kiểm thử (Worker + D1 local, 3 ca Tồn CEO):** trang 2 ca + `con_nua` → trang sau ra ca còn lại; gọi lại với `next` cuối → rỗng, con trỏ giữ nguyên; giả lập đơn rời bước → chỉ ca đó tới lại 1 lần (`con_ton: false`);
con trỏ sai dạng → `INVALID_CAP_NHAT_TU`; không con trỏ → như cũ.

## 2026-11-18 — Không tính Tồn CEO cho Kho với đơn trả hàng tự hủy (v1.526)

**Yêu cầu:** sau khi báo 41 ca Tồn CEO ở bước "Kho xác nhận (trả hàng)" phần lớn do KTV chưa gửi hàng, chủ hệ thống chọn "Có, loại trừ".

**Đã làm:** `quetViPham` (`lib/viPham.ts`), trước bước chuyển Tồn CEO: ca `th_kho` còn đang chờ của đơn tự hủy (`traHangTuHuySql`, chờ Kho > 10 ngày) → "Da giai trinh",
tự động, lý do `LY_DO_TU_HUY_TRA_HANG`, bỏ `gan_the_luc`; cả ca đã Tồn CEO. `ket_thuc_luc` giữ NULL — hàng về muộn Kho xác nhận thì vẫn ghi lúc rời bước. Tài liệu API 2.3.

**Kiểm thử (Worker + D1 local):** đơn chờ Kho 11 ngày — 2 ca (1 Tồn CEO, 1 chờ giải trình) → "Đã giải trình" kèm lý do, rời danh sách Tồn CEO API; đơn 3 ngày giữ nguyên; quét lại không đổi.

**Lưu ý:** từ khoảng ngày 2 (hết SLA 24h + giải trình 24h) tới ngày 10 ca vẫn là Tồn CEO, tới ngày 10 tự gỡ. 41 ca hiện tại trên production chưa ca nào quá 10 ngày.


## 2026-11-19 — SLA tính theo giờ làm việc (v1.527, migration 0128)

**Yêu cầu (nguyên văn):** "các logic quá hạn SLA trên toàn bộ hệ thống từ 24h =>8h, 48h => 16h làm việc (loại trừ 8h chủ nhật và 4h chiều thứ 7)."

**Đã làm:**
- `backend/src/lib/gioLamViec.ts`: giờ làm việc T2–T6 08:00–12:00 + 13:00–17:00, T7 08:00–12:00, CN nghỉ (44h/tuần); hàm cộng giờ làm việc + đếm giờ làm việc giữa 2 mốc.
- Hạn "Lý do chậm" của TN (đơn + chặn gửi kế toán) và hạn 4 giai đoạn trả hàng: 24h lịch (dời qua T7/CN) → 8 giờ làm việc.
- Quá hạn & vi phạm: hạn SLA + hạn giải trình theo giờ làm việc; migration 0128 đổi `sla_buoc` 24 → 8, 48 → 16; "trễ X giờ" theo giờ làm việc; nhắc sắp hết hạn giải trình khi còn ≤ 2 giờ làm việc; cột cấu hình "Tính cuối tuần" đổi thành "Giờ lịch 24/7".
- Nhãn giao diện "quá hạn 24h" → "quá hạn 8h làm việc" (+ bản dịch EN/ID), mục Luồng & logic hệ thống, tài liệu API đối tác, TONG_HOP_LOGIC, Yêu cầu tổng hợp.

**Kiểm thử:** typecheck backend + frontend 0 lỗi; chạy hàm trên node: T2 09:00 + 8h → T3 09:00; T6 14:00 + 8h → T2 09:00; T7 10:00 + 8h → T2 15:00; CN 10:00 + 8h → T2 17:00; T6 09:00 + 16h → T2 14:00; T2 12:30 + 8h → T3 12:00; giờ làm việc T6 17:00 → T2 09:00 = 5h. Chưa xem giao diện.

**Lưu ý / còn dở:** chưa trừ ngày lễ; giờ nghỉ trưa chọn 12:00–13:00 (đổi ở `CA_LAM_VIEC`). Hạn ngắn hơn ~3 lần → lần quét đầu sau khi deploy sẽ ghi nhận thêm nhiều ca quá hạn + gửi thông báo giải trình cho bộ phận.
- Bổ sung cùng ngày (migration 0129, chủ hệ thống chốt "Đổi sang 40h"): bước "Kho xác nhận trả hàng" trên production đang đặt 120 giờ → 40 giờ làm việc (sau 0128 số 120 bị hiểu là 120 giờ làm việc ~2,7 tuần). Production sau 0128: hạn giải trình 48 → 16, "Mua hàng đặt hàng" 24 → 8, "QC trả hàng" → 16.

## 2026-11-19 — Đổi sang LK tương đương bỏ giá chốt của mã cũ (v1.528)

**Yêu cầu (nguyên văn):** "check giúp tôi logic này tại sao đơn này mua dữ trữ mà đến kế toán giá lại không đúng" → đồng ý hướng sửa ("ok").

**Nguyên nhân:** DDH-007748 (MUA DỰ TRỮ, phiếu PMH-002733) đặt mã 2003030346, TN nhập tay giá chốt 425.000 (= giá dự phòng mã cũ).
Kho đổi sang mã tương đương 2003030291 (giá dự phòng 515.000) — lệnh đổi mã chỉ sửa mã / tên / giá bán, giữ `gia_chot` → phiếu tính
425.000 × 2 = 850.000 thay vì 1.030.000 (thiếu 180.000). Nhãn "Giá dự phòng (trong hạn mức)" che mất việc đang dùng giá chốt tay.

**Đã làm:**
- `applyThieuLkLog` (`datMuaLinhKien.ts`): đổi LK tương đương → `gia_chot = NULL` trong cùng lệnh đổi mã, log ticket ghi "bỏ giá chốt …đ của mã cũ".
- `PxkDongDonHangTable.tsx`: cột Loại chiết khấu có nhãn chấm "Giá chốt tay" (rê chuột xem số) khi dòng đang áp giá chốt.

**Chưa làm:** dữ liệu PMH-002733 giữ nguyên (phiếu đã "Đã chốt xong đơn xuất", có mã MISA) — muốn thu đủ thì Kế toán đẩy lùi phiếu rồi sửa giá.
Dòng DDH-007749 cùng phiếu có giá chốt tay 320.000 < giá dự phòng 390.000 — do người nhập, không phải lỗi hệ thống.

**Kiểm thử:** typecheck backend + frontend 0 lỗi. Chưa chạy thử thao tác đổi mã trên giao diện.

## 2026-11-19 — Popup nhắc giải trình khi mở app (v1.529)

**Yêu cầu (nguyên văn):** "Hệ thống tự quét mỗi giờ. Ca quá hạn sẽ báo đích danh người phải giải trình, và nhắc lại khi còn 6 giờ là hết hạn giải trình. đẩy qua thông báo, khi mở sẽ hiện popup nhắc nhở."

**Đã làm:** quét mỗi giờ + báo đích danh + nhắc sắp hết hạn + đẩy chuông/push đã có từ v1.518 (ngưỡng nhắc đang là 2 giờ làm việc từ v1.527, tương đương 6 giờ lịch cũ — không đổi). Thêm `frontend/src/modules/viPham/NhacGiaiTrinhPopup.tsx` gắn ở `App.tsx`: nhân viên văn phòng mở app mà còn ca "Chờ giải trình" có tên mình (`GET /vi-pham?tab=can_toi`, hỏi lại 5 phút / khi quay lại tab) → popup: tổng số ca, số ca sắp hết hạn (khung đỏ), tối đa 20 ca kèm hạn + nút "Giải trình" (mở hộp giải trình có sẵn), nút "Mở danh sách cần giải trình". "Để sau" / ✕ = ẩn trong phiên (sessionStorage) — mở app lại, có ca mới hoặc ca chuyển sang sắp hết hạn thì hiện lại. Không đổi backend.

**Kiểm thử:** typecheck frontend 0 lỗi, build sạch. Worker local + phiên ký tay tài khoản Kho test (46 ca chờ): popup hiện đúng số ca / 20 ca sắp hết hạn; "Để sau" rồi tải lại trang không hiện lại; xoá phiên → hiện lại; "Mở danh sách" mở menu "Quá hạn & vi phạm" tab "Cần tôi giải trình". Chưa thử trên điện thoại.

## 2026-11-19 — Ngưỡng nhắc sắp hết hạn giải trình: 6 giờ làm việc (v1.530)

**Yêu cầu (nguyên văn):** "Đổi sang 6 giờ"

**Đã làm:** `GIO_NHAC` (`backend/src/lib/viPham.ts`) 2 → 6 giờ làm việc: ca còn ≤ 6 giờ làm việc là hết hạn giải trình được nhắc 1 lần (chuông + đẩy). Hạn giải trình mặc định 8 giờ làm việc nên lời nhắc tới khoảng 2 giờ làm việc sau khi ghi nhận ca. Popup khi mở app coi ca là "sắp hết hạn" khi đã được nhắc (`nhac_luc`) hoặc còn ≤ 6 giờ lịch.

**Kiểm thử:** typecheck backend + frontend 0 lỗi. Ca đã được nhắc trước đây không nhắc lại (mỗi ca nhắc 1 lần).

## 2026-11-19 — Quá hạn & vi phạm: Tác nghiệp không còn là người phải giải trình (v1.531, migration 0130)

**Yêu cầu (nguyên văn):** "các ca này đang bị đẩy sang cho vai trò tác nghiệp xử lý, nhưng hiện tại TN không còn tham gia nữa => kiểm tra lại logic" (ảnh màn "Cần tôi giải trình": 7 ca Kho + 1 ca "Duyệt đơn (Tác nghiệp)").

**Nguyên nhân:** (1) 1 tài khoản Tác nghiệp có bật thêm cờ Kho (để thao tác hộ) nên được tính là người của bộ phận Kho → nhận mọi ca Kho miền Nam (56 ca Chờ giải trình / Tồn CEO). (2) Bước "Chờ TN duyệt" / "Chờ TN duyệt tổng" (trả hàng) vẫn giao người có cờ Tác nghiệp, chỉ chuyển Kế toán khi không còn TN nào.

**Đã sửa:** `nguoiPhuTrach()` (`lib/viPham.ts`): bộ phận `tn` → Kế toán; người có cờ Tác nghiệp mà không phải Kế toán bị loại khỏi Kho / Mua hàng / QC / TBP / GS (loại xong không còn ai thì giữ danh sách cũ). Tên bước / bộ phận: "Duyệt đơn (Kế toán thay TN)", "Duyệt tổng trả hàng (Kế toán thay TN)", "Kế toán (thay Tác nghiệp)". Migration `0130` sửa 1 lần các ca đang mở. Tài liệu hướng dẫn HTML sửa 2 dòng bảng bước.

**Kiểm thử:** typecheck 0 lỗi; migration chạy trên D1 local (ca TN → Kế toán test); xem trước trên D1 thật bằng SELECT chỉ đọc: 56 ca Kho bỏ đúng tài khoản Tác nghiệp, các bộ phận khác giữ nguyên.

## 2026-11-19 — Cột "Công nợ hiện tại" ở Danh sách KTV (v1.532)

**Yêu cầu (nguyên văn):** "Danh sách KTV không thấy hiện cột công nợ hiện tại, chỉ thấy cột trần công nợ".

**Đã làm:** `GET /settings/ktv-lien-he?cong_no=1` kèm `cong_no_hien_tai` / `cong_no_danh_gia` tính bằng CHÍNH `docCongNoTongHop()` của menu Công nợ (chỉ khi người xem không phải KTV thuần — KTV không xem được công nợ người khác). Cột "Công nợ hiện tại" ngay sau "Trần công nợ": đỏ khi vượt trần, cam khi cảnh báo, "—" khi KTV không có tồn kho trong file MISA gần nhất.

**Câu hỏi kèm theo (nguyên văn):** "tại sao logic vượt trần này hiện thị số lại lệch thế? công nợ bên dưới ghi 6tr bên trên lại ghi 9tr" (đơn DDH-007559). Dòng "Lý do" là log lúc tạo đơn 14/11 12:18 (công nợ chốt khi đó 9.395.900đ); dòng "công nợ hiện tại" tính lúc xem (6.091.300đ) — Kế toán import file tồn kho MISA mới lúc 19/11 09:02 nên công nợ thực tế đổi. Không sửa code phần này.

**Kiểm thử:** typecheck backend + frontend 0 lỗi. Chưa xem cột mới bằng mắt trên giao diện.

## 2026-11-19 — Tự xét lại đơn "Chờ GS duyệt" khi công nợ giảm (v1.533)

**Yêu cầu (nguyên văn):** "Có, làm luôn" — trả lời câu hỏi "Có cho hệ thống tự xét lại đơn "Chờ GS duyệt" khi công nợ giảm không?" (đơn DDH-007559: lúc tạo 9.395.900 + 1.221.000 > trần 10tr; sau import MISA 19/11 công nợ còn 6.091.300 nhưng đơn vẫn chờ GS).

**Đã làm:** `xetLaiDonChoGsDuyet()` ở `lib/tuDongDuyet.ts` (quy tắc ở CLAUDE.md). Gọi sau lô cuối import tồn kho MISA và mỗi giờ (cron).

**Kiểm thử:** typecheck backend 0 lỗi. D1 local (route thử tạm, đã gỡ): đơn hết vượt trần → "TN da duyet" + log tự động đủ số liệu; đơn vẫn vượt giữ "Cho GS duyet"; gọi lần 2 không làm gì. Xem trước trên D1 thật (chỉ đọc): 3 đơn chờ GS vì vượt trần — chỉ DDH-007559 qua (2 đơn còn lại: KTV chưa đặt trần; công nợ 15,7tr > trần 6,8tr). Cron đầu giờ sau deploy sẽ chuyển đơn này.

## 2026-11-20 — Thông báo chuông tự xoá sau 10 ngày (v1.534)

**Yêu cầu (nguyên văn):** "1. khi ktv vào app, hiện tại có hiện 1 popup nhắc nhở các đơn tồn cần xử lý không? ví dụ 2 phiếu đang chờ bạn chuyển tiền => click vào để xem... 2. thêm nguyên tắc các thông báo sau 10 ngày tự clear để giảm tải áp lực cho hệ thống lưu trữ"

**Trả lời (1):** chưa có — KTV chỉ có popup "Chuyển tiền bị từ chối" và số "Cần làm" ở Trang chủ / menu; không có popup tổng hợp việc tồn khi mở app. Chưa làm, chờ chủ hệ thống chốt.

**Đã làm (2):** cron 0h VN xoá hẳn thông báo chuông (`thong_bao_ktv`) quá 10 ngày (`lib/donThongBao.ts` `xoaThongBaoCu`, lô 5.000 dòng), thay quy tắc cũ "chưa đọc quá 30 ngày → đánh dấu đã đọc". D1 thật lúc làm: 149.555 dòng, 117.411 dòng quá 10 ngày (sẽ xoá ở lần chạy 0h đầu tiên); 82.544 dòng chưa đọc. Ảnh hưởng: thẻ "Đơn bị từ chối" chỉ còn đếm đơn bị từ chối trong 10 ngày.

**Kiểm thử:** typecheck backend 0 lỗi. Chưa chạy lần xoá thật (cron 0h VN).

## 2026-11-20 — Popup "Việc bạn cần xử lý" khi KTV mở app (v1.535)

**Yêu cầu (nguyên văn):** "Có, làm luôn" — trả lời câu hỏi làm popup "việc bạn cần xử lý" cho KTV khi mở app (yêu cầu gốc: "khi ktv vào app, hiện tại có hiện 1 popup nhắc nhở các đơn tồn cần xử lý không? ví dụ 2 phiếu đang chờ bạn chuyển tiền => click vào để xem...").

**Đã làm:** `frontend/src/modules/datMuaLinhKien/NhacViecPopup.tsx` gắn ở `App.tsx`. Nguồn số = chung với ô "Cần làm" ở Trang chủ + số menu (`/notifications/count`, `danhSachViecCanLam`), thêm "Đơn của bạn bị từ chối", bỏ "Đơn của tôi đang chờ duyệt"; lời riêng KTV ("Phiếu chờ bạn chuyển tiền", "Phiếu chờ bạn xác nhận đã nhận hàng"). Chỉ KTV / Vệ tinh / NV sửa chữa thuần. Bấm 1 mục → mở đúng danh sách (prop mới `externalJump` của `DatMuaLinhKienModule`). "Để sau" ẩn tới lần mở app sau hoặc khi 1 việc tăng số. Bổ sung bản dịch EN / ID cho câu mới của popup này và popup nhắc giải trình (v1.529).

**Kiểm thử:** typecheck frontend 0 lỗi, build sạch. Worker local + phiên ký tay KTV có 2 phiếu chờ chuyển tiền: popup hiện "2 · Phiếu chờ bạn chuyển tiền"; bấm → mở Phiếu xuất › Chờ chuyển tiền lọc theo KTV, đủ 2 phiếu. Chưa thử trên điện thoại.

## 2026-11-20 — Cột "Tiền cần chuyển" ở danh sách Phiếu xuất ghi rõ đã đủ / còn thiếu (v1.536)
- **Yêu cầu:** "ktv báo thiếu hàng, kho xác nhận sẽ gửi bù, kế toán vào xác nhận nhưng đơn lại bị đẩy lại chờ tạo xuất là sao nhỉ" → sau khi giải thích: "Có, sửa luôn".
- **Kiểm tra (D1 production, chỉ đọc):** NTH-000004 "Da gui bu" đúng luồng — Kế toán xác nhận tạo phiếu gửi bù PMH-002814 ("Dang tao phieu"), 3 đơn gửi bù DDH-008219/8220/8221 mang 818.100đ từ PMH-002263; phiếu mới tổng 818.100 / đã trả 818.100, chuyển tiền "Kế toán đã duyệt". Không phải lỗi; cột "Tiền cần chuyển" hiện TỔNG phiếu nên dễ hiểu nhầm là KTV còn phải chuyển.
- **Đã làm:** `PhieuXuatKhoTab.tsx` cột "Tiền cần chuyển" thêm nhãn "✓ đã đủ" (đã trả ≥ tổng) / "còn X" (đã trả một phần), tooltip tổng · đã trả · còn phải chuyển; i18n en/id. Không đổi backend.
- **Kiểm thử:** typecheck frontend 0 lỗi. Chưa xem bằng mắt trên giao diện.

## 2026-11-20 — Kế toán chọn "Kho gửi bù ngoài hệ thống" khi cân đối nhận thiếu + hủy phiếu gửi bù PMH-002814 (v1.537, migration `0131`)
- **Yêu cầu:** "chỗ này thêm 1 lựa chọn cho kế toán là có tạo đơn xuất bù không. vì ở đơn này kế toán không cần phải tạo xuất lại, kho tự triển khai xuất ko cần tạo lại đơn. => thêm chức năng rồi hủy 3 đơn vừa tạo (vì thực tế không cần tạo đơn xuất bù - kho gửi ngoài)".
- **Đã làm:** `POST /nhan-thieu/:id/ke-toan` nhận `gui_bu_ngoai: true` (chỉ phương án gửi bù): không tạo đơn / phiếu gửi bù, không đổi SL thực xuất đơn gốc, tiền giữ ở phiếu gốc, ticket "Da gui bu" `pxk_gui_bu_id` NULL, log phiếu gốc + báo KTV. UI `NhanThieu.tsx` khung Kế toán có 2 lựa chọn (tạo phiếu gửi bù / Kho gửi ngoài hệ thống); ticket đã đóng kiểu này hiện "Kho gửi bù ngoài hệ thống".
- **Sửa dữ liệu (migration 0131):** NTH-000004 — hủy phiếu PMH-002814 ("Ke toan huy") + 3 đơn DDH-008219/8220/8221 ("Da huy"), trả 818.100đ về PMH-002263 (tổng + đã trả), SL thực xuất DDH-006772/006773/006774 về như cũ, `pxk_gui_bu_id` NULL. Không có giao dịch quỹ / khoản chuyển tiền nào của PMH-002814 (đã kiểm production trước khi chạy). Mọi lệnh có điều kiện bảo vệ.
- **Kiểm thử:** typecheck backend + frontend 0 lỗi; migration chạy local (không có dữ liệu thật → không đổi gì); điều kiện kiểm trên production trước khi chạy đều khớp. Chưa bấm thử lựa chọn mới trên giao diện.

## 2026-11-20 — Đẩy lại ticket TLK-001268 bị Kho từ chối nhầm (migration `0132`)
- **Yêu cầu:** "TLK-001268 bị kho hủy nhầm, đẩy lại cho tôi".
- **Hiện trạng (D1 production):** Kho từ chối (sai TT) 18/11 16:25 → ticket "Đã hủy bỏ", đơn DDH-007592 (2009010118 x2, MUA HÀNG, KTV giangtv.st-mn) tự hủy, 264.200đ hoàn về quỹ KTV. Đã quá 24h nên nút "↩ Đẩy lại ticket" không còn hiện. Quỹ còn đúng 264.200đ, không giao dịch nào sau đó; KTV không có phiếu mở.
- **Đã làm:** migration làm đúng các bước của `dayLaiThieuLk()`: ticket về "Chờ kho xử lý", đơn về "Chờ hàng", rút 264.200đ từ quỹ gắn lại vào đơn (`tien_da_tra`), ghi log đơn + ticket + sổ quỹ. Có điều kiện bảo vệ (log mới nhất của ticket + version đơn). Không gửi thông báo cho KTV.

## 2026-11-20 — Chọn tách / gộp phiếu đã đủ tiền khi tạo đơn + ô KH chuyển khoản khi sửa đơn + hủy phiếu trống (v1.538)
- **Yêu cầu:** "khi nhân viên đặt đơn, hiện tại đang tự động tác phiếu xuất nếu đơn có tiền với đơn chưa chuyển tiền đang bị tách đơn (check logic này) => nếu đang có logic tự tách như vậy => thêm lựa chọn cho người tạo (có muốn tách thành phiếu chờ chuyển/ phiếu đã có đủ tiền không - vì có ktv muốn được chuyển về trong cùng 1 lần)"; "2. khi tôi sửa đơn, thiếu nút tích kH đã thanh toán => fix lại"; "3. Đơn trống nhưng không có nút hủy bỏ vẫn hiện đơn trống".
- **Kiểm tra logic:** `bundleAutoApprovedIntoPxk` không bao giờ gộp đơn mới vào phiếu "Dang tao phieu" Kế toán đã duyệt tiền → luôn tạo phiếu mới chờ chuyển tiền (đúng như người dùng mô tả).
- **Đã làm:**
  - `POST /phieu-dat/kiem-tra` trả `phieu_da_du_tien` (phiếu đang tạo Kế toán đã duyệt tiền, cùng nhóm phiếu với dòng sẽ vào phiếu có tiền); `POST /phieu-dat` nhận `gop_phieu_da_du_tien` → `bundleAutoApprovedIntoPxk` opts `gopPhieuDaDuTien` (ưu tiên phiếu đã duyệt tiền, log "Người đặt chọn GỘP…", phiếu về "Chờ KTV chuyển" thì báo KTV). FE `GopPhieuDaDuTien.tsx` (desktop cột phải dưới "Tổng đơn", mobile trên thanh tạo đơn) — mặc định Tách; form kiểm tra gửi thêm hình thức hóa đơn + KH chuyển khoản.
  - PATCH `/don-hang/:id` nhận `kh_chuyen_khoan`: chặn `KH_CHUYEN_KHOAN_KHONG_DOI_DUOC` khi đơn giữ tiền / phiếu đã có tiền / đã gửi Kế toán; phiếu "Dang tao phieu" chưa tiền → gỡ đơn trước khi ghi rồi gom lại. Form sửa đơn (`DonCuaToiTab.tsx`) có ô `KhChuyenKhoanCheck` dưới "Yêu cầu hóa đơn".
  - Phiếu trống: nút "🗑 Hủy phiếu trống" trong chi tiết phiếu (văn phòng / người nhận / người tạo; `/huy-neu-trong` mở thêm Kho + người nhận + người tạo); cron mỗi giờ `huyMoiPhieuTrongCu` hủy phiếu trống im lặng ≥ 30 phút; danh sách "tất cả" ẩn phiếu đã hủy không còn đơn. Phiếu PMH-002819 trong ảnh thực ra ĐÃ tự hủy (10:52, đổi hình thức hóa đơn đơn cuối) — chỉ là vẫn hiện trong danh sách.
- **Kiểm thử (Worker + D1 local, bản sao dữ liệu demo):** kiểm tra trả PMH-000030; tạo đơn mặc định → phiếu mới PMH-000039; chọn gộp → vào PMH-000030, phiếu về "Chờ KTV chuyển" còn thiếu 450.000đ + log đúng; Admin bỏ tích KH đơn trong phiếu chưa tiền → sang phiếu quỹ KTV, phiếu cũ tự hủy và ẩn khỏi danh sách tất cả (lọc hủy vẫn thấy); đơn trong phiếu có tiền → 409 đúng mã; KTV hủy phiếu trống của mình → OK. Typecheck 2 phía 0 lỗi. Giao diện (ô chọn trên form, ô KH trong form sửa, nút hủy phiếu trống) CHƯA xem bằng mắt.


## 2026-11-20 — API linh kiện đã đặt theo mã case cho app Bảo hành đổi trả (v1.539)

- Yêu cầu (phía app Bảo hành đổi trả): "khi họ chọn 1 mã ID => ưu tiên hiện top danh sách các mã họ đã đặt hàng bên linh kiện app liên quan
  đến mã ID đó - chỉ tính mã chưa bị hủy hoặc từ chối".
- Đã làm: `GET /api/suachua-partner/lk-theo-case?case_id=` (X-Sync-Key) — khớp `dat_don_hang.ma_yeu_cau_su_co` (index sẵn) + `dat_don_case`,
  nhận SC / Sc / sc; bỏ `loai_don='tra_hang'` và 'TN tu choi' / 'Tu choi' / 'Da huy'; gom theo mã LK (SL thực xuất hoặc đề xuất), ≤50 dòng.
  Chỉ đọc, không có migration.
- Kiểm thử: typecheck sạch; câu truy vấn chạy trên D1 production (chỉ đọc): SC261012203 ra 6 linh kiện, 26 dòng đọc.

## 2026-11-20 — Ô "KH đã chuyển khoản" khi sửa đơn: đổi được cả khi phiếu đã có tiền (v1.539)
- **Yêu cầu:** "không tích được" (ảnh chi tiết DDH-008239: ô bị khoá "đơn / phiếu đã có tiền thanh toán — bỏ đơn khỏi phiếu trước").
- **Kiểm tra (D1 production, chỉ đọc):** lúc kiểm DDH-008239 đã không còn trong phiếu nào, không giữ tiền — v1.538 khoá khi phiếu chứa đơn đã có tiền nên phải bỏ đơn khỏi phiếu bằng tay.
- **Đã làm:** PATCH `/don-hang/:id` cho đổi cờ khi phiếu còn "Dang tao phieu" / "Cho ke toan" kể cả đã có tiền: gỡ đơn như đơn CHƯA thanh toán (`goDonKhoiPxk` không mang tiền → tổng giảm, thừa hoàn về quỹ cũ, phiếu hết đơn tự hủy + báo hoàn quỹ) rồi gom vào phiếu đúng quỹ. Chỉ chặn khi phiếu đã qua Kế toán chốt hoặc đơn mang tiền riêng (`tien_da_tra`). Form sửa đơn hiện cảnh báo "đổi quỹ tiền" khi đơn đang trong phiếu; i18n bổ sung cả 4 câu "Hủy phiếu trống" còn thiếu của v1.538.
- **Kiểm thử (Worker + D1 local):** bỏ tích KH đơn duy nhất của phiếu đã đủ 450.000đ → phiếu tự hủy, 450.000đ về Quỹ KH chuyển khoản, đơn sang phiếu quỹ KTV "Chờ KTV chuyển". Typecheck 2 phía 0 lỗi. Giao diện chưa xem bằng mắt.


## 2026-11-20 — Ô tìm Ctrl+K tìm ticket thiếu hàng bảo hành + đơn theo mã đơn BH (v1.540)

- **Yêu cầu (nguyên văn):** "các đơn đặt trên hệ thống app đổi trả đã tự động đẩy sang hệ thống app đặt linh kiện chưa? ví dụ như đơn này: SC2611120758" → rồi "công cụ tìm kiếm không tìm thấy".
- **Kiểm tra (D1 production, chỉ đọc):** case SC2611120758 / DH-006691-1 KHÔNG có đơn đặt hàng nào — bên app đổi trả mới "Báo thiếu hàng" (ticket THB-000181, Kho đã xác nhận hàng về), chưa tạo đề xuất linh kiện. Luồng đẩy đơn vẫn chạy (8 đơn `nguon_tao='doitra'`). Ctrl+K không ra vì `/dat-mua-lk/search` chưa tìm bảng `thieu_hang_bh`.
- **Đã làm:** `GET /dat-mua-lk/search` thêm ticket THB theo tiền tố mã ticket / `case_id` / `nguon_id` (cùng quyền xem với `routes/thieuHangBh.ts`) + đơn theo tiền tố `bh_don_vi_id`. FE: loại kết quả `thieu_hang_bh` (nhóm "Thiếu hàng bảo hành") → `XemThieuHangBh` (ThieuHangBh.tsx) mở chi tiết ticket ngay tại màn đang dùng.
- **Kiểm thử:** typecheck backend + frontend 0 lỗi; câu SQL chạy trên D1 production (chỉ đọc) ra THB-000181 với "SC2611120758" và "DH-006691". Chưa bấm thử trên giao diện.

## 2026-11-20 — Admin đẩy lại đơn / ticket không giới hạn 24h (v1.541)
- **Yêu cầu:** "thêm chức năng cho phép admin đẩy lại không giới hạn 24h" (sau vụ TLK-001268 phải đẩy lại bằng migration vì đã quá 24h).
- **Đã làm:** backend — `POST /dat-mua-lk/don-hang/:id/day-lai` và `POST /dat-mua-lk/thieu-lk/:id/day-lai` bỏ qua hạn 24h khi người bấm là Admin (`ticketDayLaiCuaDon(…, boQuaHan)`, `dayLaiTicketThieuLk(… opts.boQuaHan)`); mọi điều kiện khác giữ nguyên (đơn không do chính người tạo / nhận tự hủy, không còn trong phiếu khác, người nhận không bị tắt). Log đơn / ticket ghi thêm "(Admin đẩy lại khi đã quá 24h)". Frontend — `dayLaiDuoc(d, canTn, laAdmin)`: nút "↩ Đẩy lại" hiện cho Admin cả khi quá hạn (chi tiết đơn, danh sách đơn, Drawer ticket), dòng hạn đổi thành "Đã quá 24h — Admin vẫn đẩy lại được". TN / Kế toán / Kho vẫn 24h.
- **Kiểm thử:** typecheck backend + frontend 0 lỗi, build qua. Chưa bấm thử trên giao diện.

## 2026-11-20 — Giải trình vi phạm: mô tả lỗi + link tra cứu ticket thiếu hàng (v1.542)
- **Yêu cầu:** "có 1 việc liên quan đến giải trình vi phạm thiếu mô tả lỗi vi phạm là gì + thiếu tích hợp link dẫn đến vi phạm ví dụ đơn TLK nhưng lại không có nút click vào để tra cứu đơn thiếu LK".
- **Đã làm (chỉ frontend):** `modules/viPham/ViPhamUi.tsx` thêm `moTaLoi()` + khối `KhoiLoiViPham` ("Lỗi vi phạm": việc bộ phận phải làm ở bước — bảng `VIEC_BUOC` theo mã bước, khớp `BUOC_VI_PHAM` backend — + diễn biến: vào bước lúc nào, hạn SLA, xử lý lúc nào / bởi ai hoặc chưa xử lý, trễ bao lâu + dòng "Tra cứu" mã đơn / phiếu / ticket + LK) ở đầu hộp giải trình và chi tiết ca; cột "Lỗi vi phạm" ở danh sách (rê chuột xem đủ câu). `MaLienKet.tsx` thêm `MaTicketLink` (mở Drawer chi tiết ticket thiếu hàng tại chỗ) — mã TLK trong `MaDoiTuong` (bảng, popup nhắc giải trình, thanh cảnh báo) giờ bấm được. Bản dịch EN / ID.
- **Kiểm thử:** typecheck + build sạch. Worker + D1 local, ca mẫu `kho_thieu` ticket TLK-T9 (đã xoá sau khi thử): popup nhắc khi mở app hiện link TLK-T9; hộp giải trình hiện khối "Lỗi vi phạm" đúng câu; bấm TLK-T9 mở đúng chi tiết ticket; bảng "Quá hạn & vi phạm" có cột mới.

## 2026-11-20 — Kết quả Mua hàng (EO) theo ID case / ID đơn ở chi tiết đơn + ticket thiếu hàng (v1.543)
- **Yêu cầu:** "việc dở liên quan đến việc dựa vào ID case và ID đơn hàng để trả kết quả về bên app linh kiện".
- **Đã làm:** backend `lib/muaHangClient.ts` (`layKetQuaMuaHang` gọi app EO Mua hàng v0.108 `GET /api/partner/theo-id` qua Service Binding `MUAHANG_SERVICE`,
  secret `MUAHANG_DOC_API_KEY`; lỗi / chưa cấu hình → null) + `GET /api/dat-mua-lk/mua-hang-eo?don=|ticket=` (phạm vi xem như chi tiết đơn; gửi mã đơn,
  ticket của đơn, case của đơn, cặp `3TDO~mã LK` từ `thieu_lk.ma_eo_mua`). FE `KetQuaMuaHang.tsx`: trong "Thông tin để Kho đánh giá" của ticket thay ô
  "Chưa kết nối app EO mua hàng" bằng danh sách PO khớp; chi tiết đơn thêm khung "Mua hàng (EO)" (`MuaHangZone`). Bản dịch EN / ID.
- **Dữ liệu thật:** bên Mua hàng 852 dòng có ID đặt hàng (`DDH-…`, `TLK-00…` và mã cũ `TLK-<hex>` không còn bên app này), 882 dòng có ID CRM; 321 ticket bên này đã ghi mã EO.
- **Kiểm thử:** typecheck + build sạch; API Mua hàng thật trả đúng PO cho `DDH-008172`, `TLK-001254`, case `B1466610`, `T21306` (401 khi thiếu khoá).
  Chưa mở được giao diện app này với tài khoản thật để xem khung mới (cần đăng nhập).

## 2026-11-20 — Dữ liệu: chuyển ticket còn mở sang "Mua hàng đã đặt" theo PO bên app EO Mua hàng (không đổi code, không deploy)
- **Yêu cầu:** "chạy lại 1 lượt các đơn đặt hàng có mã LK-xxxx xem đơn nào trên app lk vẫn chưa chuyển trạng thái thì bắn sang".
- **Đối chiếu (D1 thật 2 app):** bên Mua hàng 423 dòng EO ghi mã `TLK-…` / `DDH-…` (268 dòng hiệu lực) ↔ 345 ticket bên này. 9 ticket còn mở
  (8 "Kho đã tiếp nhận", 1 "Kho đã cập nhật") dù Mua hàng đã có PO hiệu lực cùng mã LK, chưa ghi mã EO: TLK-000080, 000081 (3TDO-000742), 000122 (3TDO-000764),
  000186, 000227 (3TDO-000770), 000252, 000257, 000292 (3TDO-000780), 001222 (3TDO-000847). Không có ticket mở mà dòng EO đã hủy; 2 mã `DDH-…` bên Mua hàng không có bên này.
- **Đã làm:** theo đúng luồng ticket → ghi log "Chờ mua hàng" rồi "Mua hàng đã đặt" (ghi chú "EO 3TDO-… · Đồng bộ từ app EO Mua hàng … · Dự kiến có hàng …",
  người thực hiện = tài khoản quản trị bootstrap), ghi `ma_eo_mua` + ngày dự kiến của Mua hàng (2 ticket Mua hàng chưa có ngày dự kiến → giữ ngày Kho đã nhập),
  tăng version `dat_mua_lk`. Mỗi câu có điều kiện trạng thái mới nhất (chạy lại không ghi trùng). Đơn gốc giữ "Chờ hàng"; không gửi thông báo cho người tạo đơn.
- **Kiểm thử:** sau khi chạy, 9 ticket = "Mua hàng đã đặt" có mã EO, mỗi ticket 2 dòng log; đối chiếu lại toàn bộ còn 0 ticket mở có PO hiệu lực.


## 21/11/2026 — v1.544: API tra mã Lada cho app Bảo hành đổi trả

- Yêu cầu (phía app đổi trả): tạo đơn gửi bảo hành theo mã Lada, chung ô "Mã yêu cầu"; *"thông tin logic có thể xin bên app linh kiện - bên đó có truy vấn theo ID lada"*.
- Đã làm: `GET /api/suachua-partner/lada?id=` (X-Sync-Key) dùng lại `lookupLada` + `ladaPreview` + cache 10 phút như `/dat-mua-lk/kiem-tra-ma-lada`; trả `{found, preview, warning}`. `lk-theo-case` khớp thêm `dat_don_hang.ma_lada` (có index) để linh kiện đặt theo mã Lada cũng được ưu tiên bên app đổi trả.
- Kiểm thử: typecheck sạch; luồng đầu cuối thử phía app đổi trả bằng Worker giả (chưa gọi hệ Lada thật trước deploy).

## 2026-11-21 — Ngày dự kiến có hàng 01/01/1900: cho bỏ trống + chặn ngày vô lý + dọn dữ liệu (v1.545, migration `0133`)
- **Yêu cầu:** "fix lỗi 01/01/1900" (ảnh ticket TLK-001237 "Dự kiến có hàng 01/01/1900"). Chốt qua câu hỏi: ô ngày dự kiến khi Mua hàng "Đã đặt hàng" → **cho bỏ trống**; dữ liệu cũ: "mặc định giá trị 01/01/1900 thì để trống".
- **Nguyên nhân (D1 thật, chỉ đọc):** ô bắt buộc nhưng Mua hàng thường chưa biết ngày hàng về → điền 01/01/1900 cho qua; backend chỉ kiểm dạng YYYY-MM-DD. 136 ticket thiếu hàng + 20 ticket thiếu hàng bảo hành đang lưu 1900-01-01.
- **Đã làm:** `backend/src/lib/ngayDuKien.ts` (`chuanNgayDuKien` — 1900-xx-xx = trống; `loiNgayDuKien` — ngày thật, từ hôm nay giờ VN tới tối đa 365 ngày) gắn vào `applyThieuLkLog` (mọi bước có ngày: Kho tiếp nhận / cập nhật / Mua hàng đã đặt) và `routes/thieuHangBh.ts`; bỏ bắt buộc ngày ở "Mua hàng đã đặt" (cả 2 loại ticket), mã EO vẫn bắt buộc. FE `frontend/src/lib/ngayDuKien.ts` (bản sao): ô ngày có min/max, câu báo đỏ + khoá nút khi ngày sai, nhãn "Ngày dự kiến có hàng (bỏ trống nếu chưa rõ)"; câu lỗi mới ở `constants.ts` + `ThieuHangBh.tsx`; i18n EN/ID. `KetQuaMuaHang` hiện "—" nếu EO trả 1900.
- **Dữ liệu (migration 0133):** ngày 1900 → trống ở `thieu_lk` + `thieu_hang_bh` (đổi `ngay_cap_nhat` để app Sửa chữa bảo hành kéo lại); bỏ đoạn "Dự kiến có hàng 01/01/1900" trong ghi chú lịch sử ticket, log đơn gốc, thông báo chuông.
- **Kiểm thử:** typecheck 2 phía sạch; hàm kiểm tra ngày thử 8 trường hợp (trống, 1900, 30/02, quá khứ, hôm nay, +1 năm, quá 1 năm, sai dạng) đúng; migration chạy D1 local. Chưa bấm thử form trên giao diện.
- **Lưu ý:** phiên khác đang sửa dở `suachuaPartner.ts` (v1.544 tra mã Lada) — không nằm trong commit này; deploy từ worktree sạch của commit.

## 2026-11-21 — v1.546: Kế toán được bấm "⏳ Chuyển chờ hàng"
- **Yêu cầu:** "tại sao vai trò kế toán không có nút bấm chuyển sang thiếu hàng "Chờ hàng về" như admin?" → "Có, mở cho Kế toán".
- **Nguyên nhân:** nút Admin thấy là "⏳ Chuyển chờ hàng" của Mua hàng (chỉ Mua hàng + Admin). Nút "Chờ hàng" của Tác nghiệp (Kế toán làm thay) bị ẩn khi Kế toán đã duyệt tiền phiếu (`TN_DOI_TRONG_PXK_SQL`) — ví dụ đơn trong PMH-002831.
- **Đã làm:** `POST /dat-mua-lk/don-hang/:id/cho-hang` nhận thêm `la_ke_toan`; log ghi "Kế toán chuyển chờ hàng: …" (Mua hàng / Admin giữ "Mua hàng …"). FE `DonCuaToiTab.tsx` hiện nút cho Kế toán. Điều kiện đơn giữ nguyên (`MUA_HANG_CHO_HANG_DUOC_SQL`), tiền đã trả đi theo đơn, ticket mở ở "Chờ mua hàng".
- **Kiểm thử:** typecheck 2 phía sạch. Chưa bấm thử trên giao diện.

## 2026-11-21 — v1.547: Cho chọn lại loại đề xuất cấp LK sửa chữa + cảnh báo "Khác loại gợi ý" (migration `0134`, + app đổi trả v1.152)

- Yêu cầu nguyên văn: "sẽ cho ktv chọn lại, nhưng trên app đổi trả và app linh kiện, sẽ hiện cảnh báo rất rõ ràng cho các đơn vị, bộ phận liên
  quan biết linh kiện này đang được chọn loại đề xuất khác với đề xuất thực tế phải chọn. (vì trong thực tế, sp hết bảo hành nhưng lk bên trong
  sp có thể vẫn còn bảo hành)".
- Đã làm: `chuanBiPhieuDat` không còn ghi đè loại đề xuất theo đơn bảo hành; loại khác gợi ý → lưu `dat_don_hang.loai_goi_y` + `loai_goi_y_ly_do`,
  ghi thêm dòng cảnh báo vào log tạo đơn. FE: chip đỏ "⚠ Khác loại gợi ý" (danh sách đơn, header chi tiết đơn, dòng đơn trong phiếu), khối đỏ giải
  thích trong chi tiết đơn; cảnh báo ở form tạo đơn đổi câu ("hệ thống gợi ý … bạn đang chọn …", vẫn được giữ loại). `/suachua-partner/don-sc`
  trả 2 cột mới → app đổi trả hiện cảnh báo ở màn Cấp linh kiện, Linh kiện của tôi, chi tiết đơn BH, hộp xác nhận tiêu hao.
- Kiểm thử: typecheck backend + frontend 2 app 0 lỗi, khoá dịch đủ. Chưa bấm thử trên giao diện.


## 2026-11-21 — v1.548: Giải trình quá hạn thêm "Lỗi thuộc về" + ảnh bằng chứng (migration `0135`)

- Yêu cầu nguyên văn: "khi giải trình sẽ thêm lựa chọn: 1. Sau khi giải trình bắt lỗi: lỗi nội bộ, lỗi đối tác, lỗi của tôi, khác
  2. Bằng chứng của việc giải trình nếu không phải lỗi của bản thân".
- Đã làm: cột `vi_pham.phan_loai_loi` (`noi_bo` / `doi_tac` / `cua_toi` / `khac`) + `vi_pham.bang_chung` (JSON link ảnh Drive). `POST /vi-pham/:id/giai-trinh`
  bắt buộc `phan_loai_loi` (`THIEU_PHAN_LOAI_LOI`); khác "Lỗi của tôi" bắt buộc 1–5 ảnh bằng chứng (`THIEU_BANG_CHUNG`, chỉ nhận link Drive). Route tải ảnh
  `POST /vi-pham/:id/anh` (cùng quyền giải trình, hạn mức ảnh/ngày như mọi chỗ tải ảnh). Hộp giải trình (`ViPhamUi.tsx`): 1. Lý do chậm → 2. Lỗi thuộc về
  (4 nút) → 3. Ảnh bằng chứng (chỉ hiện khi không phải lỗi của mình) → nội dung; footer ghi còn thiếu gì. Chi tiết ca hiện nhãn lỗi + ảnh; danh sách thêm cột
  "Lỗi thuộc về" (lọc được, "📎N" = số ảnh). API đối tác `/v1/vi-pham` trả thêm `phan_loai_loi`, `ten_phan_loai_loi`, `bang_chung` (tài liệu 2.4).
  Ca đã giải trình trước đây / giải trình tự động: 2 cột để trống.
- Kiểm thử local (Worker + D1 local, tài khoản Kế toán thử): thiếu phân loại → 400, lỗi đối tác không ảnh / ảnh không phải link Drive → 400, có ảnh Drive → ghi
  đúng; giao diện: chọn "Lỗi đối tác" hiện mục ảnh bắt buộc, "Lỗi của tôi" ẩn mục ảnh, cột "Lỗi đối tác · 📎1" ở tab Đã giải trình. Chưa thử tải ảnh thật lên Drive.

## 2026-11-21 — v1.548: Hướng xử lý "Dịch vụ tính phí" → MUA HÀNG SỬA CHỮA (+ app đổi trả v1.154)

- Yêu cầu nguyên văn: "khi admin bh duyệt sẽ chọn loại hình thức tính phí => từ đó suy ra loại đề xuất luôn (song song với hạn bảo hành - ưu
  tiên cái này trước)".
- Đã làm: `loaiDeXuatTheoDonBh` (backend `pxkRecalculate.ts` + bản sao FE `helpers.ts`) đọc thêm `huong_xu_ly` từ API gợi ý app đổi trả
  (`donBhClient.ts`): "dich_vu_tinh_phi" → MUA HÀNG SỬA CHỮA trước khi xét trong / ngoài bảo hành. Ô chọn đơn BH hiện "Dịch vụ tính phí", cảnh báo
  khác loại + căn cứ gợi ý ghi rõ lý do, TT+Mail duyệt tự điền "Mua hàng sửa chữa (dịch vụ tính phí) …". Đơn đã tạo không đổi.
- Kiểm thử: typecheck 0 lỗi. Chưa bấm thử trên giao diện.

## 2026-11-21 — v1.549: Ô "Luôn có hàng" trong form Thêm / Sửa linh kiện

- Yêu cầu nguyên văn: "khi tạo lk thiếu lựa chọn này" (ảnh cột "Kiểm tra tồn kho — Luôn có hàng" ở Bảng giá).
- Đã làm: form Thêm / Sửa LK (`DanhMucLinhKienModule.tsx`) thêm ô "Luôn có hàng (không kiểm tra tồn kho)". Thêm mới → `POST /settings/linh-kien`
  nhận `khong_kiem_ton` (ghi kèm người + giờ bật). Sửa → đổi ô thì gọi chính `PATCH /linh-kien/:ma/khong-kiem-ton` (bật thì xét lại đơn Chờ hàng /
  Chờ thanh toán của mã như công tắc ở bảng).
- Kiểm thử: typecheck 0 lỗi; câu INSERT mới chạy đúng trên D1 local (dòng thử đã xoá). Chưa bấm thử form trên giao diện.

## 2026-11-21 — v1.550: Hàng trả — thêm bộ lọc ngày + lọc cột kiểu Excel

- Yêu cầu nguyên văn: "ở mục trả hàng thêm các bộ lọc và table thêm các filter dạng excel".
- Đã làm: backend `traHang.ts` tách `traHangListWhere()`, thêm lọc Từ/Đến ngày tạo, người nhận hàng, lọc + sắp xếp theo cột (`cf`/`cs`/`cd`, 10 cột) và API
  `GET /tra-hang/gia-tri-loc`. Frontend `TraHangTab.tsx`: nút phễu ở tiêu đề 9 cột bảng (chọn nhiều, loại trừ, tìm không dấu, sắp xếp A→Z / Z→A), ô Tháng / Từ
  ngày / Đến ngày, cụm "Lọc theo cột (như Excel)" trong bảng Bộ lọc (thêm cột "Phiếu xuất kho"), chip cột đang lọc + xoá nhanh. File "Tải danh sách chi tiết"
  theo đúng mọi bộ lọc.
- Kiểm thử: typecheck + build 0 lỗi. Worker local (D1 local, đăng nhập dev): 10 cột trả danh sách giá trị đúng; lọc chọn / loại trừ, sắp xếp SL, khoảng ngày,
  danh sách giá trị theo bộ lọc khác, file tải về, cột sai → 400 đều đúng. Đã xem giao diện: nút phễu ở tiêu đề, hộp lọc, bảng Bộ lọc.

## 2026-11-21 — v1.551: Báo cáo "Tốc độ xử lý" tính theo giờ làm việc

- Yêu cầu nguyên văn: "các tốc độ xử trong các báo cáo đã tính lại theo mốc 8h làm việc chưa?" → trả lời chưa → "Đổi sang giờ làm việc".
- Đã làm: `lib/slaMetrics.ts` `hoursBetween` dùng `gioLamViecGiua` (cùng khung giờ với SLA / vi phạm: T2–T6 8–12h + 13–17h, T7 8–12h, CN nghỉ) thay
  giờ lịch 24/7; đổi khoá cache báo cáo `tong-hop-v2` để mọi kỳ (cả kỳ cũ) tính lại; câu mô tả trên màn báo cáo ghi rõ "tính theo giờ làm việc".
- Kiểm thử: typecheck 0 lỗi; thử hàm với mốc thật: 16h T7 → 9h T2 = 1,0 giờ; 9h–15h30 = 5,5 giờ; 17h30 T6 → 8h30 T7 = 0,5 giờ. Chưa mở báo cáo trên production.

## 2026-11-21 — v1.552: Báo cáo Tốc độ xử lý thêm cột TB ngày làm việc

- Yêu cầu nguyên văn: "thêm cột TB ngày làm việc bên cạnh cột \"TB giờ\"".
- Đã làm: `BaoCaoTocDoXuLyModule.tsx` thêm cột "TB ngày làm việc" (= TB giờ làm việc ÷ 8, 1 chữ số thập phân) ngay sau "TB giờ xử lý" và "TB giờ (toàn hệ thống)"; file Excel thêm 2 cột tương ứng. Không đổi API.
- Kiểm thử: typecheck frontend 0 lỗi, build qua. Chưa xem bằng mắt trên production.

## 2026-11-21 — v1.553: Giải trình — lỗi "không xác định (THIEU_PHAN_LOAI_LOI)" + bỏ "Lỗi của tôi" / "Khác"

- Báo lỗi: ảnh hộp "Giải trình quá hạn — TLK-000781" báo "không xác định (mã: THIEU_PHAN_LOAI_LOI)". Nguyên nhân: tab mở từ trước v1.548 (hộp cũ không có ô "Lỗi thuộc về") gửi giải trình thiếu trường mới, server từ chối, giao diện cũ không biết mã lỗi.
- Yêu cầu thêm nguyên văn: "bỏ lựa chọn \"lỗi của tôi\" và \"khác\"".
- Đã làm: server trả kèm câu "đã có phiên bản mới, tải lại trang" (giao diện cũ hiện được); thanh nhắc "Ứng dụng đã có phiên bản mới — Tải lại" (`BanMoiBanner.tsx`, so file index.html mỗi 5 phút / khi quay lại tab); "Lỗi thuộc về" chỉ còn Lỗi nội bộ / Lỗi đối tác, ảnh bằng chứng tùy chọn — yêu cầu thêm "ảnh là tùy chọn, ko bắt buộc" (ca cũ giữ nhãn). Tài liệu API 2.5.
- Kiểm thử: typecheck backend + frontend, build. Chưa xem bằng mắt trên production.

## 2026-11-23 — v1.554: Đẩy ca quá hạn chờ giải trình lên App Nhiệm vụ eOffice

**Yêu cầu (nguyên văn):** "kiểm tra logic cửa app nhiệm vụ: đây các nhiệm vụ cần giải trình quá hạn chờ giải trình." → sau khi báo kết quả kiểm tra: "Làm luôn".

**Kiểm tra trước khi làm:** logic trong app đúng (ca hết hạn giải trình tự chuyển Tồn CEO; lúc kiểm có 3 ca "Chờ giải trình", 61 ca Tồn CEO, không ca nào thiếu người
phụ trách). Nhưng app CHƯA nối App Nhiệm vụ: không có code gọi cổng, Worker chưa có khoá, cổng giữ 0 người / 0 việc cho mã app `dat-linh-kien`.

**Đã làm:**
- `backend/src/lib/congNhiemVu.ts`: gom ca "Chờ giải trình" theo từng người phụ trách (Mã NS, chưa có thì email), gửi ảnh chụp đủ `toanBo` lên cổng
  `taskFeedNhan`; lưu kết quả lần gửi ở `app_settings` `cong_nhiem_vu_state` (bỏ qua khi danh sách không đổi).
- Gọi: cron mỗi giờ sau `quetViPham`, sau `POST /vi-pham/:id/giai-trinh`, sau "Quét ngay"; route Admin `GET /vi-pham/nhiem-vu`, `POST /vi-pham/nhiem-vu/day`.
- FE: khối "App Nhiệm vụ eOffice" ở tab Cấu hình SLA (trạng thái lần đẩy cuối + nút "Đẩy lên App Nhiệm vụ"); bản dịch EN/ID.
- Nạp secret `TASK_FEED_KEY` cho Worker (khoá app `dat-linh-kien` đã được cấp sẵn).

**Kiểm thử:** typecheck backend + frontend 0 lỗi; xem trước dữ liệu thật (chỉ đọc): 3 ca, 9 người (2 người chưa có Mã NS → gửi theo email). Kết quả gửi thật ghi
ở phần báo cáo phiên.

**Còn dở:** chưa đẩy các việc khác (đơn chờ duyệt, phiếu chờ Kế toán…) lên App Nhiệm vụ — chỉ ca giải trình theo yêu cầu.

## 2026-11-23 — v1.555: Tìm mã phiếu đã tự hủy (trống) ra được trong danh sách Phiếu xuất

**Yêu cầu (nguyên văn):** "phiếu này sao không tìm thấy" (ảnh chi tiết PMH-001702: Đã huỷ, Kế toán đã duyệt 940.100đ, không còn đơn).

**Tra dữ liệu thật (chỉ đọc):** PMH-001702 tự hủy 02/11 vì đơn duy nhất DDH-004773 kho MB2 hết hàng → đơn sang Chờ hàng, MANG THEO 940.100đ. 21/11 Mua hàng
hủy ticket TLK-000837 ("krf đã hủy đặt hàng") → đơn tự hủy, 940.100đ về quỹ KTV thanhhai78tk (`hoan_phieu`), cùng ngày 14:29 quỹ tự trả phiếu PMH-002891. Tiền
không mất. Phiếu không tìm thấy vì v1.538 ẩn phiếu "Ke toan huy" không còn đơn khỏi danh sách xem tất cả — kể cả khi gõ đúng mã.

**Đã sửa:** `pxkListWhere` (`phieuXuatKho.ts`) chỉ ẩn phiếu hủy trống khi KHÔNG gõ từ khóa tìm.

**Kiểm thử:** typecheck backend 0 lỗi. Chưa thử trên giao diện.


## 2026-11-24 — v1.556: Cửa sổ thông tin eOffice (popup Giám đốc) trên mọi app hệ DVBH

**Yêu cầu (nguyên văn):** "phân tích yêu cầu tạo popup trên tất cả các app người dùng của hệ thống dvbh của hệ thống máy chủ công ty gửi sang" → "làm luôn cho toàn bộ hệ thống app dvbh: đặt lk, đổi trả, ông thợ, vi phạm, tiếp nhận..." → "thêm cả muahang" → "cả ccdc". Tài liệu nguồn: "API Cửa sổ thông tin — dành cho app ngoài (ETX87)".

**Đã làm (app này là bản mẫu, chép y hệt sang các app khác):**
- `backend/src/lib/cuaSoThongTin.ts` + `GET /api/cua-so` (không cần đăng nhập): Worker gọi `csApi` eOffice bằng secret `CUA_SO_KHOA`, đệm 60 giây trong isolate (`kiemLaiSauGiay`), tải kèm tranh SVG (≤ 200KB, 1,5 giây). Lỗi / chậm / chưa đặt khoá → "không có cửa sổ".
- `frontend/src/components/CuaSoThongTin.tsx` (gắn ở `main.tsx`, ngoài App → hiện cả màn đăng nhập, phủ trên mọi popup khác): 4 bố cục kiểu Apple (`apTrang`, `dem`, `mauPhang`, `theSP`) + bố cục cũ (thẻ trắng); tranh đổi màu nét theo bố cục, hiện qua `data:` URL trong `<img>` (không chèn SVG vào DOM). Nút khoá `khoaNutGiay` giây, đếm "(3)…(1)"; Esc / nút Back chỉ đóng sau khi hết khoá. Hiện mỗi lần mở app và khi quay lại app sau khi ẩn ≥ 10 phút (không phải mỗi lần đổi tab — tránh làm phiền nhân viên văn phòng).

**Kiểm thử:** typecheck 2 phía 0 lỗi; chạy Worker local với khoá thật: `/api/cua-so` trả cửa sổ đang bật ("Nghỉ lễ vui vẻ.", `mauPhang`), popup hiện đúng trên máy tính + điện thoại (375px), nút đếm ngược rồi mở khoá, Esc đóng được sau khi hết khoá. Mới xem bằng mắt bố cục `mauPhang` (cửa sổ đang bật); 3 bố cục còn lại + bố cục cũ chưa có dữ liệu thật để xem.

**Còn dở:** mỗi app đang dùng CHUNG 1 mã khoá — nên xin Giám đốc tạo mã riêng từng app (eOffice › Quản trị › Cửa sổ thông tin › Kết nối app ngoài) rồi `wrangler secret put CUA_SO_KHOA` lại, để thu hồi được từng app.

## 2026-11-24 — Tách CLAUDE.md thành bản rút gọn + CLAUDE-full.md (không đổi code)

**Yêu cầu** (Trợ lý Mây nhắn theo lời Giám đốc): CLAUDE.md ~340 KB làm phiên Claude đám mây gần đầy bộ nhớ ngay khi mở → rút gọn dưới ~10 KB,
chi tiết chuyển sang tệp riêng. Anh Thái: *"tạo riêng 1 file claude.md rút gọn cho đối tác, 1 file claude-full.md để dành cho việc lưu chi tiết các công việc sau này.
sau này file claude.md lưu ngắn gọn còn file claude-full.md để lưu dữ liệu chi tiết rõ ràng"*.

**Đã làm**: `git mv CLAUDE.md CLAUDE-full.md` (giữ nguyên toàn bộ nội dung, thêm đầu đề giải thích); viết `CLAUDE.md` mới ~8,7 KB: hệ thống là gì, lệnh,
12 luật bắt buộc, bảng "nguồn sự thật duy nhất", vai trò, giao diện, danh mục tài liệu, mục nhận việc Trợ lý Mây (ba làn, lỗi máy chạy sai luật).
**Quy ước từ nay**: tính năng / quyết định mới ghi chi tiết vào `CLAUDE-full.md`; `CLAUDE.md` chỉ thêm khi là luật chung, giữ dưới 10 KB.

**Kiểm thử**: `wc -c` CLAUDE.md = 8.702 byte. Không đổi mã nguồn, không deploy.

## 2026-11-25 — v1.557: Chặn tạo tài khoản từ ETX khi đã khai báo vai trò + hiện vai trò văn phòng ở thẻ KTV

**Yêu cầu (nguyên văn):** "tài khoản này tôi chuyển sang giám sát mà bên ktv vẫn bị tồn lại là lỗi gì" → "1. thêm chặn nếu tk đã có khai báo gs hoặc ktv không cho tạo từ etx nữa
2. tài khoản đã có vai trò văn phòng thì hiện thị vai rõ vai trò nếu hiện trong đs ktv".

**Nguyên nhân:** thẻ "KTV hiện trường" liệt kê theo danh bạ mã KTV, không theo tài khoản. Chuyển sang văn phòng / Giám sát chỉ gỡ Gmail khỏi mã, danh bạ giữ
lại (mã NS-848 còn 4 dòng tồn kho MISA) → mã vẫn hiện như KTV. Nút "Tạo tài khoản" ở tab ETX nhân sự không kiểm vai trò → bấm sẽ gắn lại Gmail + bật cờ KTV.

**Đã làm:**
- `backend/src/lib/vaiTroVanPhong.ts` (mới): bộ mã vai trò văn phòng (vai_tro + 6 cờ văn phòng) — biểu thức SQL + hàm JS dùng chung.
- `taoTaiKhoanTuEtx`: chặn `DA_CO_VAI_TRO_VAN_PHONG` / `DA_LA_KTV`; `tuDongTaoKtvTuEtx` bỏ qua Gmail có vai trò văn phòng.
- GET `/etx-nhan-su` trả `tk_vai_tro_vp` → ẩn nút "Tạo tài khoản", nhãn "TK văn phòng: Giám sát".
- GET `/settings/ktv-lien-he` trả `vp_email` / `vp_vai_tro` (theo Email đăng nhập, chưa có thì theo Gmail danh bạ) → cột "Vai trò" thẻ KTV thêm nhãn "VP: Giám sát".

**Kiểm thử:** typecheck 2 phía 0 lỗi. Chạy biểu thức SQL trên D1 thật (chỉ đọc): 15 mã KTV ra vai trò văn phòng, gồm NS-848 → Giám sát, NS-3683 → Giám sát · View.
Chưa xem giao diện bằng trình duyệt (cần đăng nhập Google Admin).

**Còn dở:** mã NS-848 vẫn nằm trong danh bạ (giữ để không mất 4 dòng tồn kho MISA) — chưa làm tự tắt mã khi chuyển sang văn phòng.

## 2026-11-25 — v1.558: Chuyển sang văn phòng thì tự tắt mã KTV cũ

**Yêu cầu:** "Làm luôn" (việc còn dở của v1.557: chuyển tài khoản sang văn phòng / Giám sát thì tự tắt mã KTV cũ).

**Đã làm:**
- `POST /users/:email/chuyen-nhom-vai-tro` (van_phong): gỡ Gmail + `ngung_hoat_dong = 1` cho mã cũ, tính lại hash danh bạ.
- `PATCH /settings/ktv-lien-he/:ma/bat-tat`: bật/tắt được cả mã chưa gắn tài khoản (trước báo `CHUA_CO_TAI_KHOAN`).
- Gắn Gmail cho mã đang trống (form KTV / "Gắn mã KTV" / "Tạo tài khoản" ETX qua mã có sẵn) → mã tự bật lại.
- Thẻ KTV, cột "Tài khoản": mã chưa gắn tài khoản có công tắc + nhãn "Mã đã tắt".
- Dữ liệu: tắt 6 mã sót cùng kiểu (Gmail đã gỡ, người đó nay là tài khoản văn phòng): NS-848, NS-3683, NS-044, NS-1330, tuannv.gsmb, thienpt.bh
  (trước: cả 6 đang bật; bật lại được bằng công tắc).

**Kiểm thử:** typecheck 2 phía 0 lỗi, build xanh. Chưa xem giao diện bằng trình duyệt (cần đăng nhập Google Admin).

## 2026-11-25 — v1.559: Sửa lỗi đơn mất Mã MISA sau khi chuyển tài khoản sang văn phòng

**Yêu cầu (nguyên văn):** "kiểm tra đơn tạo của nhất tâm lại không ra thông tin mã misa => check bug".

**Nguyên nhân:** Mã MISA của đơn không lưu trên đơn mà tra theo người nhận hàng → mã KTV đang gắn Gmail đó. Sáng 25/11 tài khoản được
"Chuyển sang văn phòng" → Gmail bị gỡ khỏi mã NS-848 (Mã MISA TBP04) → 5 đơn của anh Nhất Tâm (3 đơn đang mở) mất Mã MISA. Cùng lỗi: NS-044
(NV0000015, 1 đơn đang mở).

**Đã sửa:** `POST /users/:email/chuyen-nhom-vai-tro` (van_phong) giữ liên kết mã có Mã MISA hoặc Gmail đã có đơn; chỉ gỡ + tắt mã chưa dùng.
Toast + hộp xác nhận ở thẻ KTV nói rõ. Dữ liệu: gắn lại NS-848 → nhattam8688@…, NS-044 → huonggiang20124@…, bật lại 2 mã (trước: chưa gắn, đã tắt).
4 mã còn lại tắt ở v1.558 không có Mã MISA / đơn → giữ nguyên.

**Kiểm thử:** typecheck 2 phía 0 lỗi; câu điều kiện chạy thử trên D1 thật (GS01 có Mã MISA → giữ liên kết).

## 2026-11-25 — v1.560: Quỹ dư không tự trừ phiếu đang chờ Kế toán (PMH-003000)

**Yêu cầu (nguyên văn):** "PMH-003000 đơn này kế toán báo lỗi quỹ dư nhưng không tự trừ tiền, kế toán duyệt phiếu chuyển về = 0 thì không duyệt được".

**Nguyên nhân:** KTV chuyển 1 lần 25tr, đính cùng sao kê cho PMH-002999 và PMH-003000. Kế toán duyệt PMH-002999 thực nhận 25tr → dư 17,6tr vào quỹ,
nhưng quỹ chỉ tự trừ phiếu "Chờ KTV chuyển" → PMH-003000 (đang "KTV đã chuyển") không được trừ. Kế toán từ chối ("trùng sao kê") → quỹ trừ đủ nhưng
phiếu bị giữ "Chờ KTV chuyển" cần chuyển 0đ → nút duyệt (chỉ nhận "KTV đã chuyển") không dùng được. Kế toán phải tự đính ghi chú rồi duyệt 0đ.

**Đã sửa:** `lib/quyKtv.ts` — `canBangPxk` + `phanBoQuy` trừ quỹ cả phiếu "KTV đã chuyển"; `routes/phieuXuatKho.ts` — Kế toán từ chối mà quỹ đã trả đủ
→ phiếu đóng "Kế toán đã duyệt" (TN đẩy lại giữ như cũ).

**Dữ liệu:** PMH-003000 đã xong (Kế toán đã duyệt, đủ 13.824.000đ, quỹ còn 3.788.650đ, khớp sổ). Quét toàn bộ: không còn phiếu nào kẹt "Chờ KTV chuyển"
đã đủ tiền, cũng không còn phiếu "KTV đã chuyển" thiếu tiền mà quỹ người nhận còn dư.

**Kiểm thử:** typecheck backend 0 lỗi, build xanh. Chưa thử lại thao tác duyệt trên giao diện.

## 2026-11-25 — v1.561: KTV sửa số tiền thực tế cho mã Phí dịch vụ

**Yêu cầu (nguyên văn):** "với mã linh kiện phí dịch vụ (đang để 150.000) cho phép ktv sửa lại số tiền thực tế. (khi ktv chọn mã phí dịch vụ, hiện cảnh báo là phí có thể thay đổi và hiện số tiền để ktv nhập hoặc giữ nguyên)".

**Đã làm:**
- Nhận diện "mã phí dịch vụ" theo TÊN linh kiện có chữ "phí dịch vụ" (không phân biệt dấu / hoa thường) → bắt cả mã `10002` "Phí dịch vụ" lẫn `1002`
  "phí dịch vụ" (đều 150.000đ), không cần migration / cột mới. Hàm `laPhiDichVu` (BE `lib/pxkRecalculate.ts`, bản sao FE `helpers.ts`).
- Form tạo đơn (web + điện thoại): chọn mã phí dịch vụ → khung vàng cảnh báo "Phí dịch vụ có thể thay đổi theo thực tế…" + ô **Số tiền thực tế (đ)**
  điền sẵn giá danh mục; KTV gõ số khác hoặc bấm "↺ Giữ nguyên". Ô trống / 0 → dòng chưa đủ thông tin, không tạo được. Giá ước tính, tổng đơn,
  tiền đối tác trên form theo số đã nhập; ẩn cảnh báo "chưa có Giá KTV" với mã này. Component `PhiDichVu.tsx`.
- Server `POST /phieu-dat` (+ `/phieu-dat/kiem-tra`) nhận `gia_ktv_nhap` (chỉ khi mã là phí dịch vụ; > 0, ≤ 1 tỷ, sai → `GIA_PHI_DICH_VU_KHONG_HOP_LE`).
  Số khác giá danh mục → ghi `dat_don_hang.gia_chot` (giá chốt luôn thắng chiết khấu → PXK, MISA, quỹ đều theo số này) + dòng log
  "💲 Phí dịch vụ: người đặt nhập đơn giá thực tế …". Bộ quyết định tự duyệt (chuyển tiền / giá 0 / công nợ đối tác) dùng số đã nhập.
- Bản dịch EN / ID cho các câu mới.

**Giới hạn:** chỉ tác động đơn có tiền (mua / trừ công nợ / công nợ đối tác); đơn loại công nợ / hỗ trợ vẫn tính theo giá trị công nợ như cũ.
Import Excel, API đối tác và sửa đơn sau khi tạo không có ô này (Kế toán vẫn sửa giá chốt như trước).

**Kiểm thử:** typecheck 2 phía 0 lỗi, build xanh, bản dịch không thiếu câu mới. Chạy local (DB demo, thêm mã 10002): API kiểm tra trước nhận 250.000 → tự duyệt,
-5 → báo lỗi; tạo đơn trên giao diện web nhập 250.000 → DDH-000185 `gia_chot` 250.000, log đúng, phiếu PMH-000033 dòng phí dịch vụ 250.000đ
(các dòng khác vẫn chiết khấu theo giá KTV). Chưa chụp màn điện thoại (dùng chung component).


## 2026-11-25 — v1.562: mục "BC KPIs" (tỷ lệ thiếu hàng, tốc độ Kho, đơn có mã sự cố) + tải Excel

**Yêu cầu (nguyên văn):** "đây là báo cáo mua hàng tháng 10 của tôi. hãy phân tích các chỉ số => liệt kê các số liệu cần thiết => báo cáo các số liệu có trên hệ thống => đề xuất phương án triển khai => xây dựng trên app mục BC KPIs cho phép tải về (bc này không cần chạy liên tục, chỉ cần thêm nút load bc, thì mới load số liệu khi cần)".

**Phân tích file "BC mua hang 2610.xlsx":** 3 chỉ số — (1) tỷ lệ thiếu hàng theo Miền × Tuần (SL xuất; B2B không tính; mục tiêu MB 1,5% / MN 2%);
(2) tỷ lệ phiếu Kho xử lý ≤ 24h sau khi Kế toán chốt; (3) sheet "Ms Hằng": đơn có Mã yêu cầu sự cố / Mã Lada + tổng thời gian xử lý.
Mọi cột nguồn đều có trong D1. Hai điểm lệch của file cũ: công thức tốc độ Kho trừ ngược (chốt − kho → số âm → gần như phiếu nào cũng "đạt",
99,6% / 99,4%); tỷ lệ thiếu cộng cả đơn hủy / từ chối vào mẫu số (có 1 đơn hủy SL ~3.000 ở MB tuần 42).

**Số thật tháng 10 (bỏ đơn hủy, chạy 25/11):** thiếu hàng MB 0,65% · MN 0,49% (đạt mục tiêu); Kho xuất ≤ 24h MB 81,7% (411/503) · MN 69,1% (504/729);
2.009 đơn có mã sự cố / Lada (chưa lọc giá trị rác), TB ~10 ngày từ tạo đơn đến KTV nhận / hoàn tất.

**Đã làm:**
- API `GET /api/bao-cao-kpi?thang=YYYY-MM[&gom_huy=1]` (`routes/baoCaoKpi.ts`) — tính tại chỗ, không cache, không cron; chặn KTV / Vệ tinh.
- Màn **Hệ thống › BC KPIs** (`modules/BcKpisModule.tsx`): chọn tháng, ô "Tính cả đơn hủy / từ chối", nút **Tải số liệu** (chỉ lúc bấm mới gọi API),
  ô KPI + 2 bảng Miền × Tuần có dòng Tổng, nút **Tải Excel** (6 sheet: Ghi chú, Tỷ lệ thiếu hàng, Tốc độ Kho, Mã sự cố - Lada, DON, PHIEU).
- Mã sự cố / Lada kiểu "Ko", "k", "0", "-" coi như không có mã.

**Kiểm thử:** typecheck 2 phía 0 lỗi, build xanh. Chạy local trên bản sao 8 bảng của D1 thật: API tháng 10 trả 4.143 đơn / 1.534 phiếu trong ~0,3 giây,
tổng khớp truy vấn đối chiếu; màn hình hiển thị đúng. Chưa bấm thử nút Tải Excel trong trình duyệt (không tải file về máy khi kiểm thử).

## 2026-11-25 — Cập nhật tài liệu hướng dẫn cấp LK sửa chữa / xác / trả xác / trừ công nợ (chỉ tài liệu, app vẫn v1.562)

- Yêu cầu nguyên văn: "rà soát lại luồng trả trả xác linh kiện, kiểm tra xem đã có tài liệu hướng dẫn, mô tả html chưa?" → "Cập nhật tài liệu".
- Rà soát: luồng trong `routes/suachuaDonSc.ts` (`/tru-cong-no`, `/tru-cong-no/:id/huy`, `/don-sc/:id/da-nhan`, `dayPhieuSuaChuaSangKeToan`) + Kế toán chốt
  phiếu trả tự "Kho đã nhận hàng trả" vẫn đúng luật đã chốt. Hai điểm biên rủi ro thấp (chưa sửa): 2 lần xác nhận khác `lan` gửi cùng lúc có thể cùng lọt
  kiểm tra `VUOT_SL_NHAN`; phiếu trả gom chung đơn trả hàng thường thì không tự đẩy thẳng Kế toán.
- Đã làm: `docs/Huong_dan_cap_LK_sua_chua_tra_xac.html` (bản v1.509) cập nhật theo v1.562: thêm Tóm tắt 5W1H; loại đơn là GỢI Ý, người đặt được chọn lại
  kèm cảnh báo "⚠ Khác loại gợi ý" (v1.547) — mục 1.1 mới + ảnh chụp chi tiết đơn; cảnh báo chọn sai loại ở form (v1.510); "Dịch vụ tính phí" → MUA HÀNG
  SỬA CHỮA, xét trước bảo hành (v1.548) ở bảng loại đơn, thứ tự xét, Admin BH phân loại, Kế toán, Tình huống; thêm mục Lịch sử cập nhật tài liệu.
- Kiểm thử: ảnh chụp từ Worker local dữ liệu demo (gắn tạm `loai_goi_y` cho 1 đơn demo, đã gỡ) — khối đỏ + chip "Khác loại gợi ý" ở chi tiết đơn hiển thị
  đúng (lần đầu xem thử giao diện v1.547); mở file HTML bằng Chrome, bố cục đúng. Chưa chụp khối cam cảnh báo ở form tạo đơn (cần chạy kèm app đổi trả).

## 2026-11-25 — v1.563: đơn cũ bị hủy không còn sinh lại ca "Chờ giải trình" quá hạn của tháng trước

- Yêu cầu nguyên văn: "đơn này hủy lâu rồi sao vẫn còn đẩy lại yêu cầu giải trình?" (ảnh DDH-001568 — Nguồn 24V 1.5A KAROFI, 2 thanh quá hạn
  "Kho tiếp nhận thiếu hàng" + "Duyệt đơn (Kế toán thay TN)").
- Nguyên nhân: 25/11 14:52 ticket TLK-000200 bị hủy bỏ → đơn tự hủy → có log mới → lần quét vi phạm 15:00 đọc lại TOÀN BỘ log của đơn / ticket và
  sinh ca cho các khoảng đã đóng từ tháng 10 (chờ duyệt 09/10→12/10, chờ Kho 12/10→17/10), trái luật đã chốt "không quét ngược lịch sử".
- Đã sửa (`lib/viPham.ts`): chỉ xét khoảng còn mở hoặc kết thúc bằng log sau mốc quét trước. Dữ liệu: ca DDH-001568 bước Duyệt đơn còn "Chờ giải trình"
  → tự "Đã giải trình" (ghi nhận không đúng — sinh sai do quét lại lịch sử). Rà toàn bảng: 93 ca có khoảng kết thúc trước khi bật module (17/11);
  90 đã giải trình, 2 Tồn CEO (đối tác đã kéo — không đụng, chỉ liệt kê), 1 ca trên.
- Kiểm thử: typecheck backend 0 lỗi, build xanh; truy vấn D1 thật đối chiếu.

## 2026-11-25 — Tài liệu HTML hướng dẫn vai trò KTV (chỉ tài liệu, app v1.563)

- Yêu cầu nguyên văn: "rà soát lại tài liệu hướng dẫn cho vai trò KTV => tạo lại tài liệu hướng dẫn html cho vai trò KTV đầy đủ quy trình, ảnh minh họa, hướng dẫn chi tiết".
- Rà soát: bản cũ `docs/Huong_dan_su_dung_App_Dat_hang_linh_kien.docx/.pdf` dừng ở v1.462 (09/11, không nằm trong git) — thiếu ~20 thay đổi với KTV
  (popup Việc cần xử lý, form tạo đơn giỏ hàng + luồng ngang chi tiết đơn, phiếu chờ hàng tách riêng, tách / gộp phiếu đã đủ tiền, Phí dịch vụ nhập tay,
  KH chuyển khoản không cần hóa đơn, sổ quỹ 4 ô, quỹ dư trừ cả phiếu "KTV đã chuyển", trả hàng tự hủy 10 ngày, tự xét lại Chờ GS duyệt, thông báo tự xoá 10 ngày),
  và còn mô tả khung chat Hỏi đáp đã gỡ (v1.516).
- Đã làm: `docs/Huong_dan_KTV_dat_hang_linh_kien.html` — 18 mục (5W1H, luồng ngang đơn mua / công nợ + nhánh rẽ, đăng nhập / Trang chủ / menu, tạo đơn,
  loại đề xuất & giá, theo dõi đơn, phiếu xuất, chuyển tiền, quỹ, nhận hàng / báo nhận thiếu, hủy / yêu cầu hủy, thiếu hàng, trả hàng, công nợ, bảng giá,
  thông báo, tình huống, có gì mới so với v1.462), 39 ảnh (36 chụp mới trên điện thoại + máy tính, 3 ảnh trạng thái đã tải ảnh chuyển khoản lấy từ bản v1.462).
- Cách chụp: Worker local + bản sao dữ liệu demo riêng (tài khoản KTV Demo), cấu hình tạm KHÔNG có service binding `remote` (bản thường gọi Worker thật
  và làm `wrangler dev` sập khi trang huỷ request); Chrome headless qua CDP. Đã tạo thêm 3 đơn demo khi chụp (chỉ trên DB tạm).
- Phát hiện (chưa sửa): câu mô tả tab "Quỹ KH chuyển khoản" (`QuyChuyenTienModule.tsx`) vẫn ghi "cho đơn có yêu cầu xuất hóa đơn" — lệch với v1.521.

## 2026-11-25 — v1.564: Sửa câu giới thiệu tab "Quỹ KH chuyển khoản"

- Yêu cầu nguyên văn: "Sửa luôn" — trả lời câu hỏi sửa câu mô tả tab Quỹ KH chuyển khoản cho khớp v1.521 (phát hiện khi làm tài liệu KTV).
- Đã làm: `QuyChuyenTienModule.tsx` — câu "Tiền khách hàng chuyển khoản về công ty cho đơn có yêu cầu xuất hóa đơn…" đổi thành "Tiền khách hàng tự chuyển
  khoản về công ty cho đơn tích "Khách hàng đã chuyển khoản về công ty" (có hay không xuất hóa đơn đều được)…" (từ v1.521 không còn bắt chọn hóa đơn);
  bản dịch EN / ID sửa theo. Không đổi logic.
- Kiểm thử: typecheck frontend 0 lỗi, build xanh; `kiem-tra-dich` câu mới đủ EN / ID (34 câu thiếu dịch có sẵn từ trước, không đổi).

## 2026-11-25 — v1.565: Gộp "Thiếu hàng bảo hành" vào danh sách Thiếu hàng + cột "Nguồn tiếp nhận"

- Yêu cầu nguyên văn: "gộp thiếu hàng lk dặt mua với đổi trả vào cùng 1 tab để tiện quản lý và phản hồi kết quả, bổ sung thêm 1 cột nguồn tiếp nhận" (kèm ảnh 3 tab Thiếu hàng đặt mua / KTV báo nhận thiếu / Thiếu hàng bảo hành).
- Đã làm: backend `GET /dat-mua-lk/thieu-lk` + `/thieu-lk-status-counts` trả chung ticket TLK (đặt mua) và THB (thiếu hàng bảo hành từ app Bảo hành đổi trả), phân trang / lọc / đếm phía server;
  tham số + cột **Nguồn tiếp nhận** (chọn nhiều): App đặt LK · Đổi trả — cấp LK · API đối tác · Đổi trả — thiếu hàng BH. Giao diện: menu Thiếu hàng còn 2 tab — "Thiếu hàng (đặt mua + bảo hành)" (chip "BH n" = THB chờ mình) và "KTV báo nhận thiếu";
  dòng THB bấm mở popup xử lý THB như cũ (mỗi bước vẫn báo về đơn bảo hành gốc). KTV không thấy THB (như trước).
- Kiểm thử: typecheck 2 phía 0 lỗi, build xanh, bản dịch EN / ID đủ câu mới. Local (D1 demo + 3 THB mẫu, tài khoản Admin): thứ tự trộn theo ngày báo, ghép các trang khớp danh sách đầy đủ 26/26, lọc nguồn / từ khoá / nhóm trạng thái, số đếm có THB, bấm "Chuyển Mua hàng" trong popup THB → dòng đổi "Chờ Mua hàng" ngay; xem giao diện máy tính + điện thoại.
- Lưu ý: THB "Hàng đã về" đếm vào nhóm "Đã duyệt đơn gốc", THB từ chối / không mua được đếm vào "Đã huỷ bỏ" (dòng vẫn ghi nhãn gốc). Chưa thử với tài khoản Kho / Mua hàng thật trên production.

## 2026-11-26 — v1.566: Danh sách Đơn hàng tìm ra 0 đơn → gợi ý ticket Thiếu hàng bảo hành khớp mã

- Yêu cầu nguyên văn (người dùng báo từ app Bảo hành đổi trả, ảnh đơn DH-006253-1): "mã "SC2611090581" này đã tạo đơn linh kiện, nhưng bên app linh kiện lại không tìm thấy =>> check bug"; tìm ở "Danh sách Đơn hàng".
- Đã tra D1 thật (chỉ đọc): ca này KHÔNG có đơn đặt (DDH) nào — chỉ có 4 ticket THB-000144 → 147 (mã case đúng `SC2611090581`, "Mua hàng đã đặt" EO 14.11). Dữ liệu 2 bên khớp; Ctrl+K và tab Thiếu hàng đều tìm ra. Danh sách Đơn hàng chỉ chứa đơn đặt nên ra trống → người dùng tưởng mất đơn.
- Đã làm: danh sách Đơn hàng tìm ra 0 đơn với từ khoá ≥ 3 ký tự → gọi lại `/dat-mua-lk/search` (cùng quyền xem THB với Ctrl+K: Kho / TN / Mua hàng / Kế toán / View / Admin) và hiện dòng gợi ý "Không có đơn đặt linh kiện nào khớp …, nhưng mã này có n phiếu thiếu hàng bảo hành" + chip bấm mở chi tiết ticket THB (popup `XemThieuHangBh` có sẵn). Không thêm API backend.
- Kiểm thử: build frontend (tsc -b + vite) xanh; bản dịch EN / ID đủ câu mới. Chưa thử trên giao diện thật bằng tài khoản Kho / Mua hàng.


## 2026-11-26 — v1.567: API `case-timeline` nhận thêm mã đơn DDH (đơn không gắn mã ca vẫn hiện ở chi tiết ca DVBH)

- Yêu cầu (từ hệ DVBH, ca SC261020228): "ca giải trình này gs đã điền mã DDH-xxxx sao vẫn không liên kết với bên linh kiện?" → chủ hệ thống chọn "Sửa cả 2 app".
- Vì sao: đã tra D1 thật (chỉ đọc) — đơn DDH-004676 do trạm tạo 30/10 KHÔNG chọn mã ca (`ma_yeu_cau_su_co` trống, không có dòng `dat_don_case`);
  `/v1/case-timeline` chỉ khớp theo mã ca nên DVBH không thấy đơn dù giám sát đã ghi mã DDH trong giải trình.
- Đã làm: `GET /api/partner/v1/case-timeline` thêm tham số tuỳ chọn `ma_don` (≤20 mã dạng `DDH-<số>`), `buildCaseTimeline` gộp thêm các đơn đó.
  Không đổi cấu trúc kết quả, không ghi dữ liệu (không tự gắn mã ca vào đơn). Tài liệu API lên 2.6.
- Kiểm thử: typecheck backend; gọi thật API sau deploy với ca SC261020228.

## 2026-11-26 — v1.568: Ngày dự kiến trên EO Mua hàng tự ghi đè lên ticket thiếu hàng THB / TLK (mỗi giờ)

- Báo lỗi (nguyên văn): "Nhân viên báo bug: 3004022213 linh kiện này nhân viên đã cập nhật trên EO Mua hàng ngày dự kiến hàng về rồi. Nhưng trên app đặt hàng
  vẫn chưa có thông tin => kiểm tra các app liên kết xem logic nhận thông tin ngày dự kiến có bị bug không". Chốt: "Có, EO ghi đè luôn".
- Vì sao: tra D1 thật 3 app (chỉ đọc) — EO dòng 9154 (3TDO-000847, ID CRM THB-000147) có ngày 07/12 từ 20/11; ticket THB-000147 bên này + app Sửa chữa bảo hành chỉ có
  ngày từ 26/11 14:04 do Mua hàng gõ tay. App không có đường nhận ngày từ EO. Lúc tra: 3 THB + 29 TLK đang mở trống ngày, 10 TLK khác ngày EO.
- Đã làm: `lib/dongBoNgayEo.ts` + cron mỗi giờ + migration 0136 (`dong_bo_ngay_eo_log`); EO v0.126 thêm `POST /api/partner/theo-id`.
- Kiểm thử: typecheck backend; sau deploy kiểm tra lượt cron đầu qua `dong_bo_ngay_eo_log` trên D1 thật.

## 2026-11-26 — v1.568: API đối tác trả thêm trạng thái phiếu của đơn (`trang_thai_pxk`)

- Yêu cầu (từ hệ DVBH, nguyên văn): "trạng thái của đơn hàng đang dừng ở TN duyệt, tôi cần trạng thái mới nhất của đơn (nếu đơn đó vào phiếu sẽ hiện trạng thái theo phiếu)".
- Vì sao: `/v1/case-timeline` và `/v1/linh-kien/lich-su` chỉ trả `trang_thai_hien_tai` của đơn — dừng ở "TN da duyet" khi đơn đã sang phiếu
  (vd DDH-004676: phiếu đang "Chờ KTV chuyển tiền", đã thử biểu thức trên D1 thật, chỉ đọc).
- Đã làm: 2 API thêm trường `trang_thai_pxk` (dùng lại `TRANG_THAI_PXK_DON_SQL`), tương thích ngược. Tài liệu API 2.7.
- Kiểm thử: typecheck backend; chạy thử biểu thức trên D1 thật cho DDH-004676 → `cho_ktv_chuyen_tien`.

## 2026-11-26 — v1.569: Giám sát xem được ticket Thiếu hàng bảo hành (Ctrl+K, danh sách Thiếu hàng, gợi ý ở Đơn hàng)

- Yêu cầu nguyên văn (kèm ảnh Ctrl+K tìm "SC2611090581" ở chế độ "Đang xem như" Phạm Giang ra "Không tìm thấy kết quả nào khớp"): "vẫn không thấy, cả fix cho cả tài khoản thamnth1508@gmail.com".
- Vì sao: ca SC2611090581 chỉ có 4 ticket THB (THB-000144 → 147), không có đơn đặt. Quyền xem THB chỉ gồm Kho / TN / Mua hàng / Kế toán / View / Admin;
  phamgiang3104 và thamnth1508 là Giám sát thuần (không có cờ nào trong số đó) → Ctrl+K, danh sách Thiếu hàng, gợi ý ở Danh sách Đơn hàng đều trống.
- Đã làm: `xemThbDuoc()` trong `backend/src/lib/thieuHangBh.ts` = nguồn duy nhất cho quyền xem THB (thay 3 chỗ viết riêng), thêm Giám sát — chỉ xem,
  không có nút xử lý (thao tác vẫn chỉ Kho / TN / Mua hàng / Admin), không đổi badge việc.
- Kiểm thử: typecheck backend 0 lỗi, build xanh; câu tìm chạy trên D1 thật (chỉ đọc) ra đủ THB-000144 → 147 cho mã SC2611090581. Chưa mở lại Ctrl+K trên giao diện thật.

## 2026-11-26 — v1.570: Kế toán sửa tiền cần chuyển từng dòng phiếu khi chưa duyệt tiền

- Yêu cầu nguyên văn (ảnh phiếu PMH-003012, khoanh ô "190.400đ (ước tính)"): "đơn này bị sai tiền, tiền chưa được kế toán duyệt thì cho phép sửa tiền".
- Tra D1 thật (chỉ đọc): DDH-004676 tạo 30/10 lúc danh mục ghi giá 224đ → phiếu PMH-001638 chỉ thu 190đ; giá đã sửa thành 224.000đ nên phiếu mới PMH-003012
  tính 224.000 × 85% = 190.400đ, trừ 190đ mang theo còn 190.210đ. Trước đây chỉ TN sửa được đơn giá (popup "Sửa SL thực xuất / Đơn giá"), Kế toán không sửa được,
  và không có điều kiện "Kế toán chưa duyệt tiền".
- Đã làm: route `PATCH /phieu-xuat-kho/:id/dong/:donId/tien` (Kế toán / TN / Admin, lý do bắt buộc, chỉ khi phiếu đang tạo và Kế toán chưa duyệt tiền; ghi giá chốt,
  tính lại phiếu + quỹ, log phiếu + đơn) + popup "Sửa tiền cần chuyển" cho Kế toán ở bảng Dòng đơn hàng; TN giữ popup cũ; cả hai khoá khi đã "Kế toán đã duyệt".
  Bản dịch EN / ID cho 17 câu mới.
- Không sửa dữ liệu PMH-003012: chưa rõ số tiền đúng của dòng — Kế toán tự sửa bằng nút mới.
- Kiểm thử: typecheck 2 phía 0 lỗi, build xanh. Chưa thử bấm trên giao diện thật / tài khoản Kế toán.

## 2026-11-26 — v1.571: Cột "Hóa đơn" hiện mặc định ở Danh sách Đơn hàng (lọc + tải về)

- Yêu cầu nguyên văn: "Danh sách đơn hàng, bổ sung thêm cột hóa đơn, có thể filter, tôi cần filter rồi tải về lấy ds các đơn xuất hóa đơn cho khách hàng để làm báo cáo".
- Hiện trạng: cột "Yêu cầu hóa đơn" + bộ lọc server đã có nhưng bị ẩn mặc định (gọn bảng 15/10, nằm trong "Tùy chỉnh cột").
- Đã làm: đưa cột vào nhóm cột chính (hiện mặc định), tiêu đề "Hóa đơn", nhãn gọn 1 dòng (tô màu khi có hóa đơn), bộ lọc hiện nhãn gọn + "— (chưa chọn)". Bản dịch EN / ID.
  "Tải danh sách chi tiết" đã theo đúng bộ lọc cột → lọc Hóa đơn rồi tải là ra danh sách báo cáo.
- Kiểm thử: typecheck frontend 0 lỗi. Chưa xem trên giao diện thật. Lúc làm thư mục có thay đổi chưa commit của phiên khác → chỉ commit đúng file của đợt này, CHƯA deploy.

## 2026-11-26 — v1.572: Cảnh báo "EO báo đã về" — Kho thấy ticket mà EO Mua hàng báo hàng đã về đủ nhưng chưa xác nhận

- Yêu cầu: "Có, thêm cảnh báo" (sau khi đối chiếu: 5 ticket TLK-000658/659, THB-000093/095/098 đã về đủ trên EO 20–23/11 nhưng vẫn "Mua hàng đã đặt").
- Đã làm: migration 0137 (cột `eo_ve_du` trên `thieu_lk` + `thieu_hang_bh`); cron mỗi giờ `dongBoNgayEo` tính và ghi cờ; API lọc `eo_ve_du=1` + số đếm;
  FE nhãn đỏ "EO báo đã về x/y" (danh sách, thẻ mobile, chi tiết TLK), khung cảnh báo (chi tiết TLK + THB), chip lọc "EO báo đã về (n)". Không tự đổi trạng thái ticket.
- Kiểm thử: typecheck backend + frontend; local (D1 local, gắn cờ thử 2 ticket): số đếm = 2, chip lọc ra đúng 2 ticket, chi tiết hiện nhãn + khung cảnh báo;
  sau deploy kiểm lượt cron đầu trên D1 thật.

## 2026-11-26 — v1.573: Mã sự cố 3T dạng "TSCxxxxxxxxxx" không tự bắt case

- Yêu cầu nguyên văn: "fix lỗi: mã sự cố 3T mở dạng "TSCxxxxxxxxxx" đang không tự bắt đơn".
- Nguyên nhân: bộ lọc `isLikelyCaseId()` (backend + bản sao FE `MaYeuCauSuCoCheck.tsx`) chỉ nhận toàn số / `T`+số / `SC`+số → mã `TSC`+số bị bỏ
  trước khi tra cứu DVBH: ô Mã YCSC không hiện thẻ case, không cảnh báo, chi tiết đơn không kéo được case.
- Đã sửa: thêm dạng `TSC`+số ở cả 2 bản `isLikelyCaseId()` + `fetchCaseLookupRaw()` quy `tsc…` về chữ HOA (DVBH khớp đúng chữ hoa).
- Kiểm thử: typecheck backend + frontend 0 lỗi; chạy thử biểu thức với mẫu: TSC2611260012 / tsc… / SC… / T… / số → nhận; TS123456, TSC12, D1154680 → không.
  Chưa thử gõ mã TSC thật trên giao diện (cần DVBH có case TSC tương ứng).

## 2026-11-27 — v1.574: Lỗi tải ảnh "Decryption failed … AES-GCM"

- Yêu cầu: ảnh chụp màn hình Tạo đơn (trả hàng LK khác) — bấm "Thêm ảnh" báo "Lỗi tải ảnh: Decryption failed … AES-GCM".
- Nguyên nhân: token Google Drive (uỷ quyền 19/08) lưu mã hoá bằng khoá dẫn xuất từ `SESSION_SECRET`; sáng 27/11 các secret Worker được đổi
  → token cũ không giải mã được → MỌI chỗ tải ảnh đều lỗi. Không phải lỗi phía người dùng.
- Đã sửa: lỗi giải mã đổi thành `GOOGLE_DRIVE_NOT_CONNECTED` (thông báo dễ hiểu); tab Cài đặt › Google Drive hiện "Cần kết nối lại" + nút kết nối.
- Việc còn lại: Admin vào Cài đặt › Google Drive bấm "Kết nối tài khoản Google Drive" uỷ quyền lại (OAuth phải do người làm) — xong là tải ảnh chạy lại.
- Kiểm thử: typecheck backend + frontend 0 lỗi; đã kiểm D1 thật có 1 dòng token (uỷ quyền 2026-08-19) và lịch sử deploy có các lần "Secret Change" 27/11.

## 2026-11-27 — v1.575: Linh kiện B2B luôn tính Giá KTV (bỏ bậc thang 200–500k)

- Yêu cầu nguyên văn (ảnh LK BH004-036 "Board nguồn máy nóng lạnh 2317", nhóm Linh kiện B2B, giá NY 160.000đ / giá KTV 145.200đ): "sửa lại logic, với linh kiện B2B không áp dụng
  chính sác 200-500k, chỉ có giá KTV hoặc giá niêm yết". Chốt khi hỏi lại: "Linh kiện B2B ngoại trừ xuất hóa đơn, còn lại đều theo giá KTV, nếu chưa có giá KTV sẽ theo giá niêm yết";
  tiền B2B vẫn cộng vào tổng ngày như cũ.
- Vì sao: bậc thang 200–500k (× 70%) làm LK B2B bán dưới giá KTV (vd 160.000 × 70% = 112.000đ < 145.200đ).
- Đã làm: `tinhToanPxk` thêm nhánh B2B (giá KTV / giá niêm yết, không bậc thang, không Đình tủ, không giá dự phòng; hóa đơn / KH chuyển khoản / KH lẻ / giá chốt giữ như cũ);
  bản sao FE giá ước tính lúc tạo đơn + câu giải thích ⓘ + màn "Luồng & logic hệ thống"; bản dịch EN / ID.
- Ảnh hưởng: phiếu Kế toán đã duyệt tiền không đổi; phiếu đang mở có dòng B2B lúc deploy: PMH-003092 (đổi khi phiếu được tính lại). 1.800 / 2.198 LK B2B chưa có Giá KTV → giá niêm yết.
- Kiểm thử: typecheck 2 phía 0 lỗi. Chưa thử tạo đơn B2B trên giao diện.


## 2026-11-27 — v1.576: Phiếu đủ tiền nhờ quỹ dư nhưng đơn kẹt "Chờ thanh toán" → không gửi được Kế toán (PMH-002984)

- Yêu cầu nguyên văn: "check bug" (ảnh PMH-002984 bấm gửi Kế toán báo "Phiếu còn 8 đơn chưa được TN duyệt: DDH-008810 … DDH-009063 …").
- Vì sao bị: PMH-002984 là phiếu chờ hàng (8 đơn kho MN3 thiếu → "Chờ thanh toán"). 26/11 17:03 Kế toán **từ chối** ảnh bằng chứng, nhưng quỹ dư đã trả đủ
  7.620.000đ → `canBangPxk(khiTraDu "ke-toan")` (luồng sửa PMH-003000, v1.560) chốt luôn "Kế toán đã duyệt" mà KHÔNG chạy bước xét lại tồn các đơn "Chờ thanh toán"
  (`xuLyDonChoThanhToan` chỉ gọi ở luồng tự duyệt / Kế toán bấm duyệt). 8 đơn kẹt mãi "Chờ thanh toán" → cổng gửi Kế toán chặn `DON_CHUA_DUYET`.
- Đã sửa: `canBangPxk` gọi `xuLyDonChoThanhToan` cả khi phiếu đủ tiền theo nhánh "ke-toan"; cổng gửi Kế toán (`POST /phieu-xuat-kho/:id/log` → "Cho ke toan") tự xét lại
  đơn "Chờ thanh toán" khi phiếu đã "Kế toán đã duyệt" (tự gỡ phiếu đã kẹt): đủ hàng → tự duyệt ở lại phiếu; vẫn thiếu → rời phiếu mang theo tiền sang "Chờ hàng" + ticket.
- Phạm vi D1 27/11 (chỉ đọc): chỉ PMH-002984 bị kẹt. Không ghi tay dữ liệu — TN bấm gửi Kế toán lại là phiếu tự gỡ.
- Kiểm thử: typecheck 2 phía. Chưa thử bấm trên giao diện thật.

## 2026-11-27 — v1.577: Tắt đẩy sang Kho vận (lỗi đồng bộ ktv->khovan 401)

- Yêu cầu nguyên văn: "check bug 2 trong ảnh" (Đồng bộ DVBH báo "ktv->khovan … 401 API key không hợp lệ") → chọn "Tắt đẩy Kho vận".
- Nguyên nhân: khoá `KHOVAN_SYNC_API_KEY` đổi sáng 27/11, khovan (đang tạm dừng) vẫn giữ khoá cũ → mọi lệnh đẩy sang khovan 401
  (đồng bộ KTV, PXK, ticket thiếu LK, thùng trả hàng — Kế toán duyệt trả hàng bị chặn).
- Đã làm: var `KHOVAN_TAM_DUNG="1"` — bỏ qua mọi lệnh đẩy / báo trạng thái sang khovan, đồng bộ danh bạ bỏ dịch khovan (hết lỗi, hết "50 KTV đang chờ").
  Code ở commit ec0cc4e (nhãn commit ghi nhầm v1.575 vì trùng lúc với phiên khác) — phiên bản đúng là v1.577.
- Kiểm thử: typecheck backend + frontend 0 lỗi. Chưa bấm "Đồng bộ ngay" trên giao diện (cần đăng nhập Admin).

## 2026-11-27 — v1.578: Người đặt tự chọn gộp chung / tách phiếu khi tạo đơn

- Yêu cầu nguyên văn (ảnh XH-003862: DDH-009265 có hàng → PMH-003211, DDH-009266 thiếu hàng → PMH-003212 phiếu chờ hàng): "khi tạo đơn, hiện nhắc nhở và cho ktv
  hoặc người đặt lựa chọn gộp chung 1 phiếu hay tách phiếu chứ không tự quyết."
- Vì sao bị tách: luật 2026-11-10 tự đưa đơn kho thiếu ("Chờ thanh toán") sang phiếu chờ hàng riêng, người đặt không được hỏi → phải chuyển tiền 2 lần.
- Đã làm: form tạo đơn (giao diện đầy đủ + gọn) hiện ô chọn BẮT BUỘC "Gộp chung 1 phiếu (chuyển tiền 1 lần)" / "Tách phiếu chờ hàng riêng" khi lần đặt có đơn thiếu
  hàng cùng nhóm với đơn có hàng hoặc với phiếu đang tạo; chưa chọn thì nút Tạo đơn khoá + nhắc. Ô "phiếu đã đủ tiền" (v1.538) cũng thành bắt buộc chọn (bỏ mặc định tách).
  Tách theo loại đề xuất / hóa đơn / KH chuyển khoản / đối tác giữ nguyên (luật Kế toán). API đối tác không đổi (không gửi lựa chọn = tách như cũ).
- Kiểm thử: typecheck + build 2 phía 0 lỗi; local DB demo: kiểm tra trước trả đúng nhóm; gộp → cả 2 đơn vào PMH-000033 (log ghi "Người đặt chọn GỘP…"),
  không gửi → đơn thiếu sang phiếu chờ hàng PMH-000032; giao diện: chưa chọn nút khoá, chọn "Gộp" nút mở. Chưa thử trên production.

## 2026-11-28 — v1.579: Báo cáo tốc độ xử lý thêm cột SLA + So với SLA

- Yêu cầu nguyên văn (ảnh tab Tổng quan): "báo cáo tốc độ, thêm cột SLA sau cột TB giờ làm việc và cột so sánh với SLA (đạt/không đạt)".
- Đã làm: API danh sách giai đoạn trả kèm SLA (giờ làm việc) đọc từ cấu hình "Quá hạn & vi phạm › Cấu hình SLA" (ghép giai đoạn ↔ bước SLA ở `STAGE_SLA_MA`).
  Màn báo cáo thêm 2 cột sau "TB ngày làm việc": **SLA** (vd 8h; bước chưa có SLA để "—"; bước tắt ghi "(tắt)") và **So với SLA** (✓ Đạt khi TB giờ ≤ SLA,
  ✗ Không đạt khi vượt; rê chuột xem % SLA). Có ở tab Tổng quan (TB toàn hệ thống), bảng từng giai đoạn (từng tài khoản) và file Excel tải về.
- Kiểm thử: typecheck + build 2 phía 0 lỗi; local (DB demo, Admin): API trả đúng SLA 11 giai đoạn (8h), 4 giai đoạn không SLA = null; tab Tổng quan hiện 2 cột,
  Kho xử lý thiếu / Kho xác nhận trả hàng (TB 0.0h) hiện "✓ Đạt". Chưa có dữ liệu demo vượt SLA để thấy "Không đạt" trên giao diện.

## 2026-11-30 — v1.580: Ticket thiếu hàng bảo hành (THB) chuyển thành đơn đặt chờ hàng (app đổi trả v1.176 bỏ báo thiếu)

- Yêu cầu nguyên văn (gửi ở app đổi trả): "bỏ tính năng báo thiếu lk => mặc định chuyển hết về đặt, thiếu thì sang bên app linh tự tính toàn theo luồng. các đơn sửa chữa đang tồn bước thiếu lk => tự chuyển sang thành đơn đặt luôn. => bên app linh kiện các đơn thiếu linh kiện tiếp nhận từ đơn thiếu bên sửa chữa thì tự sinh ra đơn đặt chờ đúng logic."
- Đã làm: `POST /api/suachua-partner/don-sc` nhận thêm `thb_id`. Đơn vẫn tạo qua `taoPhieuDat` như mọi đơn sửa chữa (kiểm tồn: đủ → tự duyệt; thiếu → "Chờ hàng"
  + ticket TLK tự động). Sau đó `chepThbSangDon`: TLK vừa mở còn "Chờ Kho xử lý" và THB đang ở Kho đã tiếp nhận / Chờ Mua hàng / Mua hàng đã đặt → thêm 1 bước
  TLK cùng trạng thái + chép ngày dự kiến, mã EO (Kho / Mua hàng không làm lại); THB còn mở → "Đã rút lại" kèm ghi chú "đã chuyển thành đơn đặt DDH-… (ticket TLK-…)".
  Thêm `POST /api/suachua-partner/thb-dong/:id` (app đổi trả đóng THB khi đơn vị đã có đề xuất cùng mã). App đổi trả không gửi THB mới nữa.
- Kiểm thử: typecheck backend 0 lỗi. Chưa thử nối 2 app ở local; production chạy theo cron 15 phút của app đổi trả.

## 2026-11-30 — v1.581: Kiểm tồn khi nhận đề xuất linh kiện đổi trả (app Bảo hành đổi trả v1.179)

- Yêu cầu (nguyên văn, bên app đổi trả): "linh kiện đổi trả, không gửi nv sửa chữa cũng hiện đề xuất linh kiện để đặt hàng (nếu thiếu)". Chốt: chỉ đặt bù khi thiếu, không xuất kho (linh kiện đổi mới xuất qua phiếu trả bên app đổi trả).
- Đã làm: `POST /api/suachua-partner/thieu-hang-bh` nhận `kiem_ton` — tồn khả dụng kho công ty của miền (`tonKhaDungMien`: tồn gốc khu vực `<miền>1` − SL đơn còn
  hiệu lực mọi khu vực cùng miền; LK không kiểm tồn = đủ) ≥ SL → trả `du_hang` + `ton`, KHÔNG mở ticket THB; thiếu → mở THB "Chờ Kho xử lý" như cũ.
- Kiểm thử: `tsc --noEmit` backend.

## 2026-11-30 — v1.582: Ô Mã YCSC chặn nhầm "không phải ca của bạn" khi ca giao KTV triển khai khác Trạm

- Yêu cầu nguyên văn (ảnh ca SC2611260496): "đơn này của ktv (dienmaykp.mn) Trạm Long An - Điện máy KP nhưng khi tạo lại bị báo lỗi không phải ca của bạn => fix".
- Nguyên nhân: ca có Trạm (`ky_thuat_vien`) = bhptdv.mn, KTV triển khai (`ktv_trien_khai`) = dienmaykp.mn. API tra case DVBH đã trả cả 2 trường nhưng app chỉ so khớp Trạm → KTV triển khai bị chặn.
- Đã làm: `GET /kiem-tra-ma-yeu-cau` khớp khi mã KTV người nhận = Trạm HOẶC KTV triển khai. Thẻ đối chiếu + màn Chi tiết case hiện thêm dòng "KTV triển khai" khi khác Trạm (dịch EN/ID).
- Kiểm thử: typecheck backend + frontend 0 lỗi. Chưa thử trên production với tài khoản dienmaykp.mn.

## 2026-11-30 — v1.583: case-timeline gợi ý đơn chưa xong cùng mã LK của KTV (cho DVBH)

- Yêu cầu (chủ hệ thống, bên DVBH): "danh sách DDH- và DH- đề xuất hiện thêm cả các đơn cùng mã linh kiện của chính ktv đang xử lý".
- Đã làm: `GET /api/partner/v1/case-timeline` thêm `ktv=<ma_ktv,..>&ma_lk=<mã>` (tuỳ chọn) → gộp thêm ≤ 30 đơn CHƯA XONG cùng mã LK mà KTV đó là người nhận
  hàng (`ktv_lien_he` email_dang_nhap + gmail → `dat_don_hang.nguoi_nhan_hang`): không phải trả hàng, không từ chối / huỷ, phiếu xuất chưa KTV nhận / trừ kho /
  kho kết thúc / huỷ; 180 ngày gần nhất. DVBH dùng cho ô gợi ý mã đơn khi giải trình thiếu linh kiện.
- Kiểm thử: typecheck backend; chạy câu SQL trên D1 thật (chỉ đọc): KTV thanhlv.trambhptdv-hcm (email chỉ ở cột `gmail`) → 13 đơn chưa xong (bỏ lọc mã LK),
  mã 2008010460 → 0 đơn (đúng thực tế), ~545 dòng đọc.

## 30/11/2026 — v1.584: Đổi khoá thông báo đẩy (VAPID) + app tự kiểm khoá, báo người dùng bật lại

- Yêu cầu (nguyên văn): "Làm, đổi cả 4 app" + "sửa code để các app liên quan tự kiểm tra lại 1 mã sai để báo lại người dùng bật cấp quyền lại"
- Lý do: khoá bí mật VAPID đang chạy trên Cloudflare không có bản gốc trong kho khoá etx87-khoa (Trợ lý Mây báo 30/11), Cloudflare không cho đọc lại →
  sinh cặp khoá mới: bản gốc vào kho trước (`dat-khoa`), rồi mới cài lên Cloudflare. Khoá công khai mới ghi trong `wrangler.jsonc`.
- Đã làm: `frontend/src/hooks/usePushNotifications.ts` mỗi lần mở app tự KIỂM KHOÁ: đăng ký trên máy gắn khoá công khai khác khoá server
  (`/api/push/vapid-public-key`) → tự huỷ đăng ký cũ + đăng ký lại bằng khoá mới (đã có quyền thì không hỏi lại). Không tự sửa được (quyền bị thu hồi /
  bị chặn, đăng ký lỗi) → `components/BatLaiThongBao.tsx`: thẻ đáy màn hình "Thông báo trên máy này đã ngừng" + nút "Bật lại thông báo" / "Để sau"
  (ẩn trong phiên; mở app lần sau vẫn nhắc tới khi bật lại hoặc tự tắt). Bấm bật khi máy còn đăng ký khoá cũ → huỷ trước rồi đăng ký mới (trước đây
  trình duyệt từ chối hoặc dùng lại đăng ký cũ). Nhiều chỗ dùng hook chỉ kiểm 1 lần / trang và đồng bộ trạng thái cho nhau.
- Dọn dữ liệu: sau deploy xoá các dòng đăng ký thông báo tạo trước lần đổi khoá trong D1 (đã vô hiệu, gửi tới đều bị từ chối).
- Kiểm thử: build + typecheck frontend qua; khoá bí mật đọc lại từ kho suy ra đúng khoá công khai mới. Kết quả sau deploy ghi ở mục kế tiếp.
- Ảnh hưởng người dùng: ai mở app sau khi đổi sẽ tự đăng ký lại; người chưa mở app sẽ không nhận thông báo đẩy cho tới lần mở kế tiếp.

## 30/11/2026 — v1.584: Kết quả đổi khoá VAPID trên production

- Thứ tự đã chạy: khoá bí mật mới vào kho etx87-khoa (`dat-khoa --chi-kho`) → commit + đẩy origin/etx87 → deploy (khoá công khai mới) → cài
  `VAPID_SERVER_PRIVATE_KEY` đọc thẳng từ kho → xoá 18 dòng đăng ký thông báo cũ trong D1 (id ≤ id lớn nhất trước deploy), 17 người.
- Kiểm thử: khoá bí mật trong kho ký thử 1 thông báo bằng đúng thư viện app dùng → chữ ký JWT hợp lệ với khoá công khai mới; trang chủ 200 và
  bundle đang chạy có đoạn tự kiểm khoá. Chưa thử nhận thông báo thật trên máy người dùng — xác nhận khi người dùng mở app và tự đăng ký lại.

## 02/12/2026 — v1.585: Tự tạo phiếu xuất kho cho đơn "chờ" sau khi hết vai trò TN

- Yêu cầu nguyên văn: "giúp tôi kiểm tra sao đơn này không có thông tin phiếu xuất đi kèm: DDH-005250" → sau khi tra ra nguyên nhân, người dùng
  yêu cầu tiếp "hiện tại không còn vai trò TN nữa => auto tự động tạo phiếu cho các đơn chờ (nếu chủ đích tách riêng đơn thì tạo 1 phiếu riêng
  để chứa)".
- Nguyên nhân DDH-005250: 12/11/2026 bị gỡ tay khỏi phiếu PCN-002365 (`DELETE /phieu-xuat-kho/:id/dong/:donHangId`, không mang tiền theo nên
  code cũ KHÔNG tự gộp lại — chỉ xử lý khi `tienMangTheo > 0`, sửa 2026-10-29 cho case DDH-003687); 13/11/2026 còn bị đổi loại đề xuất CÔNG NỢ →
  MUA HÀNG (đổi `loai_don`) nhưng nhánh code (`goVinhDoiLoai`, PATCH sửa đơn) thiếu luôn bước gộp lại — khác 2 nhánh tương tự (đổi KH chuyển khoản,
  đổi hoá đơn) đều CÓ gọi lại. Quét toàn hệ thống lúc tra cứu: 23 đơn khác cùng cảnh (từ 12/10/2026), không có cron nào tự dọn.
- Đã sửa (hỏi người dùng chốt trước khi code — xem 2 câu hỏi `AskUserQuestion`): mỗi khi đơn "TN đã duyệt" / "Chờ thanh toán" rời khỏi phiếu (gỡ
  tay hoặc đổi loại đơn) mà không vào phiếu nào khác, **tự tạo NGAY 1 phiếu MỚI riêng** cho đơn đó (không gộp vào phiếu khác đang mở, không cần
  TN bấm tay) — thêm `opts.luonTaoMoi` ở `bundleAutoApprovedIntoPxk`/`gomMotNhom` ([lib/pxkAutoBundle.ts](backend/src/lib/pxkAutoBundle.ts)):
  bỏ qua bước tìm phiếu "Đang tạo phiếu" đang mở để gộp, luôn tạo phiếu mới. Áp cho 2 điểm: `DELETE /phieu-xuat-kho/:id/dong/:donHangId`
  ([routes/phieuXuatKho.ts](backend/src/routes/phieuXuatKho.ts)) — bỏ điều kiện `tienMangTheo > 0`, luôn kiểm tra và tự vào phiếu mới; và nhánh
  `goVinhDoiLoai` (đổi loại đơn) ở PATCH sửa đơn ([routes/datMuaLinhKien.ts](backend/src/routes/datMuaLinhKien.ts)) — thêm đúng bước gộp lại còn
  thiếu. Thêm hàm dọn 1 lần `taoPhieuChoDonChoTuTach()` + endpoint Admin `POST /api/phieu-xuat-kho/tao-phieu-cho-don-cho` (bấm tay khi cần, KHÔNG
  chạy định kỳ theo cron — người dùng chọn rõ không muốn thêm cron) để xử lý các đơn cũ còn kẹt.
- Kiểm thử: `npm run typecheck` backend + frontend qua. Chưa chạy endpoint dọn 1 lần trên production — cần Admin bấm sau khi deploy để xử lý
  23 đơn đang kẹt (gồm DDH-005250).
- Việc còn dở: chưa gọi `POST /api/phieu-xuat-kho/tao-phieu-cho-don-cho` trên production để dọn 23 đơn cũ; chưa thêm nút bấm ở giao diện Admin
  (hiện chỉ gọi API trực tiếp).

## 02/12/2026 — v1.585: Kết quả dọn đơn kẹt chưa vào phiếu trên production

- Sau deploy, Admin đăng nhập app → gọi `POST /api/phieu-xuat-kho/tao-phieu-cho-don-cho` 1 lần: 18 đơn (5 đơn trong 23 đã được xử lý tay trước
  đó, gồm DDH-005250 → PMH-003515) vào 12 phiếu mới "Đang tạo phiếu": PMH-003531…003537, PCN-003538…003542 (phiếu công nợ / hỗ trợ 0đ tiền = 0).
- Kiểm tra sau chạy: còn 0 đơn "TN đã duyệt" / "Chờ thanh toán" (mua / công nợ) không có phiếu.
- Lưu ý: kết quả trả về của endpoint chỉ liệt kê phiếu CUỐI mỗi nhóm người nhận (một người nhận tách nhiều nhóm phiếu thì thiếu tên phiếu đầu).

## 02/12/2026 — v1.586: Admin đổi người nhận hàng bị chọn sai

- Yêu cầu nguyên văn (kèm ảnh 16 đơn DDH-009995…DDH-010010 người nhận "(NS-848) Trưởng phòng kinh doanh - Hoàng Ngọc Nhất Tâm"): "1. thêm chức
  năng cho admin đổi người nhận hàng bị sai. 2. sửa tất cả các đơn này sang người nhận hàng là "(NS-753) KTV PTDV - Dương Minh Sang"".
- Tra cứu: 16 đơn cùng phiếu đặt AD-004195, đều TRẢ HÀNG DỮ TRỮ, "Chờ kho xác nhận", chưa vào phiếu, không có tiền. Trưởng phòng (vai trò Giám sát)
  tạo đơn để mặc định người nhận là chính mình. Tài khoản của KTV Dương Minh Sang đang BỊ KHOÁ (đã nghỉ — trả tồn dự trữ thay). Trước đây chỉ có
  "Gán KH lẻ" đổi được người nhận (riêng đơn tài khoản nhóm KH lẻ).
- Đã làm: `POST /api/dat-mua-lk/don-hang/doi-nguoi-nhan` (chỉ Admin, bắt buộc lý do, tuỳ chọn `ca_phieu_dat` đổi mọi đơn cùng phiếu đặt đang
  ghi cùng người nhận, kết quả từng đơn) + nút "Đổi người nhận" (component `DoiNguoiNhanDon.tsx`) ở chi tiết đơn mua / công nợ và đơn trả hàng.
  Chặn: đơn đã đóng, đơn đồng bộ app khác, đơn giữ tiền đã thanh toán, TRỪ CÔNG NỢ, phiếu đã gửi Kế toán / Kế toán đã duyệt tiền; tài khoản khoá
  chỉ cho đơn trả hàng; đơn công nợ cần Mã MISA. Đơn trong phiếu "Đang tạo phiếu" → gỡ khỏi phiếu người cũ, vào phiếu mới riêng của người mới.
  Khu vực đơn tự tính lại (trigger sẵn có); đơn mua / công nợ chưa vào phiếu mà đổi khu vực → xét lại tồn kho. Phiếu đặt đổi người nhận khi mọi
  đơn của nó đã sang người mới. Bổ sung bản dịch EN/ID cho các câu mới.
- Kiểm thử (local, đăng nhập Admin): đổi đơn mua DDH-000121 đang ở phiếu PMH-000022 → vào PMH-000035 của người mới, khu vực tự đổi, lịch sử đơn +
  lịch sử phiếu cũ đúng; KTV đã khoá không có trong danh sách khi đổi đơn mua; đổi cả phiếu đặt DEMO-PD-01 (7 đơn trả hàng) sang KTV khoá → 2 đơn
  đổi được, 5 đơn bị chặn đúng lý do (đã đóng / phiếu đã gửi Kế toán); chặn thiếu lý do, người nhận không tồn tại, đơn mua sang tài khoản khoá,
  trùng người nhận. Nút hiện đúng ở cả 2 màn chi tiết. Typecheck + build qua.
- Phát hiện phụ (không sửa): dữ liệu thử local có vi phạm trạng thái cũ "Da go the" làm khung cảnh báo vi phạm trong chi tiết đơn lỗi hiển thị —
  production chỉ có 3 trạng thái hợp lệ nên không bị; đã sửa dữ liệu local.
- Kết quả production (sau deploy v1.586): Admin gọi đổi cả phiếu đặt AD-004195 → 16/16 đơn DDH-009995…DDH-010010 sang "(NS-753) KTV PTDV - Dương
  Minh Sang"; trạng thái giữ "Chờ kho xác nhận", khu vực vẫn PTDV_MN, phiếu đặt AD-004195 đổi người nhận theo, 16 dòng lịch sử trả hàng.

## 03/12/2026 — v1.587: Menu "BC KPIs tháng" (bản chụp KPIs theo tháng)

- Yêu cầu nguyên văn (kèm file "BC mua hang 2610.xlsx"): "tạo 1 menu bc kpis tháng tải về báo cáo KPis tính toán sẵn chia theo tháng. thời gian chốt sẽ là
  tính đến 00:00 đêm ngày hôm đó nếu tải trong tháng, còn không sẽ tính đến 24h ngày cuối tháng nếu tải tháng cũ. data sẽ tính khi có người tải về sau đó
  không tự tính lại, chỉ tính lại khi có người ấn tính lại) + có hiện thị thời gian báo cáo được tạo. (data gồm ca kho xuất trong tháng báo cáo + đơn tồn tính
  theo thời điểm tạo hoặc tháng báo cáo đó - ví dụ 1/12 kho xuất thì 30/11 vẫn tính tồn cho tháng 11). File có 3 sheet: 1. "1. KPIs KHO" dữ liệu tính toán
  theo mẫu file đã gửi 2. "Data chi tiết" sẽ lấy các ca có mã ID bất kỳ trong tháng. ID crm, id lada.., + cột thời gian xử lý (giờ) 3. Hướng dẫn, mô tả chi
  tiết các cột dữ liệu, cách tính kpis".
- Đã làm: migration 0138 (bảng bản chụp + bảng phần), `routes/bcKpiThang.ts` (`/api/bc-kpi-thang`: danh sách, mở/tạo, tính lại), menu + màn
  `BcKpisThangModule.tsx`, Excel 3 sheet tạo ở trình duyệt. Trạng thái (xuất / tồn / hủy / thiếu đã về) dựng lại tại giờ chốt từ log. Lọc mã rác mở rộng
  (dùng chung với BC KPIs cũ). Chi tiết: CLAUDE-full.md mục "BC KPIs tháng", TONG_HOP_LOGIC.md mục 10c.
- Kiểm thử: typecheck BE + FE qua; local: tạo / mở lại / tính lại / tháng đang chạy / tháng tương lai / tháng sai; đọc lại file Excel (3 sheet, công thức,
  ngày, lọc). Truy vấn tháng 11 trên D1 thật (chỉ đọc) ~3 giây — 4.431 đơn trong phạm vi (≈3.950 Kho xuất trong tháng + ≈480 tồn).
- Việc còn dở: chưa có bản chụp nào trên production — lần đầu ai mở tháng nào thì tháng đó được tính.

## 03/12/2026 — v1.588: Bỏ menu "BC KPIs" cũ (trùng BC KPIs tháng)

- Yêu cầu nguyên văn: "BC KPIs và BC tháng KPIs là trùng nhau, bỏ BC KPIs cũ".
- Đã làm: xoá menu `bc-kpis`, màn `BcKpisModule.tsx`, route `routes/baoCaoKpi.ts` (`/api/bao-cao-kpi`). Hằng mục tiêu + hàm dùng chung (tuần Excel, miền,
  giờ, lọc mã rác, khoảng tháng) chuyển sang `backend/src/lib/kpiKho.ts` cho BC KPIs tháng dùng. Người đang lưu trang cuối là BC KPIs cũ → app tự về trang đầu.
  Không đụng dữ liệu (BC KPIs cũ không lưu gì). TONG_HOP_LOGIC: bỏ mục BC KPIs cũ, mục BC KPIs tháng thành 10b và tự đủ cách tính.
- Kiểm thử: typecheck BE + build qua; local: menu chỉ còn "BC KPIs tháng", `/api/bao-cao-kpi` trả 404, bản chụp tháng 11 vẫn mở được.
- Cùng đợt (yêu cầu thêm nguyên văn): "1. sheet data chi tiết chỉ cần: ID + mã sự cố (gộp chung ID CRM và ID LADA vào 1 cột) + thời gian xử lý (giờ)
  2. Thêm tô màu và viền để báo cáo được đẹp".
  - Data chi tiết: chỉ đơn có mã CRM hoặc Lada; 3 cột ID · Mã sự cố (CRM / Lada) · Thời gian xử lý (giờ). Dữ liệu lưu trong bản chụp không đổi.
  - Định dạng: thêm gói `xlsx-js-style` (bản SheetJS ghi được màu / viền, chỉ nạp khi bấm Tải Excel). Sheet 1: tiêu đề lớn, nhóm cột nền xanh nhạt, tiêu đề cột
    nền xanh chữ trắng, mọi ô kẻ viền mảnh, dòng "<Miền> Total" nền xám, "Tổng cộng" xám đậm, ô tỷ lệ thiếu xanh lá = đạt / đỏ = chưa đạt, ô Không đạt chữ đỏ.
    Data chi tiết: tiêu đề xanh, viền, lọc tự động. Hướng dẫn: thanh mục nền xanh, cột tên mục nền xám, nội dung tự xuống dòng.
  - Màn hình: "có mã ID" → "có mã sự cố" (đếm CRM / Lada, khớp số dòng Data chi tiết).
  - Kiểm thử local: tải file tháng 11, đọc lại bằng thư viện: 3 sheet, Data chi tiết 3 cột / 55 dòng, nền tiêu đề 0071E3, ô tỷ lệ đạt E2F6E7 / trượt FFE7E5,
    viền thin C7C7CC trong styles.xml. Typecheck + build qua.

## 03/12/2026 — v1.589: Hiện mã vận đơn + ghi chú thùng hàng Kho gửi KTV

- Yêu cầu nguyên văn: "thùng hàng Kho gửi ktv sẽ có nhập ghi chú hoặc thông tin mã vận đơn. các thông tin này đang chưa hiện => kiểm tra hiện bổ sung".
- Nguyên nhân: ghi chú Kho nhập lúc chuyển "Đang gửi KTV" chỉ lưu ở nhật ký phiếu xuất kho — KTV không có màn phiếu xuất kho, chi tiết đơn của KTV
  không đọc nhật ký phiếu nên không thấy. Thông báo "Kho đã gửi hàng" cũng không kèm mã vận đơn / ghi chú.
- Đã làm: chi tiết đơn (`GET /dat-mua-lk/don-hang/:id`) trả thêm `ghi_chu_gui_ktv` + `nguoi_gui_ktv` (lần gửi gần nhất); vùng "Phiếu xuất kho" ở chi tiết
  đơn hiện "Ghi chú Kho gửi hàng" (kèm người gửi) dưới "Mã vận đơn"; đầu chi tiết phiếu hiện "Ghi chú gửi hàng:"; thông báo + Web Push cho KTV nối
  "— Mã vận đơn: … · Ghi chú Kho: …" (cả đường Kho bấm trong app lẫn khovan gọi API, helper `lib/thongTinThung.ts`); API đối tác `GET /v1/dat-hang` thêm
  `ghi_chu_gui_ktv`. Không đổi dữ liệu, không migration.
- Kiểm thử: typecheck BE + FE qua, kiểm tra dịch đủ EN/ID cho 2 câu mới.

## 03/12/2026 — v1.590: BC KPIs tháng — đơn B2B và đơn KH lẻ không tính tỷ lệ thiếu hàng

- Hỏi nguyên văn: "tỷ lệ thiếu hàng đang tính như thế nào sao mb tận hơn 56.23%". Tra D1 thật (tháng 11, chốt 00:00 01/12): MB "Có đơn thiếu" 53 đơn / SL 4.813,
  trong đó 2 đơn kế hoạch tháng 12 cho NSKX (DDH-009058 dây RO SL 4.200, DDH-009059 cút EZ SL 500 — phiếu TN-003774, người nhận tài khoản KH lẻ MB, "Chờ hàng")
  chiếm 4.700 → 4.813 ÷ 8.560 = 56,23%. Công thức đúng luật cũ nhưng B2B chỉ nhận theo nhóm LK nên không loại được đơn này.
- Chốt nguyên văn: "đơn B2B và đơn KH lẻ ko tính trong tỷ lệ thiếu hàng".
- Đã làm: loại mới "KH lẻ" (người nhận là KH lẻ / tài khoản nhóm KH lẻ — dùng lại `laEmailKhLeSql`), B2B bỏ cả đơn không thiếu; cả hai ra khỏi tử + mẫu số.
  Cột "KH lẻ" trên màn hình + Excel (bảng tốc độ dời 1 cột, công thức cập nhật), sheet Hướng dẫn ghi rõ.
- Kiểm thử: typecheck + build qua; local tính lại tháng 11, cột + công thức Excel đúng (I = F/SUM(F:H), R = O+P, S = P/R). Số dự kiến trên D1 thật (truy vấn đọc):
  MB 2,97%, MN 3,16%.
- Việc còn dở: 2 bản chụp trên production (tháng 11, tháng 12) tạo theo luật cũ — cần bấm "Tính lại" từng tháng.

## 03/12/2026 — v1.591: BC KPIs tháng — sheet "Đơn thiếu LK"

- Yêu cầu nguyên văn: "file báo cáo kpis tháng tải về, thêm 1 sheet danh sách đơn đang bị tính thiếu linh kiện".
- Đã làm: file Excel thêm sheet thứ 3 "Đơn thiếu LK" = đúng các đơn đang tính "Có đơn thiếu" (tử số tỷ lệ). Cột: ID, Miền, Khu vực, Nhóm, Mã LK, Tên LK, SL xuất,
  Loại đề xuất, Người tạo, Ngày tạo, Mã thiếu LK, Trạng thái thiếu LK (tại giờ chốt), Lý do thiếu, Trạng thái đơn hiện tại, Mã sự cố, Thời gian xử lý (giờ).
  Xếp MB → MN → Khác, SL lớn trước; có lọc + dòng Tổng tự cộng theo bộ lọc. Sheet Hướng dẫn mô tả thêm. Không cần Tính lại (dữ liệu sẵn trong bản chụp).
- Sửa kèm lỗi định dạng số trong file (do thư viện dùng chung object style): SL hiện "2.00", ô tổng "6200.0%" → nay mỗi ô 1 bản sao style.
- Kiểm thử local: file 4 sheet; sheet mới 42 đơn, tổng SL 62 = cột "Có đơn thiếu" sheet 1; định dạng số đúng ở cả 4 sheet. Typecheck + build qua.

## 03/12/2026 — v1.592: BC KPIs tháng — sửa #VALUE! trong file Excel

- Báo lỗi (ảnh bảng "2. TỐC ĐỘ KHO XỬ LÝ"): "dữ liệu bị #N/A" — cột Tổng ra #VALUE! ở các dòng không có phiếu Không đạt (MB w48, MB w49, MN w49, Khác w47,
  dòng Tồn), kéo theo cột Tỷ lệ tốc độ xử lý hiện 0,00% (sai — vd MB w48 thực tế đạt 101/101 = 100%).
- Nguyên nhân: từ v1.588 (tô màu + viền) ô số trống được ghi chuỗi rỗng để giữ viền; công thức "O+P" gặp chuỗi rỗng → #VALUE!, IFERROR biến tỷ lệ thành 0.
  Số trên màn hình app và các cột không công thức vẫn đúng.
- Đã sửa: mọi công thức dùng SUM() (bỏ qua ô rỗng); không có mẫu số thì ô tỷ lệ để trống. Chỉ đổi file Excel, không cần Tính lại — tải lại file là đúng.
- Kiểm thử local: Tổng = SUM(O:P) đúng ở dòng có ô trống (MB w45: 1, tỷ lệ 100%), dòng Tồn chỉ có Không đạt ra 0%, Tổng cộng 16,67%. Typecheck + build qua.

## 04/12/2026 — v1.593: Đổi LK tương đương phải kiểm tồn mã mới (đơn tự sang Kế toán dù không có hàng)

- Báo lỗi nguyên văn (ảnh phiếu PMH-003457): "kiểm tra logic lỗi kho chuyển mã, đơn lại tự đẩy sang kế toán (dù không có hàng)".
- Tra D1 thật: đơn DDH-009657 (mã 2008050074, MB3) chờ hàng → 01/12 Kho bấm "Đổi LK tương đương" sang 2008050025 → hệ thống coi là "hàng đã về",
  tự duyệt, tạo phiếu riêng PMH-003457 gửi Kế toán. Mã 2008050025 ở MB3 tồn 0, còn DDH-009348 (x20) đang chờ chính mã này. 04/12 Kế toán trả về
  "chưa có hàng", đơn về chờ hàng (TLK-001743), phiếu trống tự hủy — dữ liệu đã tự về đúng, không cần sửa tay.
- Nguyên nhân: đổi mã chỉ kiểm "cùng nhóm thay thế", không kiểm tồn mã mới; form chọn mã không hiện tồn.
- Đã sửa: backend chặn `LK_TUONG_DUONG_KHONG_DU_TON` khi tồn kho công ty khu vực của đơn (cùng công thức tự duyệt) < SL đơn; form hiện "Tồn n"
  từng mã, mã không đủ bị khoá. Đổi mã đủ tồn vẫn chạy như cũ; "Hàng đã về" không đổi mã vẫn do Kho xác nhận như cũ.
- Kiểm thử: typecheck backend + frontend qua, kiểm tra dịch (thêm EN/ID cho 4 câu mới). Chưa thử trên giao diện thật (local không có ticket chờ hàng có mã tương đương).

## 04/12/2026 — v1.594: File tải phiếu xuất thêm cột Mã vận đơn + Ghi chú

- Yêu cầu nguyên văn (ảnh chi tiết PMH-003571, khung "Mã vận đơn"): "Khi tải phiếu xuất bổ sung thêm cột ghi chú, + mã vận đơn".
- Đã làm: "⬇ Tải chi tiết phiếu" có 3 cột tên tiếng Việt ngay sau "Kho xuất": Mã vận đơn, Ghi chú Kho gửi KTV (ghi chú Kho nhập lúc gửi thùng), Ghi chú phiếu
  (trước đó mã vận đơn / ghi chú nằm cuối file với tên khoá thô, không có ghi chú gửi KTV). "⬇ Tải chi tiết đơn" và nút tải danh sách đơn trong chi tiết phiếu
  thêm Mã vận đơn + Ghi chú Kho gửi KTV của phiếu chứa đơn, ngay sau cột mã phiếu. Backend danh sách phiếu trả thêm `ghi_chu_gui_ktv`.
- Kiểm thử: typecheck backend + frontend, build qua; đối chiếu D1 thật: mã phiếu của đơn = `pxk.ma_xuat_kho` (1.561 phiếu khác id) nên map theo cả 2.
  Chưa bấm tải thử trên production.

## 05/12/2026 — v1.595: Số dư quỹ lọc theo kỳ (từ ngày – đến ngày) + tải Excel theo kỳ

- Yêu cầu nguyên văn (ảnh tab Quỹ & chuyển tiền › Số dư quỹ): "thêm cái lọc số dư từ ngày nào đến ngày nào rồi tải".
- Đã làm: tab Số dư quỹ thêm ô "Số dư từ ngày … đến ngày" (+ nút "× Bỏ lọc ngày"). Có chọn ngày → bảng thêm 4 cột Đầu kỳ / Tăng trong kỳ / Giảm trong kỳ /
  Cuối kỳ, cột "Quỹ dư" đổi tên "Quỹ dư hiện tại"; "Chỉ người có quỹ dư" lọc theo số dư cuối kỳ. "⬇ Tải Excel" thêm cột Kỳ, Số dư đầu kỳ, Tăng, Giảm,
  Số dư cuối kỳ, Số giao dịch trong kỳ, tên file `so_du_quy_<từ>_<đến>.xlsx`. Bỏ trống "từ" = từ đầu, bỏ trống "đến" = đến nay.
- Backend: `GET /api/quy-ktv/so-du-ky?tu=&den=` — tính từ Sổ quỹ (`quy_ktv_giao_dich`, giờ VN), cùng phạm vi xem như tab.
- Kiểm thử: typecheck backend + frontend, kiểm tra dịch (thêm EN/ID). Chạy câu SQL trên D1 local ra đúng; D1 thật: 334 quỹ, tổng Sổ quỹ = Quỹ dư ở cả 334
  (0 lệch) nên Cuối kỳ (đến hôm nay) khớp Quỹ dư hiện tại. Chưa bấm thử trên giao diện production.

## 05/12/2026 — v1.596: Sổ quỹ hiện "Tiền theo đơn" + lọc ngày, tìm mã, thẻ tổng theo kỳ cho Kế toán

- Yêu cầu nguyên văn: "1. check giúp tôi trong mục mã phiếu này "PMH-002286" có linh kiện bên trong đã thanh toán, nhưng khi check trong mục sổ quỹ
  lại không tìm thấy => rất khó quản lý. 2. Với kế toán, họ muốn khi xem "Sổ quỹ" (theo filter và lọc ngày): cần số chuyển trong kỳ, số đã lên đơn,
  số còn treo theo linh kiện hết hàng, số dư cuối".
- Tra D1 thật PMH-002286 (KTV maianhtuan36): 24/10 quỹ trừ 399.500đ trả PMH-001265 (2 đơn) → cùng ngày đơn DDH-003358 rời PMH-001265 mang theo
  199.750đ (hết hàng) → 10/11 hàng về, đơn vào phiếu mới PMH-002286 mang theo 199.750đ. Tiền không đi qua quỹ nên Sổ quỹ không có dòng nào ghi
  PMH-002286. Dữ liệu tiền đúng, chỉ thiếu dấu vết. Toàn hệ có 703 lần như vậy (≈ 466,5 triệu, từ 01/10).
- Đã làm (1): Sổ quỹ thêm dòng loại "Tiền theo đơn (không qua quỹ)" lấy từ log phiếu: Biến động 0 (kèm số tiền đơn mang theo), Số dư sau "—",
  cột Phiếu hiện "phiếu cũ → phiếu mới" (bấm mở được); có ô "Tìm mã phiếu / mã đơn"; chọn được riêng loại này. Không ghi thêm gì vào quỹ.
- Đã làm (2): Sổ quỹ thêm lọc Từ – Đến ngày (áp cho bảng, file Excel, thẻ tổng) + thẻ "Tổng theo kỳ": Số dư đầu kỳ · Chuyển vào quỹ trong kỳ ·
  Đã lên đơn · Còn treo — LK hết hàng · Số dư cuối kỳ, kèm dòng công thức. Thẻ "nơi tiền đang nằm" cũ chuyển vào "▾ Xem chi tiết".
- Kiểm thử: typecheck + build; chạy câu SQL trên D1 thật: tìm PMH-002286 ra dòng tiền theo đơn 199.750đ từ PMH-001265; tháng 11 toàn hệ
  đầu kỳ 68.739.388 + chuyển vào 1.139.969.984 + điều chỉnh 636.880.566 − trả phiếu 1.346.932.019 = cuối kỳ 498.657.919 (khớp); treo 68.159.250 (79 đơn).
  Local: thẻ tổng + dòng tiền theo đơn hiện đúng. Chưa bấm thử trên production.

## 05/12/2026 — v1.597: Sổ quỹ thêm thẻ "Tiền ngoài vào quỹ / điều chỉnh"

- Câu hỏi nguyên văn (ảnh Sổ quỹ lọc 01/11–30/11): "sao số dư cuối kỳ lại cao vụt lên như vậy?"
- Tra D1 thật: số cuối kỳ đúng. Tháng 11 có 636,9 triệu điều chỉnh, gồm 100 khoản "Tiền ngoài vào quỹ" 639,8 triệu (01/11: 65 khoản 397,3 triệu,
  phần lớn "Nhập quỹ dư đến 29.10.2026" — đưa quỹ dư cũ vào app; 30/11: 9 khoản 118,8 triệu; 18/11: 17 khoản 58,4 triệu có "Trừ lương T10/2026")
  + 8 điều chỉnh tay (+1,8 / −4,8 triệu). Khoản này chỉ nằm ở dòng chữ nhỏ nên 5 thẻ không cộng ra số cuối.
- Đã làm: thêm thẻ thứ 6 "Tiền ngoài vào quỹ / điều chỉnh" (đếm số khoản tiền ngoài / điều chỉnh tay / hoàn tiền KTV); các thẻ có dấu + / − / = để đọc
  liền 1 phép tính; khi đang tìm mã hoặc lọc loại thì ghi chú "thẻ tính theo người + ngày đang lọc, không theo ô tìm / loại".
- Kiểm thử: typecheck + build; xem giao diện local. Chưa bấm thử trên production.

## 2026-12-06 — v1.598: Cổng tốc độ xử lý cho App Mục tiêu (`GET /api/partner/v1/toc-do`)

- Yêu cầu (nguyên văn): "https://muctieu.web.app/thiet-ke/viec-nho-anh-thai.html triển khai api cho giám đốc theo yêu cầu này" → "Làm tiếp 2 cổng"
  (việc 2: cổng `/v1/toc-do` — tốc độ xử lý theo người × bước, cho mục tiêu BS-13 duyệt đơn đặt LK, BS-14 xử lý đơn trả hàng).
- Đã làm: `lib/tocDoDoiTac.ts` + route ở `routes/partnerApi.ts`; dùng lại luật lượt của màn "Tốc độ xử lý" (`slaMetrics.ts`, thêm `batDau` + hàm chỉ quét
  2 bảng log duyệt đơn / trả hàng); đúng hạn / trễ so `tinhHan(mốc vào, sla_buoc)`; `ton_ceo` từ `vi_pham` Tồn CEO còn kẹt theo `nguoi_phu_trach`.
  Lưu 1 bản / ngày / khoảng trong `precomputed_cache`. Tài liệu đối tác lên 2.8 (mục 4.20) — bản này đã có 4.18 `/v1/vi-pham`, 4.19 `/v1/danh-sach-ton` (việc 1).
- Kiểm thử local (khoá thử, đã xoá): thiếu khoá 401; 2026-02-30 → 400; tu > den → 400; khoảng 08–12/2026 ra đúng khung (dữ liệu local ít). Typecheck.
- Còn lại: Admin tạo khoá đối tác "App Mục tiêu" ở Cài đặt › API đối tác và gửi riêng.
- **Đã lên bản thật** 06/12/2026 · v1.598 · commit `0a54ee2`; `npm run deploy` (Version ID 001d1b19). Kiểm thật: thiếu / sai khoá → 401.

## 07/12/2026 — v1.599: Sửa lỗi KTV không gửi được "Báo nhận thiếu" trên điện thoại

- Báo lỗi nguyên văn (ảnh form PMH-003524 trên iPhone, nút "Gửi báo cáo" mờ): "bug: không tạo được yc thiếu hàng".
- Vì sao bị: bảng trong form có 4 cột, tên linh kiện rộng nên cột "SL thực nhận" (ô nhập) bị đẩy ra ngoài màn hình điện thoại. KTV không thấy
  ô để sửa 4 → 2, SL nhận vẫn = SL xuất → máy coi là không thiếu → khoá nút; lý do khoá chỉ nằm trong tooltip, điện thoại không hiện.
- Đã làm: đổi thứ tự cột Mã LK · SL xuất · SL thực nhận · Tên linh kiện; thêm dòng hướng dẫn "xuất 4, nhận 2 → nhập 2"; lý do nút bị khoá hiện
  thành chữ đỏ ngay trên nút. Không đổi luật báo thiếu / backend.
- Kiểm thử: typecheck frontend, kiểm tra dịch (câu mới đủ EN/ID), build. Chưa bấm thử trên điện thoại thật.
- **Đã lên bản thật** 07/12/2026 · v1.599 · commit `8120f5f`; `npm run deploy` (Version ID 2476a3f3).

## 2026-12-07 — v1.600: API Kho cho khovan (Giao nhận tại kho — nhận hàng trả TRA-)

- Yêu cầu (nguyên văn, chủ hệ thống ở repo khovan): "nếu hàng gửi về trả hàng thì đẩy sang app đặt linh kiện" (Giao nhận tại kho 1 lần thao tác) → duyệt kế hoạch GĐ0 + GĐ1 ("Duyệt, làm theo"); chốt "hàng trả = chỉ thùng TRA-". Kế hoạch: repo khovan `KE_HOACH_GD0_GD1.md`.
- Đã làm (`routes/partnerKho.ts`, cùng khoá `KHOVAN_PARTNER_API_KEY`, chỉ THÊM):
  - `GET /api/khovan-partner/kho-action/ping`; `GET /tra-hang/cho-kho?q=&ktv=` (dòng trả hàng "Cho kho xac nhan" có mã thùng TRA-, kèm cờ quá hạn + đơn quá 10 ngày); `GET /ly-do-cham` (danh mục lý do chậm "Mua hàng").
  - `POST /tra-hang/:maThung/kho-xac-nhan` nhận `actor_email` → nạp tài khoản bằng `taiAppUserTheoEmail` (không tự tạo tài khoản; lỗi → `UNKNOWN_ACTOR`) rồi chạy ĐÚNG `applyTraHangLog` như Kho bấm trên app (kiểm quyền Kho, `so_luong_thuc_nhan` = SL thực tế, `ly_do_cham_id` khi quá hạn, CAS). Không có `actor_email` = đường cũ.
  - `applyTraHangLog` (`routes/traHang.ts`) chỉ thêm `export`, không đổi logic.
- Kiểm thử: typecheck backend + frontend. Chưa chạy thử local / thật API mới (sẽ thử với hàng trả thật đầu tiên qua khovan).
- Việc còn dở: tắt `KHOVAN_TAM_DUNG` sau khi khoá khovan ↔ app này kiểm tra xanh (admin dán khoá ở khovan › Kết nối hệ thống).
- **Đã lên bản thật** 07/12/2026 · v1.600 · commit `68351f6`; `npm run deploy` (Version ID 3059bae4). /api/khovan-partner/kho-action/ping không khoá trả 401.

## 07/12/2026 — v1.601: Thiết kế lại "Công nợ › Xem chi tiết" — tìm, lọc, sắp xếp, tải Excel

- Yêu cầu (nguyên văn): "Thiết kế lại màn hình giao diện "Công nợ" — 1. Khi xem chi tiết công nợ thêm các chức năng tìm kiếm lọc, filter và tải danh sách cho người dùng tra cứu".
- Đã làm (chỉ frontend, không đổi API / luật tính công nợ):
  - Popup chi tiết công nợ 1 KTV: hàng công cụ trên cùng (ô tìm mã / tên hàng / ĐVT không dấu, "x / y dòng", Xóa lọc, "⬇ Tải Excel"); phễu lọc trên mọi tiêu đề cột
    (cột chữ = tick chọn nhiều có ô tìm + số dòng; cột số = khoảng Từ – Đến) + sắp xếp tăng / giảm; chip cột đang lọc; dòng tổng theo dòng đang lọc.
  - Tải Excel = đúng các dòng đang lọc, đủ 11 cột, tên file `cong_no_<mã KTV>_<ngày VN>.xlsx`.
  - Điện thoại: bảng chuyển thành thẻ (mã + công nợ thực tế, tên + ĐVT, Cuối kỳ · Đã trừ · Tồn còn lại · Hỗ trợ 0đ) để cột quan trọng không bị đẩy khỏi màn hình;
    chip lọc 1 hàng cuộn ngang; tóm tắt công nợ thu gọn, "▾ Xem chi tiết" để xổ.
  - Component dùng chung `LocCot.tsx` mở rộng chế độ lọc trên máy (`giaTriClient`, `kieuSo`, `cuonNgang`) + `lib/locCotClient.ts`; các màn đang lọc phía server không đổi.
  - Không có lọc ngày: dòng chi tiết là từng mã hàng, không có cột ngày (kỳ = kỳ import MISA).
- Kiểm thử: typecheck frontend + backend, kiểm tra dịch (34 câu mới đủ EN/ID), `npm run build`. Chạy local (dữ liệu thử 8 dòng, đã xoá sau khi thử): tìm "ban phim" → 1/9;
  lọc ĐVT Sợi + Tuýp → 3/9; thêm Cuối kỳ ≥ 3 → 2/9, chip hiện "Cuối kỳ (≥ 3)"; Excel tải về đúng 2 dòng + 11 cột; 375px dạng thẻ, không tràn ngang.
- **Đã lên bản thật** 07/12/2026 · v1.601 · commit `278b6b7`; `npm run deploy` (Version ID 6c2ae776). Bản thật trả APP_VERSION 1.601.

## 08/12/2026 — v1.602: Form tạo đơn — dòng TRỪ CÔNG NỢ không hiện "hết hàng" theo kho công ty

- Yêu cầu (nguyên văn): "logic đơn trừ công nợ là đơn không cần hàng tồn kho, sao vẫn thấy báo kho không có hàng và báo ktv khi lên đơn" → "Ừ, sửa luôn".
- Tra cứu: máy duyệt đã đúng — TRỪ CÔNG NỢ chỉ đối chiếu tồn kho công nợ của KTV (`danhGiaPhieu`); 112 đơn từ 01/11 không đơn nào chờ hàng / chờ thanh toán.
  Chỗ gây hiểu nhầm: chip "Có thể thay thế bằng" (`ThayTheGoiY`) hiện "x123" / "hết hàng" theo kho công ty cho MỌI dòng, kể cả TRỪ CÔNG NỢ.
- Đã làm: `TaoDonTab.tsx` — dòng TRỪ CÔNG NỢ không truyền khu vực → chip không kèm số tồn kho công ty (gợi ý mã thay thế vẫn giữ). Chặn "tồn kho công nợ của KTV không đủ" giữ nguyên (luật đã chốt).
- Kiểm thử: typecheck frontend, `npm run build`.

- **Đã lên bản thật** 08/12/2026 · v1.602 · commit `2d74483`; `npm run deploy` (Version ID 6a7402ed).

## 08/12/2026 — v1.603: Demo giao diện mới phong cách Apple (bật bằng `?gd=moi`)

- Yêu cầu (nguyên văn): "tạo demo chuyển toàn toàn bộ giao diện app sang giao diện mới theo skill apple hiện có. đảm bảo 100% chức năng hiện tại phải có đủ
  trên giao diện mới. ap dụng chuẩn theo các chức năng hiện có để xây dựng bản demo. ko tự đoán" + (giữa chừng) "có thể từ bản demo áp dụng nhanh sang luôn".
- Đã làm: khung 3 cột Apple (`gd/KhungApple.tsx`) + token Apple (`gd/apple.css`, chỉ áp khi `html.gd-moi`) + công tắc `gd/cheDo.ts` (mặc định TẮT).
  `App.tsx` dùng chung 1 khối nội dung module / popup toàn cục / banner cho cả 2 khung → đủ chức năng. Dịch EN / ID cho câu mới.
  Danh mục đối chiếu 20 nhóm chức năng: `docs/DEMO_GIAO_DIEN_APPLE.md`.
- Kiểm thử: typecheck frontend, build, kiểm tra dịch; local 1440×900 bấm đủ 15 màn (không lỗi, không tràn, thanh trên 1 dòng), bộ lọc đơn, tấm chi tiết PXK;
  390×844 tấm ⊞, menu tài khoản, màn Đơn hàng dạng thẻ, không tràn ngang.
- Việc còn dở: chưa chuyển bảng từng màn sang `BangDemo`, nút tác động xuống thanh đáy, `<select>` lọc 1 giá trị → chọn nhiều. Áp dụng cho mọi người = `MAC_DINH = true`.
- **Đã lên bản thật** 08/12/2026 20:13 · v1.603 · commit `10e2faa`; `npm run deploy` (Version ID 3c104c6c). Mặc định vẫn giao diện cũ; xem demo: thêm `?gd=moi` vào địa chỉ app.

## 09/12/2026 — v1.604: Giao diện mới — rà soát từng màn + làm lại từng màn

- Yêu cầu (nguyên văn): "giao diện vẫn chưa chuyển đổi hoàn toàn => rà soát lại từng màn hình và kiểm tra với skill giao diện apple => xác định các phân chưa đạt"
  → (chọn) "Làm lại từng màn".
- Rà soát: đo tự động 86 màn + tab con (1440px) và 14 màn (390px), chụp 12 màn → `docs/RA_SOAT_GIAO_DIEN_APPLE.md`.
- Đã làm: cơ chế chuyển chỗ dùng chung `gd/oDich.tsx` (Tabs → cột 2 / thanh trên, LenTren, BoLocTren, LenDay, KhungHangLoat, LenCot2), nút ⧉ sao chép mọi mã
  (`gd/maCopy.ts`), lọc cột client `lib/useLocClient.tsx`, ô chọn nhiều dùng chung; áp cho 15 màn (Trang chủ, Thiếu hàng, Hàng trả, Đơn hàng, Phiếu xuất,
  Bảng giá 5 tab, Công nợ 4 bảng, Danh sách KTV 3 tab, Quỹ 9 tab, Báo cáo tốc độ, BC KPIs, Vi phạm, Luồng, Cài đặt, Người dùng 7 tab). Backend nhận nhiều giá trị
  nối "|" (users, etx-nhan-su, quy-ktv, khach-le, bao-cao-toc-do) — 1 giá trị như cũ. Giao diện cũ không đổi (component vẽ tại chỗ khi không bật `?gd=moi`).
- Kiểm thử: typecheck frontend + backend, kiểm tra dịch (câu mới đủ EN/ID), build; local: bấm thử ⧉ (chép đúng mã, không mở dòng), lọc cột Tồn kho KTV,
  tấm "≡ Bộ lọc" Bảng giá, thanh đáy Phiếu xuất (nút chính đúng màn), 14 màn điện thoại không tràn ngang, thanh đáy điện thoại sát đáy; đo lại 86 màn.
- Còn lại: lọc cột trên bảng phân trang server (cần backend), vài bảng cấu hình nhỏ — xem báo cáo rà soát.
- **Đã lên bản thật** 09/12/2026 08:07 · v1.604 · commit `5996e19`; `npm run deploy` (Version ID d5582e93). Không có migration. Mặc định vẫn giao diện cũ; xem: thêm `?gd=moi`.

## 09/12/2026 — v1.605: Giao diện mới — lọc + sắp xếp trên tiêu đề cột cho các bảng còn thiếu

- Yêu cầu (nguyên văn): "Làm tiếp lọc cột".
- Đã làm:
  - Bảng phân trang SERVER (backend `lib/locCot`: `cf` / `cs` / `cd` + danh sách giá trị kèm số dòng): KTV hiện trường / Danh sách KTV (`/settings/ktv-lien-he/gia-tri-loc`),
    Chờ duyệt / Đã duyệt / Nhân viên văn phòng (`/users/gia-tri-loc`), Lịch sử đăng nhập, ETX nhân sự; Quỹ: Khoản chuyển tiền, Sổ quỹ, Nộp tiền, Hoàn tiền, Tiền ngoài,
    KH lẻ (cùng API danh sách, có `?cot=` thì trả giá trị); KTV báo nhận thiếu. Tải Excel của các bảng này đi kèm bộ lọc cột.
  - Bảng tải hết về máy (`lib/useLocClient`): Số dư quỹ, Cài đặt (Lý do chậm, Loại chiết khấu, Khu vực, API đối tác), Vi phạm (Theo bộ phận, Theo người, Cấu hình SLA),
    Combo, BC KPIs (các tháng đã có bản chụp), Báo cáo tốc độ (bảng xếp hạng từng giai đoạn), Giám sát phụ trách.
  - Hook dùng chung mới `frontend/src/lib/useLocServer.tsx`.
- Giữ không lọc (có lý do, ghi ở báo cáo rà soát): danh sách Thiếu hàng (gộp 2 nguồn TLK + THB trộn trong bộ nhớ), 2 bảng pivot BC KPIs (có dòng cộng theo miền, giống Excel),
  bảng tổng quan Báo cáo tốc độ (14 dòng cố định), bảng con trong thẻ nhóm Linh kiện thay thế, bảng phụ trong khối "Đơn tồn theo KTV" của Trang chủ.
- Kiểm thử: typecheck frontend + backend; local: lọc "Vai trò" bảng KTV (27 → 13 dòng đúng KTV), lọc "Kết quả" Khoản chuyển tiền (giá trị server cộng đúng 10 dòng, chọn "Đã hủy" → 4 dòng);
  đo lại mọi màn: bấm thử 1 nút lọc mỗi bảng.
- **Đã lên bản thật** 09/12/2026 13:35 · v1.605 · commit `f1e27bb`; `npm run deploy` (Version ID 1d4c9168). Không có migration.

## 09/12/2026 — v1.606: Lọc + sắp xếp trên tiêu đề cột cho danh sách Thiếu hàng (gộp TLK + THB)

- Yêu cầu (nguyên văn): "Làm Thiếu hàng".
- Đã làm: `GET /dat-mua-lk/thieu-lk` nhận `cf` / `cs` / `cd` và `?cot=`; mỗi cột khai báo biểu thức cho CẢ 2 nguồn (`TLK_COT_LOC` trên thieu_lk + đơn gốc,
  `THB_COT_LOC` trên thieu_hang_bh); danh sách giá trị = gộp 2 nguồn, cộng số dòng; sắp xếp: mỗi nguồn trả kèm `__sx`, trộn chung trong bộ nhớ theo giá trị đó.
  Số đếm cột trạng thái (`/thieu-lk-status-counts`) và file "Tải Excel" cũng theo bộ lọc cột. 12 cột: Linh kiện, Nguồn tiếp nhận, Mã LK, Nhóm LK, Loại, TN báo, Ngày báo,
  Ngày dự kiến có hàng, Ngày hàng về, Trạng thái, Đơn hàng, Lý do TN báo (cột "Kho công ty" / "Loại chiết khấu" tính trong bộ nhớ — chưa lọc).
- Kiểm thử: typecheck frontend + backend; local: giá trị "Nguồn" API đối tác 42 + App đặt LK 34 = 76 (khớp "Tất cả"); chọn "API đối tác" → cột trạng thái "Tất cả" 42,
  mọi dòng đúng nguồn; sắp "Ngày báo" A→Z đúng tăng dần; gọi đủ 12 cột (giá trị + sắp xếp) đều 200; biểu thức THB chạy hợp lệ trên DB local (local chưa có ticket THB
  nên chưa thử trộn 2 nguồn bằng dữ liệu thật).
- **Đã lên bản thật** 09/12/2026 14:02 · v1.606 · commit `8f3f25e`; `npm run deploy` (Version ID 4f6d01a4). Không có migration.

## 09/12/2026 — v1.607: Giao diện mới — sửa thiếu tab / cột / chữ theo cỡ màn laptop, điện thoại

- Yêu cầu (nguyên văn): "kiểm tra lại các giao diện lỗi hiện thiếu tab, cột, text khi chuyển đổi ở các màn hình laptop, điện thoại khác nhau".
- Đã làm: laptop < 1280px thu cột 2 thành tấm nổi (nút mang tên mục đang chọn); vùng tab / công cụ / thanh đáy bị khuất có nút cuộn ‹ ›; thanh đáy điện thoại 1 hàng
  cuộn ngang; cột ẩn theo cỡ màn luôn hiện trong khung mới; thẻ điện thoại có "▾ Xem thêm n mục"; điện thoại có hàng chip lọc cột; không hiện thanh đáy trống.
  Bảng lỗi + cách sửa: `docs/RA_SOAT_GIAO_DIEN_APPLE.md` mục 10.
- Kiểm thử: typecheck + build; đo mọi màn ở 1920 / 1440 / 1366 / 1280 / 1024 / 800 / 768 / 360 px (tràn trang, phần khuất không có nút cuộn, chữ bị cắt, số cột bảng).
- Còn dở: bảng Báo cáo tốc độ / BC KPIs trên điện thoại vẫn cuộn ngang; chưa thử trên máy thật.
- **Đã lên bản thật** 09/12/2026 14:45 · v1.607 · commit `15482e8`; `npm run deploy` (Version ID d6d49ef3). Không có migration.

## 09/12/2026 — v1.608: Tab cấp 2 chuyển vào cột 2 (menu phụ) + sửa tấm Thông báo bị cụt

- Yêu cầu (nguyên văn): "chuyển tab top sang menu phụ 2"; "chức năng thông báo bị bug".
- Đã làm: tab con (cấp 2) không còn trên thanh trên — nằm trong cột 2, lõm ngay dưới mục đang chọn; laptop hẹp nút cột 2 ghi "mục › tab con".
  Tấm Thông báo (và mọi tấm trượt Drawer) vẽ ra ngoài cùng trang → hiện đủ chiều cao (trước chỉ hiện dòng "Thông báo" vì bị neo vào thanh trên kính mờ).
- Kiểm thử: typecheck + build; local: Thiếu hàng › KTV báo nhận thiếu 9 tab con trong cột 2, bấm đổi được; quét 15 màn thanh trên 0 tab; tấm Thông báo cao đủ màn.

- **Đã lên bản thật** 09/12/2026 16:56 · v1.608 · commit `e448268`; `npm run deploy` (Version ID 8524de48). Không có migration.

## 09/12/2026 — v1.609: Số đếm một kiểu viên đỏ + rà soát 100% giao diện so với skill Apple

- Yêu cầu (nguyên văn): "1. chuyển về chung 1 dạng giao diện đếm màu đỏ 2. rà soát lại sao giao diện vẫn có chỗ kiểu này, chỗ kiểu khác. hãy rà lại 100% giao diện hiện tại. so sánh với skill apple => phân tích vấn đề còn tồn đọng => đưa phương án".
- Đã làm: số đếm cột 2 / tab / menu trạng thái về viên đỏ (ẩn 0) ở Thiếu hàng (menu trạng thái + nút lọc nhanh Mã LK), KTV báo nhận thiếu, Hạn mức dự trữ, Công nợ đối tác, Nộp tiền, Hoàn tiền.
  Rà soát 64 màn (script đo + ảnh) → báo cáo 11 nhóm tồn đọng + phương án 6 đợt ở `docs/RA_SOAT_GIAO_DIEN_APPLE.md` mục 12.
- Kiểm thử: typecheck + build; local: Thiếu hàng menu trạng thái + 4 nút lọc nhanh hiện viên đỏ, số 0 ẩn; KTV báo nhận thiếu / Hạn mức không còn "(0)".
- Còn dở: các đợt 1–6 của phương án chờ anh chốt; 2 câu cần chốt (bảng con không lọc, tiêu đề cột viết hoa).

- **Đã lên bản thật** 09/12/2026 17:15 · v1.609 · commit `78c745c`; `npm run deploy` (Version ID 7307b576). Không có migration.

## 09/12/2026 — v1.610: Phương án rà soát giao diện — đợt 1 (số đếm, tiêu đề, nút vuông) + đợt 2 (lọc nhanh vào cột 2)

- Yêu cầu (nguyên văn): "Làm cả 6 đợt".
- Đã làm: component số đếm chung `SoDem` (viên đỏ, ẩn 0) cho mọi chỗ còn lệch; tiêu đề Đơn hàng / Phiếu xuất / Hàng trả = tên màn, "Cần làm n" thành nút viên; nút ▼ tròn;
  khối "Người nhận hàng" vào cột 2; lọc nhanh Thiếu hàng thành nhóm "LỌC NHANH" cột 2; Vi phạm bỏ 3 ô đếm trùng, số lên mục cột 2.
- Kiểm thử: typecheck + build; local 1440px: Đơn hàng / Phiếu xuất tiêu đề + nút Cần làm + khối Người nhận hàng ở cột 2; Thiếu hàng nhóm Lọc nhanh; Vi phạm số đỏ trên Chờ giải trình / Tồn CEO.

- **Đã lên bản thật** 09/12/2026 23:39 · v1.610 · commit `28fcd2f`; `npm run deploy` (Version ID 0e58d453). Không có migration.

## 09/12/2026 — v1.611: Phương án rà soát giao diện — đợt 3 (thẻ số một kiểu) + đợt 4 (dòng mô tả thành nút "i")

- Yêu cầu (nguyên văn): "Làm cả 6 đợt" (tiếp).
- Đã làm: thẻ số mọi màn (Trang chủ, Quỹ, Công nợ…) một kiểu thẻ trắng + icon màu nhỏ, lưới tự xuống hàng (Trang chủ hết cảnh chữ xuống dòng từng chữ);
  25 dòng mô tả xám đầu trang thành nút "i" cạnh tiêu đề (bấm xem).
- Kiểm thử: typecheck + build; local 1440px: Trang chủ 2 hàng thẻ 7 ô, nhãn ≤ 2 dòng; Quỹ 3 thẻ trắng; Vi phạm nút "i" mở đúng nội dung, bảng lên sát đầu trang.

- **Đã lên bản thật** 09/12/2026 23:46 · v1.611 · commit `387db88`; `npm run deploy` (Version ID ec4eae81). Không có migration.

## 09/12/2026 — v1.612: Phương án rà soát giao diện — đợt 5 (hộp xác nhận + ô chọn kiểu Apple)

- Yêu cầu (nguyên văn): "Làm cả 6 đợt" (tiếp).
- Đã làm: thay 31 hộp xác nhận + 5 hộp hỏi lý do của trình duyệt bằng hộp dùng chung kiểu Apple (cả giao diện cũ); ô chọn `<select>` giao diện mới một kiểu iOS.
- Kiểm thử: typecheck + build; local: Cài đặt › Loại đề xuất bấm ✕ → hộp "Xác nhận" kiểu Apple, nút Đồng ý đỏ, bấm Huỷ đóng, không xoá; ô chọn nền xám mũi tên mảnh.

- **Đã lên bản thật** 09/12/2026 23:53 · v1.612 · commit `f73ea14`; `npm run deploy` (Version ID 5f78e9a4). Không có migration.

## 10/12/2026 — v1.613: Phương án rà soát giao diện — đợt 6 (popup + điện thoại)

- Yêu cầu (nguyên văn): "Làm cả 6 đợt" (đợt cuối).
- Đã làm: 99 popup + 7 tấm trượt một kiểu Apple (tiêu đề kính mờ, nút đóng tròn, điện thoại thành tấm đáy); sửa 2 lỗi tìm ra khi rà: (1) hiệu ứng mờ của
  giao diện mới đặt trên lớp phủ popup có thể làm mất danh sách gợi ý trong ô nhập popup; (2) thẻ số trên điện thoại bị bóp còn 29px (lỗi của v1.611).
- Kiểm thử: typecheck + build; local 1440px popup bo 20, nút đóng tròn, lớp phủ không mờ trực tiếp; 375px + 390px: 14 màn không tràn, không cắt chữ; tấm đáy đúng; Trang chủ điện thoại thẻ 2 cột.
- Còn lại: 2 câu cần anh chốt (bảng con không lọc cột; tiêu đề cột viết hoa hay không) — đang giữ nguyên hiện trạng; chưa thử trên máy thật.

- **Đã lên bản thật** 10/12/2026 00:38 · v1.613 · commit `783bcfc`; `npm run deploy` (Version ID 3a158b5c). Không có migration.

## 10/12/2026 — v1.614: Linh kiện thay thế — 51 bảng con thành 1 bảng có lọc cột

- Yêu cầu (nguyên văn): "sao nhiều bảng vậy? các bảng này khác gì nhau" → "Đổi thành 1 bảng".
- Đã làm: bỏ kiểu mỗi nhóm 1 thẻ + 1 bảng nhỏ; thành 1 bảng phẳng mỗi dòng 1 mã, có cột Nhóm, lọc + sắp xếp kiểu Excel 7 cột; Sửa / Xoá nhóm ngay trên dòng.
- Kiểm thử: typecheck + build; local 1440px: 1 bảng, 163 mã / 51 nhóm, 7 nút lọc; lọc Trạng thái bỏ "Chưa có trong danh mục" → 2 mã / 1 nhóm, đếm trên thanh trên đúng.

- **Đã lên bản thật** 10/12/2026 00:43 · v1.614 · commit `6212bc9`; `npm run deploy` (Version ID 9474c0e0). Không có migration.

## 10/12/2026 — v1.615: BC KPIs tháng — tab "Năng suất theo vai trò"

- Yêu cầu (nguyên văn): "trong báo cáo KPIs thêm 1 tab nữa báo cáo năng suất xử lý theo từng vai trò (đếm theo số đơn xử lý cho từng luồng) ví dụ kế toán:
  tháng 11: tổng xử lý thao tác: 100, duyệt phiếu, 80, từ chối 10... tốc độ trong sla: 80%, số đơn quá hạn không giải trình: 10" + "cho phép tải về, 3 sheet
  báo cáo, chi tiết, hướng dẫn giống các báo cáo kpis đang có".
- Đã làm: BC KPIs tháng thành 2 tab (KPIs Kho · Năng suất theo vai trò). Tab mới đếm lượt mỗi bước SLA (12 bước của màn Vi phạm) được xử lý trong tháng,
  chia Duyệt / hoàn thành · Từ chối · Hủy khi chờ, tỷ lệ trong SLA, TB giờ làm việc, quá hạn đã / chờ / không giải trình; theo vai trò → bước và theo người.
  Tải Excel 3 sheet: báo cáo, chi tiết từng lượt, hướng dẫn.
- Kiểm thử: typecheck BE + FE; local tháng 11: 12 lượt, thẻ / bảng / Excel khớp nhau, tab KPIs Kho vẫn chạy.
- Còn lại: chưa đo tốc độ trên dữ liệu thật; cách hiểu "Hủy khi chờ không tính", "chưa có ghi nhận vi phạm = không giải trình" cần anh xác nhận.


- **Đã lên bản thật** 10/12/2026 · v1.615 · commit `8b37be0`; `npm run deploy` (Version ID 8cfb99e6). Không có migration.

## 10/12/2026 — Mở lại phiếu trả hàng PTL-004168 bị Kế toán hủy nhầm (migration 0139, không đổi code)

- Yêu cầu (nguyên văn): "\"PTL-004168\" bị hủy nhầm, giờ tôi muốn đẩy lại sao chưa có chức năng".
- Tra dữ liệu thật: phiếu trả hàng 3 đơn (DDH-011079 / 011084 / 011085, TRẢ HÀNG CÔNG NỢ), đã có mã MISA, Kế toán hủy 10/12 16:18 kiểu "không còn nhu cầu"
  (ghi chú "hủy đơn do đặt sai đối tượng") → 3 đơn bị hủy theo. App chưa có nút mở lại phiếu Kế toán hủy.
- Đã làm: migration 0139 có điều kiện — phiếu về "Chờ kế toán", 3 đơn về "TN đã duyệt", ghi log. Không có tiền / quỹ dính vào phiếu.
- Còn lại: anh chốt làm nút → v1.616 (mục dưới).

## 10/12/2026 — v1.616: Nút "↩ Mở lại phiếu" cho phiếu Kế toán hủy

- Yêu cầu (nguyên văn): "Làm nút này".
- Đã làm: chân chi tiết phiếu "Kế toán hủy" có ô lý do + "↩ Mở lại phiếu" (TN / Kế toán 24h, Admin không giới hạn). Phiếu về bước trước khi hủy, đơn bị hủy theo phiếu
  về "TN đã duyệt", lấy lại tiền đã hoàn về quỹ (quỹ thiếu → chờ KTV chuyển phần thiếu). Không mở được thì hiện lý do (phiếu lỗi / trống, đơn đã đổi, quá hạn).
- Kiểm thử: typecheck BE + FE, đủ bản dịch EN / ID; local 7 trường hợp API (đủ tiền, thiếu tiền, phiếu lỗi, quá 24h, Admin, mở 2 lần, thiếu lý do) + bấm thật trên giao diện.
- Còn lại: chưa thử trên điện thoại.

- **Đã lên bản thật** 10/12/2026 · v1.616 · commit `0e56a27`; `npm run deploy` (Version ID cfbf247d). Không có migration.

## 11/12/2026 — v1.617: Cột "VAT (%)" trong danh mục linh kiện, áp vào file import MISA

- Yêu cầu (nguyên văn): "thêm trong mục quản lý danh sách linh kiện cột chiết khấu VAT: cho phép sửa, mặc định tất cả 8%. riêng mã "2013080187" = 10%.
  cho phép kế toán, Admin sửa VAT. => VAT này áp dụng khi tải file import misa".
- Đã làm: migration 0140 thêm cột VAT cho linh kiện (mọi mã 8, mã 2013080187 = 10, mã mới tự 8). Bảng giá › Danh mục có cột "VAT (%)": Kế toán / Admin sửa ngay
  trên ô (Enter hoặc rời ô để lưu, 0–100), vai trò khác chỉ xem. File import MISA mẫu Bán hàng: % thuế GTGT, đơn giá chưa thuế, tiền thuế tính theo VAT của từng mã
  (trước cố định 8%). Mẫu CN, hỗ trợ / Chuyển kho không đổi.
- Kiểm thử: typecheck BE + FE; local: sửa ô VAT trên bảng (lưu 200, không mở nhầm tấm chi tiết), nhập 150 bị chặn; tải MISA Bán hàng 1 phiếu (150.000đ / 3 cái):
  VAT 10 → đơn giá chưa thuế 45.454,55, thuế 13.636,37; VAT 8 → 46.296,30, thuế 11.111,11.
- Còn lại: chưa thử bằng tài khoản Kế toán thật (đã kiểm quyền bằng code).

- **Đã lên bản thật** 11/12/2026 · v1.617 · commit `eae3f7f`; migration 0140 remote (6.769 mã 8%, mã 2013080187 = 10%) + `npm run deploy` (Version ID 40b99991).

## 11/12/2026 — v1.618: Nhật ký bật / tắt + chỉnh sửa từng linh kiện (migration 0141)

- Yêu cầu (nguyên văn): "danh sách linh kiện bổ sung thêm log chỉnh sửa tắt bật các chức năng. như mã "3004093092" này bị bật không kiểm tồn kho mà không biết ai bật/tắt".
- Tra dữ liệu thật: mã 3004093092 chỉ còn lần đổi cuối (Không kiểm tồn về Tắt, 11/12 12:00:46) — lần bật trước đó đã bị ghi đè, không truy lại được.
- Đã làm: trigger ghi mọi lần đổi cờ / chỉnh sửa vào nhật ký linh kiện (cũ → mới, ai, lúc nào); mục "Lịch sử chỉnh sửa" trong chi tiết linh kiện (Bảng giá).
- Kiểm thử: typecheck BE + FE, đủ bản dịch EN / ID; local bật / tắt liên tục nhiều cờ, hệ thống đổi, giao diện. Lần thử đầu lộ lỗi 2 lần sửa cùng giây ghi "Hệ thống" → đã sửa.
- Còn lại: chưa thử trên điện thoại.

- **Đã lên bản thật** 11/12/2026 · v1.618 · commit `0c25df1`; migration 0141 remote (chạy TRƯỚC deploy) + `npm run deploy` (Version ID d1a20717).

## 11/12/2026 — v1.619: Sửa tồn khả dụng kho công ty (tự duyệt khi kho đã hết)

- Yêu cầu (nguyên văn): "sao mã linh kiện này kho HCM 18, hôm nay đã xuất hết 18 mà vẫn tự động duyệt có hàng".
- Nguyên nhân: máy chỉ trừ đơn cùng khu vực và tạo SAU lần import tồn. 2 đơn (16 + 2) tạo trước lần import 08:38 nhưng 09:56 / 10:04 Kế toán mới chốt xuất MISA, và 1 đơn
  thuộc MN3 dùng chung kho 6803 → máy tưởng còn 18 → tự duyệt DDH-011219.
- Đã sửa: 1 công thức dùng chung — trừ cả đơn Kế toán chưa chốt MISA trước lần import và đơn khu vực khác dùng chung kho; rà soát hàng về chia tồn theo nhóm kho.
  Áp cho tạo đơn, tự xác nhận hàng về, gợi ý Kho đủ hàng, gợi ý miền khác, API tồn kho đối tác. Sửa nhãn lý do rà soát gây hiểu nhầm.
- Dữ liệu: DDH-011219 hiện đã về "Chờ hàng" (Kho chuyển tay 14:14) — không cần sửa. Với công thức cũ lượt rà soát tới sẽ duyệt lại đơn này; công thức mới thì không.
- Kiểm thử: typecheck BE + FE; chạy câu lệnh mới trên dữ liệu thật (chỉ đọc) + local API đối tác / kiểm tra phiếu đặt.
- Còn lại: chưa rà lại các đơn đã tự duyệt trước đây theo công thức cũ.

- **Đã lên bản thật** 11/12/2026 · v1.619 · commit `10f8551`; `npm run deploy` (Version ID 97291982). Không có migration. (Đẩy GitHub bằng tài khoản smarttradevp-lgtm cho riêng lệnh push — tài khoản gh đang chọn là tài khoản khác không có quyền.)

## 14/12/2026 — v1.620: bật lại đẩy sang khovan + API rà soát đêm + khu vực / PXK / mã sự cố đơn trả

- Yêu cầu (nguyên văn, phiên khovan): "1. Bật lại đẩy app Đặt LK sang khovan" (chốt "Rà soát đêm cả app LK") + "các data về có thêm khu vực MB, MN" +
  "Các đơn trả thì ưu tiên lấy theo PXK và mã sự cố SCxxxx Tscxxxxx" (chốt "Cả hai") → "Duyệt, làm theo".
- Đã làm: `wrangler.jsonc` `KHOVAN_TAM_DUNG="0"`; `lib/khovanPushClient.ts` `pushTraHangToKhovan(..., donHangId)` gửi kèm PXK / mã sự cố / khu vực KTV / kho xuất PXK
  (`SQL_DON_TRA`, `thongTinDonTra`); `routes/partnerKho.ts` API `GET /ra-soat/trang-thai`, `GET /ra-soat/dang-mo`, `tra-hang/cho-kho` tìm + trả thêm `ma_xuat_kho`,
  `ma_yeu_cau_su_co`.
- Kiểm thử: typecheck; local app này ↔ khovan local ↔ app Bảo hành local (cấu hình tạm không trỏ bản thật): 2 API trả đúng, khovan rà soát áp đúng trạng thái
  (KTV đã nhận / Hàng trừ kho → Đã kết thúc, TN đã duyệt → Đã nhận), tạo bổ sung phiếu đang mở, khu vực TRA- theo PXK / mã sự cố. D1 local khôi phục sau khi thử.
- Rủi ro đã nêu: khoá chiều app này → khovan chưa thử từ 07/12; Kế toán duyệt trả hàng bị chặn nếu khovan lỗi → theo dõi ngay sau deploy, lỗi thì đặt lại "1".
- Lên bản thật 14/12/2026: Worker dc4a7a1e (`KHOVAN_TAM_DUNG="0"`); app này gọi vào khovan thành công 09:52 (khoá đúng). khovan rà soát: thêm bổ sung phiếu xuất / TRA- lỡ lúc tạm dừng, lần 2 = 0 sửa; 43 việc Kho đang mở đều có trên khovan (18 TRA- tồn 11/11–20/11 bị khovan ẩn lưu trữ).

## 14/12/2026 — Đợt 2 kế hoạch khovan: đẩy thiếu hàng + báo trạng thái qua hàng đợi + API Kho xử lý thiếu hàng (chưa phát hành, sẽ là v1.621)

- Yêu cầu (phiên khovan): "tiếp tục" (Đợt 2 kế hoạch `KE_HOACH_THONG_BAO_THIEU_HANG.md`) → chốt 3 câu: "Gộp phần nhận của khovan", "1 hàm chung đọc trạng thái",
  "TLK + THB trước, NTH sau".
- Đã làm: migration `0142_khovan_outbox` (bảng hàng đợi + 6 trigger); `lib/khovanOutbox.ts` (xả hàng đợi: phiếu xuất / TRA- báo trạng thái kèm bước — E5, E7;
  TLK / THB đẩy sang `POST /api/v1/thieu-hang` — L0); `lib/khovanThieuHang.ts`; middleware `/api/*` + cron mỗi giờ gọi xả; API L1–L4 trong `routes/partnerKho.ts`;
  `ra-soat/trang-thai` thêm `qua_kho`; bỏ 4 lệnh báo rời cũ; export `applyThieuLkLog`.
- Kiểm thử (local, app này ↔ khovan local, cấu hình tạm không có binding remote): L1 trả 23 ticket mở; L3 Kho tiếp nhận TLK → khovan có bản sao "Kho da tiep nhan",
  miền MB, ngày dự kiến; chặn bước không phải Kho / người không có tài khoản / thiếu giải trình; L4 THB tiếp nhận → khovan miền MN; chặn bước Mua hàng /
  từ chối thiếu lý do; phiếu xuất "KTV da nhan" → khovan handed_over + bước ktv_da_nhan + mã vận đơn; TRA- "Tu choi" chưa qua Kho → huỷ, đã qua QC → qc_rejected
  (phát hiện + sửa lúc thử: dấu "đã qua Kho" nằm ở `tra_hang_log`, không phải `dat_don_hang_log`); bản tin cũ hơn bị khovan bỏ qua; hàng đợi xả hết.
  Typecheck backend qua. D1 local khôi phục (đơn DDH-000001/2, PXK-000002, TLK-000012, THB thử).
- Việc còn dở: phát hành SAU khovan (khovan có API nhận trước): migration 0142 lên D1 thật + bump `APP_VERSION` 1.621 + deploy; NTH qua khovan; khovan Đợt 3 (màn Thiếu hàng).
- Lên bản thật 14/12/2026 (chủ hệ thống "Phát hành luôn"): khovan v1.036 phát hành TRƯỚC (bảng `thieu_hang` + `POST /api/v1/thieu-hang`) → app này v1.621
  (commit `ee1aa01`, migration `0142_khovan_outbox` lên D1 thật — 6 trigger có mặt, hàng đợi rỗng; Worker `32c5db58`). Tối 14/12 chưa có thay đổi nào → chưa
  xác nhận chạy thật; sáng 15/12 kiểm `khovan_outbox` không ứ đọng + khovan có bản tin thiếu hàng.

## 15/12/2026 — NTH (KTV báo nhận thiếu) qua khovan (chưa phát hành, sẽ là v1.622)

- Yêu cầu (phiên khovan): "Làm NTH trước".
- Đã làm: migration 0143 (trigger NTH → hàng đợi khovan); bản tin NTH; tách `khoXuLyNhanThieu` (logic không đổi); L1 / L2 trả NTH; L5 `POST /nhan-thieu/:id/kho`.
- Kiểm thử local với khovan local: xem mục CLAUDE-full.md "NTH qua khovan". Typecheck qua. D1 local sao lưu trước khi thử và khôi phục nguyên trạng sau.
- Việc còn dở: phát hành SAU khovan (khovan v1.039 hiểu loai NTH): migration 0143 lên D1 thật + `APP_VERSION` 1.622 + deploy.
- Lên bản thật 15/12/2026 (chủ hệ thống "Phát hành luôn"): khovan v1.039 TRƯỚC → app này v1.622 (commit `3c0368d`, migration `0143_khovan_outbox_nth`
  lên D1 thật — 8 trigger `trg_kvo%`; Worker `1add921a`). Lúc phát hành 0 phiếu NTH "Cho kho kiem tra" → chưa có thao tác thật qua khovan.

## 15/12/2026 — v1.623: GS khu vực xác nhận máy từ kho (luồng mới từ khovan)

- Yêu cầu (nguyên văn, phiên khovan): "thêm 1 luồng 'GS khu vực xác nhận' => thông tin tương tự bàn giao KTV SCVP. => đẩy sang app linh kiện thêm menu
  'Chờ giám sát xác nhận máy từ kho' => thêm SLA 8h + cảnh báo như các logic khác". Chốt: GS = GS chính khu vực của KTV (khovan hiện mặc định), không có
  thì Kho chọn ("KTV sẽ đồng bộ kèm quản lý khu vực chính từ app linh kiện và hiện mặc định, nếu không có sẽ hiện cho kho chọn"); GS "Xác nhận / Từ chối";
  SLA "8 giờ làm việc".
- Đã làm: migration 0144 (bảng `gs_xac_nhan_may` + nhật ký, trigger hàng đợi khovan loại GSX, dòng SLA `gs_xac_nhan_may` 8h / giải trình 8h);
  `lib/gsXacNhanMay.ts` (phạm vi GS, báo đẩy GS, đọc khovan); API cho khovan ở `routes/partnerKho.ts` (`/gs-may/khu-vuc`, `POST /gs-may`, `/gs-may/:id/huy`,
  `/gs-may/trang-thai`); `routes/gsXacNhanMay.ts` (danh sách, số đếm, chi tiết + ảnh đọc qua khovan, Xác nhận / Từ chối); hàng đợi `khovanOutbox` báo
  kết quả về khovan; bước vi phạm "GS xác nhận máy từ kho" (bộ quét riêng `quetGsMay`, Kho huỷ thì đóng vi phạm); số menu `gsMayCho`; menu + màn
  `GsXacNhanMayModule` (bảng lọc Excel, tấm chi tiết luồng mốc ngang + ảnh + ▾ Xem chi tiết, nút Xác nhận / Từ chối) + link thông báo `/?gs_may=<mã>`.
- Kiểm thử (local 2 Worker — khovan local ↔ app này local, cấu hình thử tạm không remote, D1 thử riêng ở thư mục tạm, đã xoá cấu hình sau khi thử):
  khovan tạo phiếu → sang đây "Cho GS xac nhan" (hạn +8 giờ làm việc); GS đúng khu vực thấy / số menu 1, GS khu vực khác không thấy / không xử lý được (404);
  từ chối thiếu lý do → chặn; GS xác nhận → khovan phiếu "xong" ngay (hàng đợi rỗng), bấm lại → DA_XU_LY; Kho đổi phương án → "Da huy", đổi lại → lượt chờ mới
  (đổi khu vực MN2) → GS MN2 từ chối có lý do → khovan "Bị từ chối"; phiếu lùi mốc 3 ngày → quét vi phạm ghi 1 dòng (bộ phận Giám sát, người giải trình = GS
  khu vực, trễ 13,9 giờ làm việc), quét lại không ghi trùng. Typecheck + build (`tsc -b`).
- Lên bản thật 15/12/2026 (chủ hệ thống "Phát hành luôn"): v1.623 (commit `aa6b991`, migration `0144_gs_xac_nhan_may` lên D1 thật, Worker `73fe2043`) TRƯỚC → khovan v1.046.
  API mới có mặt (401 khi thiếu khoá / chưa đăng nhập); khovan đọc được 19 khu vực (14 có GS chính).
- Việc còn dở: kiểm 1 phiếu thật; khovan mới biết khu vực của 58 KTV (đồng bộ KTV sang khovan chỉ gửi KTV vừa đổi) — cần đồng bộ lại toàn bộ KTV sang khovan để GS hiện sẵn.

## 15/12/2026 — v1.624: TLK linh kiện B2B không đẩy sang khovan

- Yêu cầu (nguyên văn): "đơn thiếu linh kiện của linh kiện b2b không cần đẩy sang app kho vận".
- Đã làm: `lib/khovanThieuHang.ts` `SQL_TLK` bỏ ticket có `linh_kien.nhom_lk = 'b2b'` — dùng chung cho đẩy (hàng đợi khovan), API kéo `thieu-hang/cho-kho`
  và chi tiết `thieu-hang/TLK/:id` (B2B → 404). Ticket B2B vẫn xử lý bình thường trên app này (Kho nhóm B2B). THB / NTH giữ nguyên.
- Ảnh hưởng: lúc sửa có 17 TLK B2B còn mở (8 Chờ Kho, 2 Chờ mua, 7 Mua đã đặt) đang nằm bên khovan → lượt kéo đối chiếu kế tiếp sau phát hành
  sẽ đóng chúng bên khovan ("Khong con ben he goc"), không báo "bỏ sót".
- Kiểm thử: typecheck backend qua; chạy thử điều kiện lọc trên D1 thật (chỉ đọc) — đúng cú pháp, loại đúng ticket B2B.
- Lên bản thật 15/12/2026 (chủ hệ thống "Phát hành luôn"): v1.624 (commit bump sau `49b43b4`, không migration, Worker `0c3d0649`).
  Lúc phát hành khovan còn 17 TLK B2B mở → kiểm 14:06 giờ VN: cả 17 đã đóng bên khovan ("Khong con ben he goc"), lượt kéo không báo lỗi / bỏ sót.

## 15/12/2026 — v1.625: nút ⧉ sao chép ID ở mọi vị trí (cả giao diện cũ)

- Yêu cầu (nguyên văn): "tất cả các vị trí có chứa ID đều thêm nút copy nhanh".
- Đã làm: bộ quét `gd/maCopy.ts` chạy ở cả 2 giao diện (gọi ở `main.tsx`), quét thêm `<main>` khung cũ + mọi popup / tấm trượt `.fixed`;
  nhận thêm mã trong ngoặc sau tên ("Remote dieu hoa Casper (LK-DEMO-003)") — ⧉ ở đầu ô; mã dạng "#PMH-…" chép bỏ dấu `#`.
- Kiểm thử: local giao diện cũ + `?gd=moi`: Đơn hàng, tấm chi tiết đơn, Phiếu xuất, Thiếu hàng, KTV, Quỹ, Hàng trả, Bảng giá, Công nợ đều có ⧉;
  bấm ⧉ đổi ✓, không mở chi tiết; nút không bị gỡ / gắn lại liên tục; typecheck frontend qua.
- Lên bản thật 15/12/2026: v1.625 (commit `092a18a`, không migration, Worker `ffca4615`).

## 15/12/2026 — v1.626: Đồng bộ cờ "Đã in phiếu" phiếu xuất với khovan

- Yêu cầu (nguyên văn, phiên khovan): "danh sách chờ gửi hàng, thêm trạng thái chờ in phiếu, đã in, đã gửi chờ nhận tương tự các hệ thống đổi trả, linh kiện" — chốt "Đồng bộ 2 chiều", "Chỉ đánh dấu".
- Đã làm: migration 0145 (dựng lại trigger `trg_kvo_pxk` bắt thêm `da_in_phieu`; đưa 1 lần các PXK đang chờ Kho gửi mà đã in vào hàng đợi); `lib/khovanOutbox.ts`
  bản tin PXK "Da chot xong don xuat" gửi kèm `da_in`; `routes/partnerKho.ts` `POST /phieu-xuat-kho/:id/da-in-phieu` (khovan báo đã in / chưa in — chỉ khi phiếu chờ Kho gửi).
- Kiểm thử (local, D1 thử riêng, khovan local): đổi cờ qua API → trigger → hàng đợi xả ngay → khovan "Đã in" + nhật ký "Hệ thống: App Đặt LK"; mã không có → 404. Chiều khovan → app này
  ở local bị lẫn Worker "linhkien" khác đang chạy cùng máy — API gọi trực tiếp chạy đúng. Typecheck.
- Lên bản thật 15/12/2026: v1.626 (commit 27e2d20, migration 0145 lên D1 thật, Worker ece5ad34) TRƯỚC khovan v1.050. Bản tin cờ in do migration đẩy lúc khovan chưa có cột bị bỏ qua → sau khi khovan v1.050 lên, đưa lại 17 PXK đã in vào hàng đợi.
- Việc còn dở: kiểm 1 phiếu xuất thật.


## 15/12/2026 — v1.627: Mua hàng đồng ý → tự tạo EO Nháp bên App EO Mua hàng

- Yêu cầu (nguyên văn): "Khi mua hàng xác nhận đồng ý chuyển sang mua hàng của một đơn thiếu linh kiện thì tự động trên hệ thống EO MUA HÀNG sẽ tạo ra một EO đơn chờ đặt
  với đầy đủ thông tin của đơn đặt hàng đó. Sau đó bên mua hàng sẽ vào hệ thống Eco để gửi cái đơn EO đặt mua đó. (1 PO có thể có nhiều yc) => sử dụng API tạo EO bên EO
  mua hàng" + "2. sau đó báo về bên app dvbh có thể thử tìm theo mã ID DDH- nếu tìm theo Case ID không thấy (nếu case đó có thông tin đơn DDH- liên quan do GS báo bổ sung)".
- Phương án duyệt: gom PO Nháp theo người Mua hàng × nhóm phân loại, làm TLK trước, sửa kèm API bên EO (cờ chỉ thêm vào PO Nháp + khoá riêng nguồn `linhkien`).
  Quy đổi mặc định rút từ dữ liệu EO thật (≈600 dòng TLK đã lên EO 10–12/2026): nhãn A059 → Karofi / PO.D101.KRF & Livotec nước; A041 Mishio, A046 Cuckoo, BH004 Sanaky → PO.D102.Khác;
  "MB" → Kho 6804 - Nguyễn Hữu Thọ, "MN" → Kho 6803 - Q2 HCM; phòng ban "Phòng kế hoạch cung ứng".
- Đã làm: migration 0146 (trạng thái log "Mua hang da len EO" — dựng lại `thieu_lk_log` + trigger khovan; bảng `eo_po_gui`; cấu hình `app_settings.eo_tao_po`);
  `lib/lenEoMuaHang.ts`; route `POST /dat-mua-lk/thieu-lk/len-eo`, `GET/PUT /dat-mua-lk/eo-cau-hinh`; cron `lib/dongBoNgayEo.ts` tự chuyển "Mua hàng đã đặt" / trả về
  "Chờ mua hàng"; trạng thái mới thêm vào các danh sách dùng chung (khoá đơn gốc, phân loại hủy đơn, khovan, đối tác, vi phạm, app Sửa chữa); FE nút "Đồng ý mua · Lên EO"
  (dòng, hàng loạt, tấm chi tiết), cột trạng thái, Cài đặt › Kết nối EO Mua hàng, màn Luồng & logic.
- Yêu cầu 2 (DVBH): đã có sẵn bên DVBH — tab PO chi tiết ca + cột PO khi xuất Excel khớp Case ID HOẶC mã DDH liên quan của ca (đơn LK của ca, mã xuất hàng trong giải trình,
  ID Lada). Dòng EO tạo tự động luôn ghi DDH ở "ID đặt hàng" nên DVBH tự tìm được; không sửa DVBH.
- Kiểm thử (local, 2 Worker nối nhau, không đụng bản thật): 2 nhóm → 2 PO Nháp; gom thêm vào PO Nháp đang mở; PO đã gửi trình → tự tạo PO mới; ticket sai bước bị từ chối;
  cron: PO ban hành → 3 ticket "Mua hàng đã đặt" + 3TDO; PO hủy → về "Chờ mua hàng"; giao diện hàng loạt 3 ticket → toast "Đã lên EO: MH-… (3 dòng, PO Nháp mới)";
  màn cài đặt. Typecheck backend + frontend.
- Lên bản thật 15/12/2026: v1.627 (commit 1f59100, migration 0146 lên D1 thật — giữ đủ 8.260 dòng `thieu_lk_log`, 2 index, trigger khovan; Worker 7bee92ac) sau App EO v0.208.
- Việc còn dở: (1) nạp khoá `MUAHANG_TAO_PO_KEY` (Worker linhkien) + `TAO_PO_KEY_LINHKIEN` (Worker muahang) — cùng 1 giá trị, chủ hệ thống tự nạp; chưa nạp thì nút báo
  "Chưa cài khoá kết nối"; (2) Admin điền "Người duyệt mua mặc định" ở Cài đặt › Kết nối EO Mua hàng; (3) thử 1 ticket thật.
- 15/12/2026 (chủ hệ thống "tạo key theo nguyên tắc tạo key trên etx87 rồi đặt"): đã tạo khoá `tpo_R1_…` ngẫu nhiên 32 byte, nạp `MUAHANG_TAO_PO_KEY` (Worker linhkien + GitHub secret ETX87/linh-kien-app)
  và `TAO_PO_KEY_LINHKIEN` (Worker muahang + GitHub secret ETX87/eo-mua-hang), bản lưu máy ở thư mục cha EO MUA HANG (ngoài git). Kiểm thật: nguồn linhkien được nhận, nguồn khác 403.
  Còn dở: Admin điền người duyệt mua mặc định; thử 1 ticket thật.
- 15/12/2026 (chủ hệ thống "Đặt người này"): cấu hình `eo_tao_po.nguoi_duyet` trên D1 thật = người duyệt toàn bộ PO thiếu hàng 10–12/2026 (cũng là tài khoản Mua hàng duy nhất,
  đang hoạt động bên App EO). Tính năng đã đủ điều kiện chạy thật; còn dở: theo dõi lần bấm thật đầu tiên.

## 16/12/2026 — v1.628: Mua hàng có 2 nút "Chỉ ghi nhận" / "Tạo luôn PO"

- Yêu cầu (nguyên văn): "tách cho thao tác mua hàng 2 lựa chọn (2 nút bấm): chỉ ghi nhận hoặc tạo luôn PO". Chốt (hỏi lại): "Chỉ ghi nhận" = nút "Đã đặt hàng" cũ (nhập tay mã EO).
- Đã làm: ticket "Chờ mua hàng" hiện 2 nút cạnh nhau — **Tạo luôn PO** (nút chính, tự tạo / gom PO Nháp trên App EO, có chọn hàng loạt) và **Chỉ ghi nhận** (mở form nhập mã EO
  + ngày dự kiến, có dòng giải thích "hệ thống KHÔNG tạo PO trên App EO"). Đổi nhãn ở danh sách, tấm chi tiết, màn Luồng & logic, Cài đặt; dịch EN / ID. Không đổi backend.
- Lên bản thật 16/12/2026: v1.628 (commit 0813cc0, không migration, Worker a4a7bc73).

## 16/12/2026 — v1.629: "Tạo luôn PO" / "Chỉ ghi nhận" cho ticket thiếu hàng bảo hành (THB)

- Yêu cầu (nguyên văn): "Làm luôn cho ticket thiếu hàng bảo hành THB".
- Quyết định kỹ thuật: KHÔNG thêm trạng thái mới cho THB — trạng thái THB được đẩy sang app Đổi trả (bên đó coi trạng thái lạ là đã đóng) và khovan. Giữ "Chờ mua hàng",
  đánh dấu "đã lên EO" bằng cột mới `eo_len` (migration 0147); app Đổi trả nhận bản tin với mã EO = MH-…, rồi "Mua hàng đã đặt" + 3TDO khi PO ban hành — không cần sửa app Đổi trả.
- Đã làm: popup THB có 2 nút "Tạo luôn PO" / "Chỉ ghi nhận" (+ "Không mua được"); THB đã lên EO có badge "Đã lên EO nháp MH-…", danh sách Thiếu hàng gộp hiện "Mua hàng đã lên EO",
  không còn tính vào việc cần làm / badge của Mua hàng; cron tự chuyển "Mua hàng đã đặt" khi PO ban hành, PO hủy thì trả lại.
- Khoá (16/12/2026, Trợ lý Mây báo "3 khoá trên Cloudflare CHƯA có bản gốc trong kho khoá Google (etx87-khoa)"): đã cất bản gốc bằng `dat-khoa --chi-kho` —
  `linhkien__MUAHANG_TAO_PO_KEY`, `muahang__TAO_PO_KEY_LINHKIEN` (dùng chung linhkien_muahang), `muahang__TAO_PO_API_KEY`; đối chiếu mã băm: khớp khoá đang chạy. Không đổi Cloudflare.
- Kiểm thử (local, 2 Worker nối nhau): 2 THB → gom vào PO Nháp đang mở, kho theo miền, ID CRM = case / mã THB; THB giữ "Chờ mua hàng" + eo_len, không còn trong "cần xử lý";
  bấm lại bị chặn; cron PO ban hành → THB "Mua hàng đã đặt" + 3TDO (đúng người bấm); popup THB hiện đủ 2 nút. Typecheck backend + frontend.
- Lên bản thật 16/12/2026: v1.629 (commit 2ef17b1, migration 0147 lên D1 thật, Worker f79583ce). Lúc phát hành chưa có THB nào ở "Chờ mua hàng" (1 Chờ Kho, 15 Kho đã tiếp nhận).

## 16/12/2026 — (lên cùng v1.630) API cho khovan: vi phạm SLA còn mở của bước Kho / GS

- Yêu cầu (khovan, nguyên văn chủ hệ thống): "danh sách tất cả chia nhỏ thành nhánh: đơn đang tồn, tồn quá hạn, đã xong, đã hủy" → "quá hạn" = "kéo về từ các mốc sla của từng hệ thống gốc".
- Đã làm: `GET /api/khovan-partner/kho-action/vi-pham/dang-mo` (khoá X-Khovan-Key, chỉ đọc) — vi phạm `ket_thuc_luc IS NULL` của `kho_thieu`, `mua_hang_dat`, `kho_xuat`, `th_kho`,
  `gs_xac_nhan_may` (kèm `khovan_id` = id phiếu GS do khovan đặt) + cấu hình `sla_buoc` các bước đó. khovan kéo 30 phút / lần. Không đổi dữ liệu, không migration.
- Kiểm thử: chạy câu SQL trên D1 local (ra vi phạm + cấu hình 8h), typecheck backend.


## 16/12/2026 — v1.630: Gom tất cả đơn cùng loại hình PO vào chung 1 PO Nháp

- Yêu cầu (nguyên văn): "khi tạo đơn PO, nếu đủ điều kiện thì ghép tất cả các đơn đặt PO tự động (nháp) vào cùng 1 PO thay vì tách mỗi đơn đặt 1 PO như hiện tại".
- Nguyên nhân (dữ liệu thật): 2 ticket Mishio cùng loại hình PO.D102.Khác ra 2 PO — 1 LK có nhãn hàng (nhóm MISHIO), 1 LK `A041-415` chưa khai nhãn hàng trong danh mục
  (rơi vào nhóm KHÁC); trước đây gom theo nhóm (hãng) nên tách 2 PO.
- Đã làm: điều kiện ghép = cùng người Mua hàng + cùng loại hình PO + PO còn Nháp (NCC khác nhau vẫn chung PO, NCC ghi từng dòng); LK chưa khai nhãn hàng thì lấy đầu mã LK
  (A041-415 → A041 → Mishio). Tiêu đề PO mới "PO.Dxxx - ĐƠN LK PHÁT SINH (dd.mm.yyyy)". Câu mô tả ở Cài đặt › Kết nối EO Mua hàng sửa theo.
- Kiểm thử (local, 2 Worker nối nhau): 4 ticket (Karofi D101; A041-266 có nhãn; A041-415 chưa nhãn; DEMO hãng khác — cả 3 D102) → 2 PO: D101 tạo mới,
  3 ticket D102 gom chung PO Nháp đang mở (NCC từng dòng: Mishio, Mishio, trống). Typecheck backend + frontend.
- Lên bản thật 16/12/2026: v1.630 (commit b206038, không migration, Worker 67dfe4c9).

## 16/12/2026 — v1.631: SLA cho ticket thiếu hàng bảo hành (THB)

- Yêu cầu (nguyên văn): "Thêm SLA cho THB bên app Đặt LK" → chốt "Dùng chung bước TLK", "Dừng khi lên EO".
- Đã làm: `lib/viPham.ts` thêm nguồn log `thieu_hang_bh_log` làm nguồn phụ của `kho_thieu` ("Cho kho xu ly") và `mua_hang_dat` ("Cho mua hang") — cùng cấu hình
  `sla_buoc`, không migration. "Tạo luôn PO" ghi nhật ký THB "Mua hang da len EO" (trước ghi "Cho mua hang"; ticket vẫn "Cho mua hang") → dừng đồng hồ Mua hàng;
  `dongBoNgayEo` ghi dòng ngày dự kiến THB với trạng thái nhật ký gần nhất (không mở lại đồng hồ). Màn Quá hạn & vi phạm: ca THB hiện mã LK / tên / case từ
  `thieu_hang_bh`, bấm mã mở chi tiết THB; nhật ký THB có nhãn "Mua hàng đã lên EO". khovan tự tính THB vào "Tồn quá hạn" qua API `vi-pham/dang-mo` sẵn có.
- Lần quét đầu sau khi lên bản: THB đang ở "Chờ Kho xử lý" / "Chờ Mua hàng" quá hạn được ghi ca ngay (khoảng đã đóng trước đó không quét ngược).
- Kiểm thử: chạy `tachKhoang` + `tinhHan` thật trên chuỗi nhật ký THB mẫu (Kho 1h → đúng hạn; Mua hàng T2 10:00 → lên EO T4 15:00 = quá hạn 16 giờ làm việc;
  dòng ngày dự kiến không mở lại); SQL nguồn mới / cột THB / dòng nhật ký ngày dự kiến chạy trên D1 local; typecheck backend + frontend.
- Lên bản thật 16/12/2026: v1.631 (commit 10a62f2, không migration, Worker 4c85871f); production phục vụ JS có "1.631". khovan lên v1.057 sau đó. Lượt quét 16:00 (giờ VN) đã quét nguồn `thieu_hang_bh_log`; THB-000400 (Chờ Mua hàng từ 10:02) chưa tới hạn → chưa có ca THB.

## 16/12/2026 — v1.632: API cho khovan: giải trình vi phạm SLA bộ phận Kho ghi ngược về app này

- Yêu cầu (phiên khovan, chủ hệ thống đã duyệt kế hoạch): khovan kéo SLA + bắt buộc giải trình tồn / quá SLA từ các hệ gốc, và ghi giải trình NGƯỢC về hệ gốc.
- Đã làm: `partnerKho.ts` — `GET /vi-pham/dang-mo` thêm cột `id, bo_phan, trang_thai, han_giai_trinh, ly_do, phan_loai_loi, nguoi_giai_trinh, giai_trinh_luc` (cột / điều kiện
  cũ giữ nguyên cho khovan bản đang chạy); `GET /vi-pham/ly-do` (cùng danh mục màn nội bộ); `POST /vi-pham/:id/giai-trinh` { ly_do, noi_dung, phan_loai_loi, bang_chung?,
  actor_email } — chỉ ca bộ phận Kho, người giải trình = actor_email. Phần kiểm tra + cập nhật tách ra `lib/viPham.ts` (`giaiTrinhViPham`, `docLyDoGiaiTrinh`) để màn nội bộ
  và khovan dùng chung một luật. Không migration, không đổi giao diện.
- Kiểm thử (Worker local, D1 riêng có 3 ca mẫu): dang-mo có cột mới; ly-do trả danh mục; sai khoá 401; thiếu / sai email 400; thiếu phân loại, nội dung ngắn 400;
  ca bộ phận Mua hàng 403 `KHONG_PHAI_BO_PHAN_KHO`; ca Tồn CEO 409 `DA_GAN_THE`; id không có 404; ca Kho → "Da giai trinh", người = email (chữ thường), lưu đúng lý do /
  nội dung tiếng Việt / link ảnh; gửi lần 2 → 409 `TRANG_THAI_DA_DOI`. Typecheck backend. Màn nội bộ chưa thử bằng phiên đăng nhập (chỉ typecheck, cùng hàm).
- Việc còn dở: phát hành (phiên khovan hỏi người dùng rồi phát hành theo thứ tự app Bảo hành → app Đặt LK → khovan; cần bump `APP_VERSION`).

## 16/12/2026 — v1.633: Ẩn nút "Đổi LK tương đương" khi không mã tương đương nào còn hàng

- Yêu cầu (nguyên văn): "hết hàng vẫn cho đổi mã lk tương đương => check logic cẩn thận nếu không có hàng thì vẫn cho vào ds chờ lk" (kèm ảnh TLK-002127:
  mã 2011020002, mã tương đương 2011020466 tồn 0 nhưng nút đổi vẫn hiện).
- Rà logic: backend `applyThieuLkLog` (app + API khovan `partnerKho`) đã chặn `LK_TUONG_DUONG_KHONG_DU_TON` từ v1.593; form đã khoá mã không đủ tồn → chưa có đơn nào đổi
  được sang mã hết hàng. Chỗ hở là giao diện: nút "Đổi LK tương đương" vẫn hiện, Kho tưởng đổi được.
- Đã làm: `ThieuLkTab.tsx` — Drawer tải trước danh sách mã tương đương + tồn khu vực đơn (hàm chung `taiLkThayThe`, cùng query key với form); chỉ hiện nút khi có ít nhất
  1 mã đủ SL đơn. Không đủ → không có nút, ticket ở lại danh sách chờ LK, Kho dùng các bước thường (Tiếp nhận / Chuyển Mua hàng / Hàng đã về).
- Kiểm thử: typecheck frontend.
- Lên bản thật 16/12/2026: v1.633 (commit 8937e5e, không migration, Worker 0cce5c93); production phục vụ JS có "1.633".

## 17/12/2026 — v1.634: Cho đổi LK tương đương kể cả khi mã tương đương hết hàng (chỉ đổi mã, vẫn chờ hàng)

- Yêu cầu (nguyên văn): "cho phép đổi kể cả lk tương đương đó hết hàng => nghĩa là hết hàng vẫn phải hiện ra cho kho đổi. (vì hết hàng thì người ta mới đi đặt)
  => nếu đang hết hàng thì ko đẩy sang kế toán" (TLK-002127: 2011020002 → 2011020466 tồn 0). Thay luật v1.633 (ẩn nút khi không mã nào đủ tồn).
- Đã làm: backend `applyThieuLkLog` — mã mới chưa đủ tồn: chỉ đổi mã / tên / giá đơn gốc + ghi lịch sử ticket cùng trạng thái hiện tại, không ghi hàng về, đơn vẫn
  "Cho hang" (không tự duyệt, không vào phiếu, không sang Kế toán); báo người tạo đơn; chặn khi Mua hàng đã đặt / lên PO mã cũ. Mã đủ tồn giữ như cũ.
  FE `ThieuLkTab.tsx`: nút "Đổi LK tương đương" hiện khi mã có mã tương đương; form cho chọn cả mã hết hàng, báo trước "đủ hàng → vào phiếu" / "chưa đủ → tiếp tục chờ hàng".
  Thêm bản dịch en / id.
- Kiểm thử: typecheck backend + frontend; kiểm dịch không còn câu mới thiếu; 2 lệnh chặn ghi chồng theo trạng thái ticket chạy trên D1 local (đúng trạng thái → qua,
  sai trạng thái → lỗi CHECK → rollback). Chưa bấm thử trên giao diện (cần phiên Kho).
- Lên bản thật 17/12/2026: v1.634 (commit ef042ff, không migration, Worker 64fe122f); production phục vụ JS có "1.634".

## 17/12/2026 — v1.635: Sửa tab "Năng suất theo vai trò" (BC KPIs tháng) báo "Lỗi: INTERNAL_ERROR"

- Yêu cầu: ảnh chụp tab "Năng suất theo vai trò" báo "Lỗi: INTERNAL_ERROR".
- Nguyên nhân: bước SLA mới "GS xác nhận máy từ kho" (nguồn `gs_xac_nhan_may`, v1.630) không phải bảng nhật ký dạng chung nhưng lọt vào vòng đọc log của báo cáo
  → câu SQL `SELECT l.undefined FROM gs_xac_nhan_may` lỗi (đã chạy lại trên D1 thật: "no such column: l.undefined") → mọi tháng đều lỗi.
- Đã sửa `lib/nangSuatVaiTro.ts`: loại nguồn này khỏi vòng chung, đọc riêng `gs_xac_nhan_may_log` (GS xác nhận / từ chối trong tháng, đối tượng = mã phiếu khovan
  như bảng vi phạm), "GS từ chối" tính là Từ chối, vai trò Giám sát.
- Kiểm thử: câu SQL mới chạy trên D1 thật (tháng 12: 0 lượt GS máy); typecheck backend.
- Lên bản thật 17/12/2026: v1.635 (commit 2cf44b3, không migration, Worker 41f2dbbb); production phục vụ JS có "1.635".

## 18/12/2026 — v1.636: QC chỉ xác nhận hàng trả cùng miền

- Yêu cầu (nguyên văn): "sao vai trò qc mn lại xác nhận được cho khu vực mb?" (ảnh DDH-012047, mã 2011020186, khu vực MB3).
- Nguyên nhân: bước "Chờ QC xác nhận" chỉ kiểm vai trò QC, không kiểm khu vực → mọi QC duyệt được đơn toàn quốc. Tài khoản QC khu vực SCVP_MN đã duyệt DDH-012047 (MB3).
- Đã làm: `routes/traHang.ts` thêm `qcKhacMien()` — QC (không phải Admin) chỉ duyệt / từ chối đơn cùng miền với khu vực của mình (miền suy từ mã khu vực, mã không có
  MB/MN thì từ tên khu vực, vd PTDV = "PTDVMB"); khác miền → lỗi `QC_KHAC_MIEN` kèm câu giải thích (bấm lẻ, hàng loạt, mọi đường đều qua `applyTraHangLog`).
  Chi tiết hàng trả trả cờ `qc_khac_mien` → FE ẩn nút QC đồng ý / từ chối và hiện lý do. Thêm bản dịch en / id; sửa câu lỗi `LK_TUONG_DUONG_KHONG_DU_TON` cho đúng luật v1.634.
- Rà dữ liệu thật: 9 đơn đã bị QC miền Nam xác nhận cho đơn miền Bắc — DDH-012047 (18/12) và DDH-011507 → DDH-011514 (khu vực PTDV, 15/12). Không tự sửa dữ liệu;
  có thể dùng nút "Đẩy lùi về chờ QC" nếu phiếu trả hàng chưa bị Kế toán chốt.
- Kiểm thử: typecheck backend + frontend; kiểm dịch; câu truy vấn rà dữ liệu chạy trên D1 thật.
- Lên bản thật 18/12/2026: v1.636 (commit 3dc6b9f, không migration, Worker 10284899); production phục vụ JS có "1.636".

## 18/12/2026 — v1.637: Báo cáo tốc độ xử lý — bấm tài khoản xem danh sách ca quá hạn; kỳ tuần thứ 6 → thứ 5

- Yêu cầu (nguyên văn): "báo cáo có ds ca bị quá hạn, tôi cần khi click vào sẽ xem được ds" (ảnh bảng tài khoản bước GS, SLA 8h) và
  "báo cáo tuần tính từ thú 6 tuần trước đến hết thứ 5 tuần tiếp theo".
- Đã làm: backend `lib/slaMetrics.ts` gắn mã đơn / ticket / phiếu vào từng lượt; `routes/baoCaoTocDoXuLy.ts` thêm `GET /chi-tiet` (cùng bộ lọc kỳ / khu vực / loại đề xuất
  với bảng). FE: bấm dòng tài khoản → tấm danh sách ca (mã mở tab mới, LK / người nhận, vào bước, xử lý lúc, giờ chờ, Quá hạn / Đúng hạn, kết quả; lọc + sắp xếp trên
  tiêu đề), mặc định tab "Quá hạn". Kỳ tuần đổi sang thứ 6 tuần trước → hết thứ 5, hiện khoảng ngày cạnh ô chọn tuần; sửa lỗi quy đổi tuần ISO cho năm bắt đầu thứ 6–CN
  (2027). Đổi khoá bản lưu báo cáo theo ngày (tính lại theo kỳ mới).
- Kiểm thử: typecheck backend + frontend; quy đổi tuần chạy cho 792 ngày (12/2025 → 01/2028) — mọi ngày đúng kỳ, kỳ luôn bắt đầu thứ 6; chạy local (D1 local, dev-login):
  tuần mặc định hôm nay = 2026-W52 "T6 18/12 – T5 24/12"; tài khoản Kho test tháng 10: bảng 5 lượt = tấm 5 ca, TB giờ khớp, link mã TLK đúng; console không lỗi.
- Lên bản thật 18/12/2026: v1.637 (commit 239b8e9, không migration, Worker 3e46e976); production phục vụ JS có "1.637".

## 18/12/2026 — v1.638: BC KPIs tháng — cột tuần theo kỳ thứ 6 → thứ 5

- Yêu cầu (nguyên văn): "Đổi luôn" (đổi cột tuần "w.." của BC KPIs tháng sang kỳ thứ 6 tuần trước → hết thứ 5, như báo cáo Tốc độ xử lý v1.637).
- Đã làm: `lib/kpiKho.ts` `tuanKpi()` thay `tuanExcel()` (WEEKNUM, tuần bắt đầu Chủ nhật) — nhãn "wNN" = tuần ISO chứa thứ 5 kết thúc kỳ, cùng cách đánh số
  báo cáo Tốc độ xử lý; `thuTuTuan()` sắp đúng thứ tự kỳ giao năm. Bản chụp mới có `kieu_tuan: "t6_t5"`; FE rê chuột ô tuần hiện "Tuần N: thứ 6 dd/mm → hết thứ 5 dd/mm",
  bản chụp cũ thì nhắc bấm "Tính lại"; câu giải thích cột Tuần trong Excel đổi theo.
- Bản chụp các tháng đã lưu KHÔNG tự đổi (giữ số đã chốt) — tháng nào cần nhãn tuần mới thì bấm "Tính lại" (tính lại cả tháng theo dữ liệu hiện tại).
- Kiểm thử: nhãn tuần khớp kỳ báo cáo Tốc độ xử lý cho 792 ngày (12/2025 → 01/2028); khoảng ngày suy ngược đúng cả kỳ giao năm (w53/2026, w01/2027); typecheck.
- Lên bản thật 18/12/2026: v1.638 (commit cc09026, không migration, Worker 2783ff84); production phục vụ JS có "1.638".

## 20/12/2026 — v1.639: API danh bạ KTV trả thêm email

- Yêu cầu (chủ hệ thống, phiên app "Mua doanh thu DVBH"): "thêm tính năng gửi mail cho nhân viên" — email KTV chọn "kéo từ app đặt hàng".
- Đã làm: `GET /api/partner/v1/danh-ba-kho` trả thêm `email` = Gmail đăng nhập của mã KTV (`ktv_lien_he.email_dang_nhap`, rỗng → null). Không đổi trường cũ
  (đối tác khác — app Phân tích tồn kho — không ảnh hưởng). Sửa hướng dẫn API §4.14.
- Kiểm thử: typecheck backend.
- Lên bản thật 20/12/2026: v1.639 (commit a9b0a2c, không migration, Worker 1d300384). Sau đó app Mua doanh thu DVBH lên v0.013 (gửi mail nhân viên).

## 23/12/2026 — v1.640: Tự lấy tồn kho từ hệ 3T Tồn Kho & Công nợ (mã việc 3TTA-261213-219755)

- Yêu cầu (nguyên văn): "kiểm tra dữ liệu tồn kho hiện tại sẽ load từ hệ thống này về => phân tích" → "Thay luôn" → "thay xong khóa luôn rồi báo cho kế toán lý do".
  Chủ hệ thống cho biết đây là yêu cầu cũ từ Ms Hoa, mã 3TTA-261213-219755 (có trước khi dùng mã MAY-xxxxx).
  Lịch lấy: "mỗi ngày sẽ kéo 1 tự động kho 1 lần cách nhau nửa tiếng đến khi nào load được dữ liệu mới nhất thì dừng lại + thêm 1 nút đồng bộ thủ công".
- Who: Admin chuyển nguồn; Kế toán thôi import; mọi vai trò dùng số tồn mới. When: mỗi ngày từ 8h, 30 phút thử 1 lần đến khi có bản nạp hôm nay (giờ bắt đầu 8h do máy tự chọn). Where: màn Công nợ, khung "Tự lấy từ hệ 3T".
  What: thay tồn kho công ty + tồn KTV bằng số của hệ 3T, khoá import của Kế toán, báo lý do. Why: 1 file phải nạp 2 nơi, dễ quên / lệch.
  How: Admin bấm "Chuyển sang tự lấy từ hệ 3T" → app đối chiếu, khớp mới chuyển; "Đồng bộ ngay" nếu không muốn đợi hoặc Kế toán nạp lại file; hệ 3T hỏng thì Admin "Import dự phòng" / "Quay về import file".
- Kiểm thử: typecheck, build; chạy trên máy với bản sao tồn thật + API thật: chuyển nguồn 8.822 dòng ~5,5 giây, so từng dòng khớp số 100% (46 dòng chỉ đổi KTV); 1 mã lệch → dừng;
  Kế toán import → bị chặn; file mới, import dự phòng mới hơn, thiếu dòng, sai khoá → đều đúng (3 trường hợp sau giữ tồn cũ). Lịch 30 phút: có bản hôm nay → không gọi; chỉ có bản hôm qua → tự lấy; chưa bật → không đụng.
- Lên bản thật 23/12/2026: v1.640 (commit 9bf78dd, không migration, Worker 192c43e0). CHƯA chuyển nguồn: còn chờ đặt secret TONKHO_3T_API_KEY rồi Admin bấm chuyển ở màn Công nợ;
  tới lúc đó Kế toán vẫn import file như cũ, chưa bị khoá, chưa nhận thông báo.

## 23/12/2026 — v1.641: Sửa lỗi vỡ màn tạo đơn khi gõ tìm linh kiện

- Yêu cầu (nguyên văn): "BUG: người dùng tạo đơn đặt linh kiện, ấn số 3 hoặc 4 thì bị bug, đẩy ra lỗi không màn hình không hỗ trợ phải ấn thử lại, thử lại vẫn không được" +
  "ấn vào lúc chọn danh sách linh kiện".
- Nguyên nhân tái hiện được: trình duyệt tự dịch trang (Google Dịch) thay chữ trong trang; khi số gõ khớp 1 linh kiện đang nằm ở nhóm đầu danh sách ("Chọn gần đây"), app đổi
  chữ thường sang chữ tô đậm và gỡ đoạn chữ đã bị thay → lỗi removeChild → "Có lỗi khi hiển thị màn hình này". Thử lại rồi gõ lại số đó thì lỗi tiếp.
  Chưa xác nhận trên máy người báo lỗi là có bật dịch trang.
- Who: mọi người tạo / sửa đơn. When: gõ ô "Mã linh kiện". Where: form tạo đơn (web + điện thoại), Bảng giá. What: gõ tìm không còn vỡ màn. Why: không đặt được hàng.
  How: thao tác như cũ; người đang bật dịch thì tải lại trang 1 lần.
- Đã làm: `components/ui/ToDam.tsx` luôn bọc chữ trong thẻ riêng; `index.html` cấm trình duyệt tự dịch (app đã có sẵn VI / EN / ID).
- Kiểm thử: bộ tìm chạy với 7.192 mã thật, không lỗi; trên khung điện thoại (danh mục thật): code cũ + giả lập dịch → đúng màn lỗi; code cũ, không dịch → không lỗi;
  code mới + giả lập dịch, gõ z / 3 / 4 / 2 / 1 rồi chọn mã → không lỗi. Typecheck frontend, vite build qua.
- Chủ hệ thống xác nhận sửa lỗi không cần mã Mây. Lên bản thật 23/12/2026: v1.641 (commit 46a7fa0, không migration, Worker 3f5a35bb); production phục vụ JS có "1.641" và thẻ cấm dịch trang.

## 25/12/2026 — TDH-065 · BRD bản 4: Đồng bộ tên và giá linh kiện cho đơn chưa xử lý xong (chưa sửa code)

- Yêu cầu (nguyên văn): "tôi cần làm BRD cho việc đồng bộ tên LK cho các đơn chưa xử lý xong (kế toán hoặc kho chưa kết thúc) => ví dụ mã lk: 2003031088 đổi tên
  nhưng các đơn đặt cũ đang lưu tên cũ => giờ cần đổi sang tên mới để đồng bộ cả hệ thống."
- Đã làm: BRD theo mẫu chuẩn `thiet-ke/dong-bo-ten-lk.html` (+ `.spec.py`), Làn đầy đủ, trạng thái Chờ chốt. Chưa sửa code.
- Khảo sát mã: đơn lưu bản sao tên `dat_don_hang.ten_lk_snapshot`, ticket THB lưu `thieu_hang_bh.ten_lk`; danh sách / chi tiết đơn, PXK, file MISA (`misaExport.ts`),
  đẩy EO Mua hàng ưu tiên tên trên đơn. Đồng bộ gia88 đêm (`gia88Sync.ts`) đổi tên danh mục nhưng KHÔNG đổi tên đơn; chỉ 3 nhánh mã "Chờ xét duyệt"
  (gia88 gặp mã chờ duyệt, Mua hàng xác nhận / cập nhật tên) đổi tên MỌI đơn của mã, kể cả đơn đã xong.
- Số liệu thật (chỉ đọc, 25/12/2026): mã 2003031088 đổi tên lúc 00:00 25/12 (gia88), 21 đơn còn tên cũ — 2 chưa xong, 19 đã xong / huỷ. Toàn hệ thống 6.819 / 13.099 đơn
  lệch tên danh mục; chưa xong 246 đơn (chưa vào phiếu 71 · Đang tạo phiếu 169 · Đã chốt xong đơn xuất 6) + 13 ticket THB đang mở; Đang gửi KTV 298.
- Đề xuất: tự đồng bộ khi tên danh mục đổi + màn "Tên đơn lệch danh mục" ở Bảng giá có nút đồng bộ tay + chạy bù 1 lần; ghi 1 dòng Lịch sử mã mỗi lần.
- Còn cần chốt (6 câu): phạm vi tới khi Kho xuất (B, 246 đơn) hay chỉ trước Kế toán chốt (A, 240 đơn); tự động + nút tay; ghi lịch sử ở Lịch sử mã; đổi luôn THB đang mở;
  thu hẹp 3 nhánh đang đổi mọi đơn về cùng phạm vi; đơn Đang gửi KTV không đổi.
- Bản 2 (cùng ngày), yêu cầu bổ sung (nguyên văn): "thêm cả việc cập nhật giá". Bản 1 giữ ở `thiet-ke/dong-bo-ten-lk-v1.html`.
- Khảo sát giá: tiền cần chuyển (`tinhToanPxk`) tính theo giá danh mục HIỆN TẠI, `gia_de_xuat` chỉ là giá chụp lúc tạo (dự phòng); `so_tien_can_chuyen` lưu trên phiếu
  chỉ tính lại khi có thao tác (gia88 đổi giá không kích hoạt) và chỉ khi phiếu Đang tạo phiếu / Chờ Kế toán; file MISA mẫu Bán hàng tính theo giá danh mục lúc tải file,
  kể cả phiếu đã chốt. Số thật: giá mã 2003031088 không đổi (381.000); 5 đơn chưa xong lệch giá (đều chưa vào phiếu), 186 đơn ở phiếu đã xong / đang gửi lệch giá.
- Đề xuất giá: phạm vi hẹp hơn tên — chỉ đơn chưa vào phiếu + phiếu Đang tạo phiếu KTV chưa chuyển tiền; giữ giá chốt tay; tính lại tiền + mốc chiết khấu ngay lúc giá đổi,
  log phiếu, báo KTV; lưu đơn giá đã chốt khi khoá tiền để file MISA phiếu đã chốt không đổi (cần migration). Thêm 3 câu chốt (7–9): phạm vi giá, giá tăng khi KTV đã chuyển,
  khoá giá đơn đã chốt. Ước 2 ngày làm.
- Bản 3 (cùng ngày), chủ hệ thống chốt (nguyên văn): "1. không tự động đổi nếu phiếu xuất đã khóa, đồng thời sẽ hiện 1 cảnh báo nhắc nhở cho kế toán (giá linh kiện này
  đã thay đổi) ấn vào để xem chi tiết thông tin, giá áp ngày aa- do gs bbb tạo là 100 => ngày bb => giá bị đổi thành xxxx. 2. Đẩy thông báo bắt KTV gửi bổ sung tiền, và ghi rõ
  vấn đề trong phiếu. 3. đã chốt, đã xuất thì không thay đổi". Bản 2 giữ ở `thiet-ke/dong-bo-ten-lk-v2.html`.
- BRD bản 3 có 5 bước: tự đồng bộ · KTV chuyển bổ sung (thông báo + ô cảnh báo trên phiếu) · cảnh báo Kế toán "Giá linh kiện này đã thay đổi" ở phiếu đã khoá tiền
  (popup giá áp ngày / người tạo → ngày đổi / giá mới) · màn "Đơn lệch danh mục" · chạy bù. Ý 3 áp cho cả tên và giá: tên chỉ đổi tới trước khi Kế toán chốt (240 đơn + 13 THB);
  lưu đơn giá lúc Kế toán duyệt tiền để phiếu đã khoá / đã chốt không đổi giá, kể cả file MISA tải lại. Cần migration: cột đơn giá đã chốt, cột giá cũ / mới ở Lịch sử mã,
  bảng cảnh báo giá. Còn 4 câu chốt: tự động + nút tay; Kế toán có nút "Áp giá mới" không; đổi tên THB đang mở; giá giảm khi KTV đã chuyển thì hoàn quỹ. Ước 2,5 ngày làm.
- Mã việc: **TDH-065** (đề xuất trên Mây, trạng thái "Chờ Giám đốc duyệt"). Chưa có mã MAY — chưa sửa code.- Bản 4 (cùng ngày), chủ hệ thống (nguyên văn): "đồng ý cả 4 đề xuất, lên bản 4" — đã chốt: tự động + nút tay; Kế toán chỉ xem cảnh báo + Đã xem (không có
  nút áp giá mới); đổi tên THB đang mở; giá giảm khi KTV đã chuyển thì hoàn quỹ, ghi trên phiếu, báo KTV. BRD hết câu cần chốt, trạng thái "Đã chốt đủ · Chờ Giám đốc duyệt".
  Bản 3 giữ ở `thiet-ke/dong-bo-ten-lk-v3.html`. Vẫn chưa sửa code — chờ mã MAY.

## 2026-12-25 — v1.644: TDH-069 · 3TNV-2601363 — API cho DVBH: miền đang phụ trách đơn + mã đơn / ticket của ca

- Yêu cầu (chủ hệ thống, làm bên DVBH v1.823): lịch sử đặt hàng thêm cột "khu vực đặt hàng hiện tại (MB/MN hoặc đã chuyển MN-> MB)"; ngày hàng về tính theo đơn gắn với ca.
- Đã làm: `linh-kien/lich-su` thêm `khu_vuc_chon`, `mien_dat`, `mien_hien_tai`; `don-gan-nhat-theo-ca` thêm `ma_lien_quan`. Chỉ thêm trường, không đổi trường cũ, không migration.
- Kiểm thử: typecheck, build; gọi thử từ DVBH ở máy: phiếu Kho chọn khu vực MB1 và phiếu chuyển kho xuất Bắc đều ra MN → MB. Đã duyệt triển khai 26/12.

## 26/12/2026 — TDH-071 · 3TNV-2601368 — BRD: Chặn nhập tay giá dự phòng khi KTV vượt hạn mức (chưa sửa code)

- Yêu cầu (nguyên văn): "sao ktv này lại mua vượt mức dự phòng được thế" → "Chặn, cần lý do" → "Tự ghi lý do là qua" → "Có, chặn cả hai".
- Nguyên nhân (tra dữ liệu thật, chỉ đọc): phiếu PMH-004827, app tính Giá KTV 3.663.000đ vì KTV chỉ còn 1.216.900đ hạn mức; giá chốt nhập tay 530.000đ / bộ kéo
  xuống 1.590.000đ. Giá chốt luôn thắng và ô này không kiểm hạn mức. Từ 04/11 đến 24/12: 162 đơn MUA DỰ TRỮ của 11 KTV có giá chốt nhập tay như vậy.
- Đã làm: BRD bản 3 `thiet-ke/chan-gia-du-phong.html` (bản 1, 2 giữ cạnh). Đã chốt: MUA DỰ TRỮ vượt hạn mức, và MUA HÀNG nhập bằng / thấp hơn giá dự phòng
  → chặn, người nhập tự ghi lý do là lưu được, không cần Admin duyệt; phiếu có nhãn cảnh báo, nhật ký lưu giá cũ / mới + lý do.
- Còn chờ: mã MAY đã duyệt mới sửa code. Kế toán xác nhận DDH-006475, DDH-008838, DDH-012243 (phiếu PMH-002196 đã hủy "đơn đặt sai" nhưng đơn vẫn đã duyệt, chiếm 3.420.000đ hạn mức).

## 26/12/2026 — v1.643: TDH-071 · 3TNV-2601368 — Chặn nhập tay giá dự phòng

- Yêu cầu (nguyên văn): "được duyệt rồi thực hiện đi e" (BRD bản 3). Chủ hệ thống báo đã duyệt; chưa có mã MAY để ghi kèm.
- Who: Kế toán, Tác nghiệp, Admin nhập giá; văn phòng xem lý do. When: KTV vượt hạn mức mà nhập giá thấp hơn giá hệ thống, hoặc đơn MUA HÀNG nhập ≤ giá dự phòng. Where: chi tiết đơn, phiếu xuất kho
  (sửa giá, sửa tiền dòng, đổi chiết khấu 1 / nhiều đơn). What: chặn, hiện hạn mức còn lại + mức vượt, ghi lý do mới lưu. Why: 162 đơn từng được nhập giá dự phòng không lý do.
  How: "Giữ giá hệ thống" = không lưu; ghi lý do → "Lưu giá này".
- Đã làm: migration 0148 (bảng `gia_ngoai_le`), `lib/chanGiaDuPhong.ts`, 2 đường ghi giá + 1 đường hỏi trước, hộp hỏi lý do + khối cảnh báo trên phiếu / đơn, dịch EN / ID.
- Kiểm thử trên máy (bản sao dữ liệu, số như ca thật 1.216.900đ còn lại / 1.590.000đ): 18 trường hợp API đều đúng; KTV không thấy lý do ở phiếu, đơn, nhật ký; tách đơn mang theo lý do;
  giao diện máy tính + điện thoại: để trống thì khoá nút, "Giữ giá hệ thống" không đổi gì, đổi chiết khấu nhiều đơn chỉ hỏi 1 lần. Typecheck, build.
- Số 1.642 dành cho TDH-069 (đang làm ở phiên khác, chưa lên bản thật).
- Lên bản thật 26/12/2026: v1.643 (commit cc1e195, migration 0148, Worker ccfcda88).

## 26/12/2026 — v1.645: Sửa lỗi nút tải ảnh chuyển tiền đứng mãi ở "Đang tải..."

- Yêu cầu (nguyên văn): "KTV báo load ảnh hóa đơn bị lỗi chỉ báo đang tải mãi".
- Tra dữ liệu thật (chỉ đọc): 26/12 có 6 người tải được 7 ảnh, gần nhất 09:48 → không hỏng chung. Tài khoản KTV báo lỗi chưa có lượt tải nào được ghi trong ngày → ảnh nhiều khả năng
  chưa tới được bước lưu Drive (chưa xem được máy KTV nên chưa khẳng định do mạng hay do máy).
- Nguyên nhân treo: đọc ảnh, gửi ảnh và gọi Google Drive đều không có hạn chờ; ảnh gửi nguyên bản tới 10MB. Nghẽn ở đâu thì nút khoá mãi ở đó, không báo lỗi.
- Who: KTV, văn phòng tải ảnh. When: tải ảnh ở mọi màn. Where: phiếu xuất > Chuyển tiền, Nộp quỹ (có thêm % và nén), biên bản, nhận thiếu, trả hàng, vi phạm, ảnh linh kiện.
  What: hiện % đã gửi; đứng 30 giây thì tự gửi lại 1 lần, vẫn không được thì báo lỗi và mở lại nút; ảnh chuyển khoản trên 1,5MB tự nén. Why: KTV không xác nhận được tiền, phiếu kẹt.
  How: thấy báo lỗi thì đổi Wi-Fi / 4G rồi chọn lại ảnh; hoặc ghi chú thông tin chuyển khoản rồi bấm "Đã chuyển".
- Kiểm thử ở máy: máy chủ giả lập 7 ca (bình thường, hết hạn mức, máy chủ im, nghẽn hẳn, nghẽn lần đầu, mạng chậm, không đọc được ảnh) + nén ảnh; typecheck, build. Chưa thử trên iPhone thật.
- Mã việc: sửa lỗi, chủ hệ thống cho miễn mã (26/12/2026: "Sửa lỗi, miễn mã").
- Lên bản thật 26/12/2026: v1.645 (commit fecff86, không migration, Worker ccd1c53f); production phục vụ JS có "1.645".

## 26/12/2026 — TDH-070 · 3TNV-2601360 — API truy vết ca cho hệ DVBH "QC tồn" (chưa lên bản thật)

- Yêu cầu: BRD "Chốt nguyên nhân tồn" bản 6 (repo DVBH), phần 1/5. Chủ hệ thống báo đã duyệt triển khai 26/12.
- Đã làm: `POST /api/partner/v1/truy-vet-ca` (chỉ đọc): từ mã ca, ID Lada, mã đơn / ticket / phiếu xuất trả mọi đơn của ca kèm ticket, mốc Kho tiếp nhận / chuyển Mua hàng, phiếu xuất.
  Không migration, không đổi API cũ, không đổi màn hình.
- Lỗi gặp khi thử và đã sửa: phiếu xuất gom nhiều đơn của nhiều ca → mã phiếu chỉ được nhận khi phiếu có đúng 1 đơn; D1 chỉ cho 5 vế UNION trong 1 câu → tách 2 câu.
- Kiểm thử: chạy cả 1.693 ca tồn trên bản sao dữ liệu thật; chạy 4 câu SQL trên D1 thật (chỉ đọc) với 4 ca mẫu; typecheck. APP_VERSION nâng khi deploy.

## 26/12/2026 — v1.646: TDH-070 · 3TNV-2601360 — Đưa API truy vết ca lên bản thật

- Yêu cầu: "Làm tiếp phần 4" (repo DVBH). Màn "Chốt nguyên nhân" của DVBH cần API `POST /api/partner/v1/truy-vet-ca` (đã làm ở mục trên). Chỉ nâng phiên bản, không migration, không đổi màn hình.
- Lên bản thật 26/12/2026 13:36: v1.646 (commit c41c0d9, Worker 7822f6f4). DVBH gọi lượt đầu lúc 14:01: đủ 1.687 ca, không lỗi.

## 26/12/2026 — TDH-065 · BRD bản 5: Đồng bộ tên và giá linh kiện — làm rõ bối cảnh (chưa sửa code)

- Giám đốc trả về (nguyên văn): "Ko hiểu vì sao tên lại lệch và lại phải đổi, bối cảnh chưa rõ".
- Chủ hệ thống giải thích (nguyên văn): "app cho phép GS tạo linh kiện để đặt trước khi hệ thống ghi nhận hàng về kho => khi hàng về kho hoặc đối tác phản hồi thì có thể phát sinh tên
  bị đổi => khi đó đơn đã đặt rồi, tên được gán cố định nên cần sửa lại cho khớp. không sửa vẫn được nhưng ưu tiêu sửa lại để khớp các hệ thống."
- Đã làm: viết lại phần Hiện trạng theo câu hỏi (vì sao tên đổi, vì sao đơn giữ tên cũ, ví dụ thật, không sửa có sao không, bao nhiêu đơn); cách làm giữ nguyên bản 4 (`thiet-ke/dong-bo-ten-lk-v4.html`).
- Số thật (chỉ đọc, 26/12): từ 01/10 có 225 mã tạo trong app (221 do Giám sát), 77 mã sau đó đổi tên hoặc đổi / gộp mã — trường hợp này app ĐÃ tự sửa tên trên đơn. 84 đơn (31 mã) chưa chốt đang lệch tên
  đều là mã có sẵn, đối tác đổi tên trên bảng giá. Ngày 25/12 là 240 đơn; 158 đơn lệch tên đã được Kế toán chốt sau lúc đếm.
- Chưa sửa code, chờ duyệt + mã MAY.

## 28/12/2026 — TDH-065 · 3TNV-2601378 — Đồng bộ tên và giá linh kiện: chia phần triển khai (đang làm)

- Yêu cầu (nguyên văn): "Làm TDH-065"; chủ hệ thống báo 28/12: "tất cả các dự án này đã được duyệt". Làm theo BRD bản 5 `thiet-ke/dong-bo-ten-lk.html`, nhánh `tdh-065`, lên bản thật ở phần 6.
- Các phần, mỗi phần 1 commit:
  1. Tên: danh mục đổi tên thì đơn chưa chốt + ticket THB đang mở đổi theo; đơn đã chốt / đã xuất giữ nguyên; ghi Lịch sử mã.
  2. Lưu đơn giá lúc Kế toán duyệt tiền; phiếu đã khoá / đã chốt và file MISA tính theo giá đã lưu.
  3. Giá đổi: phiếu chưa khoá tính lại ngay; KTV đã chuyển mà thiếu thì về Chờ KTV chuyển + báo KTV; ghi "Đổi giá" vào Lịch sử mã.
  4. Cảnh báo Kế toán "Giá LK đã đổi" ở phiếu đã khoá, nút Đã xem.
  5. Màn "Đơn lệch danh mục" + đồng bộ tay.
  6. Thử toàn bộ, lên bản thật, chạy bù.
- Số thật 28/12 (chỉ đọc): 84 đơn lệch tên trong phạm vi (70 chưa vào phiếu, 14 phiếu Đang tạo phiếu) + 13 ticket THB.

## 28/12/2026 — TDH-065 · 3TNV-2601378 — Phần 1/6: đồng bộ tên (chưa lên bản thật)

- Who: hệ thống tự làm; Kho, Kế toán, KTV thấy tên mới. When: ngay lúc danh mục đổi tên. Where: tên trên đơn, phiếu; Bảng giá › chi tiết mã › Xét duyệt mã (lịch sử).
  What: đơn chưa chốt + ticket THB đang mở lấy tên mới; đơn đã chốt / đã xuất giữ tên cũ. Why: cùng một món mang 2 tên. How: không ai phải bấm.
- Đổi so với trước: xác nhận / đổi / gộp mã trước đây sửa tên trên MỌI đơn, nay chỉ đơn chưa chốt (ý 3 BRD).
- Kiểm thử: 13 phép thử đạt (15 trạng thái đơn, 6 đường đổi tên, chạy lại không đổi); typecheck 2 bên. Chạy thử điều kiện trên D1 thật (chỉ đọc, 20ms): 84 đơn, 14 ticket (thêm 1 ticket mang mã đã gộp).
- Còn dở: phần 2 – 6. Đơn đang lệch sẵn chưa đổi, chờ chạy bù ở phần 6.

## 28/12/2026 — TDH-065 · 3TNV-2601378 — Phần 2/6: lưu đơn giá lúc khoá tiền (chưa lên bản thật)

- Yêu cầu (nguyên văn): "Làm tiếp phần 2".
- Who: Kế toán, KTV thấy tiền phiếu không tự đổi. When: từ lúc Kế toán duyệt tiền / phiếu gửi kế toán. Where: phiếu xuất, file MISA mẫu Bán hàng. What: tính theo đơn giá đã lưu.
  Why: phiếu đã chốt mà đối tác đổi giá thì file MISA tải lại ra số khác tiền KTV đã chuyển. How: tự động; Kế toán huỷ duyệt thì tính lại giá mới.
- Kiểm thử: 25 phép thử đạt (12 phép mới); typecheck; Worker khởi động được. Đối chiếu dữ liệu thật (đọc về máy, đã xoá): 4.049 phiếu đã khoá, lưu giá 4.854 dòng, 0 phiếu đổi tiền;
  giả lập đổi giá toàn bộ danh mục: 0 phiếu đã khoá đổi tiền, 31 / 34 phiếu chưa khoá đổi theo giá mới.
- Còn dở: phần 3 – 6. Phần 6 chạy bù lưu giá cho phiếu cũ; 66 phiếu cũ có tiền tính lại khác tiền đã lưu trên phiếu, xem lại trước khi chạy bù.

## 28/12/2026 — TDH-065 · 3TNV-2601378 — Phần 3/6: giá đổi thì phiếu chưa khoá tính lại, KTV chuyển bổ sung (chưa lên bản thật)

- Yêu cầu (nguyên văn): "Làm tiếp phần 3".
- Who: KTV, Kế toán, Mua hàng. When: ngay khi giá danh mục đổi (gia88 ban đêm, giá tạm, đổi / gộp mã). Where: phiếu xuất và chi tiết đơn › Chuyển tiền; chuông; Bảng giá › chi tiết mã › lịch sử.
  What: phiếu chưa khoá tính lại tiền; KTV đã chuyển mà thiếu thì về "Chờ KTV chuyển bổ sung" kèm số thiếu; giá giảm thì phần thừa vào quỹ. Why: tránh phiếu mang giá cũ, KTV chuyển sai số.
  How: KTV mở phiếu, xem ô vàng, chuyển đúng số thiếu, thêm ảnh, bấm "Đã chuyển".
- Lỗi thấy khi xem màn hình và đã sửa: "Còn phải chuyển" hiện cả tổng phiếu dù KTV chỉ thiếu phần chênh; "Số tiền thực nhận" điền sẵn số mới khi giá giảm, Kế toán bấm luôn thì phần thừa không vào quỹ KTV.
- Kiểm thử: 41 phép thử đạt (16 phép mới); typecheck 2 bên, build; xem chi tiết phiếu trên app chạy với dữ liệu giả (Kế toán màn máy tính, KTV khung rộng 500px).
  Chưa xem bằng mắt: khung 375px, danh sách phiếu, dòng mới ở lịch sử mã. Để phần 6.
- Còn dở: phần 4 – 6.

## 28/12/2026 — TDH-065 · 3TNV-2601378 — Phần 4/6: cảnh báo Kế toán "Giá LK đã đổi" (chưa lên bản thật)

- Yêu cầu (nguyên văn): "Làm tiếp phần 4".
- Who: Kế toán, Admin. When: giá danh mục đổi khi phiếu đã duyệt tiền mà chưa chốt xong. Where: Phiếu xuất › ⚠ Giá LK đã đổi, Trang chủ › Cần làm, nhãn trên phiếu, đầu chi tiết phiếu.
  What: popup giá đã duyệt → giá mới từng đơn, nút "Đã xem"; tiền phiếu và file MISA không đổi. Why: Kế toán biết giá đã khác khi chốt. How: bấm nhãn, xem, bấm "Đã xem".
- Khác BRD: "Theo giá mới" ghi cạnh số tiền ở cột "Tiền cần chuyển", không thêm cột riêng; "Đã xem" xem lại ở đầu chi tiết phiếu, không phải trong Lịch sử phiếu; đơn không đổi tiền thì không cảnh báo.
- Kiểm thử: 55 phép thử đạt (14 phép mới); typecheck 2 bên, build; xem màn máy tính + khung 375px với dữ liệu giả, bấm "Đã xem" chạy đủ. Đã xem bù phần 3: danh sách phiếu, khung 375px, lịch sử mã.
- Còn dở: phần 5 – 6.

## 28/12/2026 — TDH-065 · 3TNV-2601378 — Phần 5/6: màn Đơn lệch danh mục + đồng bộ tay (chưa lên bản thật)

- Yêu cầu (nguyên văn): "Làm tiếp phần 5".
- Who: Mua hàng, Admin bấm; Kế toán, Kho, người quản lý danh mục xem. When: kiểm tra định kỳ, có người báo lệch, chạy bù lần đầu. Where: Bảng giá › Đơn lệch danh mục.
  What: danh sách mã còn đơn mang tên / giá cũ, xem trước rồi đồng bộ, tải Excel. Why: sửa đơn lệch từ trước và khi có sự cố. How: tick mã, bấm "Đồng bộ N đơn", xem popup, bấm "Đồng bộ".
- Khác BRD: bỏ ô lọc "Đổi từ ngày", thay bằng cột "Danh mục cập nhật" lọc / sắp xếp được; thêm cột Ticket THB; phiếu đổi tiền thật chỉ tính ở popup, cột ngoài là số phiếu sẽ tính lại.
- Kiểm thử: 63 phép thử đạt (8 phép mới); typecheck 2 bên, build; xem màn máy tính, khung 375px, giao diện mới, vai Kế toán, bấm đồng bộ xong danh sách rỗng (dữ liệu giả).
- Số thật 28/12 (chỉ đọc, 0,25 giây): 33 mã, 86 đơn cần đồng bộ (84 lệch tên, 3 lệch giá, 1 đơn lệch cả hai), 0 phiếu phải tính lại.
- Còn dở: phần 6 (thử toàn bộ, lên bản thật, chạy bù).

## 28/12/2026 — v1.647: TDH-065 · 3TNV-2601378 — Phần 6/6: lên bản thật + chạy bù

- Yêu cầu (nguyên văn): "Làm tiếp phần 6" (gộp vào main, deploy bản thật và chạy bù dữ liệu).
- Tra 66 phiếu cũ tính lại khác tiền đã lưu: 41 phiếu lệch giả do bản tải thử thiếu hạn mức dự phòng, khách lẻ, nhật ký chốt. Còn 25 phiếu lệch thật (21/09 – 05/12), đều đã kết thúc;
  phần lớn do luật chiết khấu đổi hoặc giá sửa tay sau khi phiếu chốt. Chạy bù bỏ qua 25 phiếu này, không sửa tiền.
- Trước khi lên bản thật: 63 phép thử đạt, typecheck 2 bên, 3 migration chạy được trên D1 cục bộ, wrangler dry-run.
- Lên bản thật 28/12/2026 10:18: v1.647 (commit 94e8f9d, Worker 4f2479ce, migration 0149 – 0151 đã áp dụng). Không thấy lỗi trong 40 giây theo dõi sau deploy (109 lượt gọi).
- Chạy bù đơn giá: lưu 4.820 dòng của 2.126 phiếu đã khoá, 0 phiếu đổi tiền; bỏ qua 25 phiếu cũ nêu trên. Thử giả lập giá danh mục tăng 50% trên bản sao: không thêm phiếu nào lệch.
- Chạy bù đồng bộ (ghi tên "Hệ thống" ở Lịch sử mã): 84 đơn đổi tên (69 chưa vào phiếu, 15 trong phiếu Đang tạo phiếu), 3 đơn đổi giá, 13 ticket thiếu hàng bảo hành. 0 phiếu đổi tiền, 0 KTV phải chuyển thêm,
  0 cảnh báo Kế toán. Sau chạy bù màn Đơn lệch danh mục còn 0 mã.
- Tồn: 25 phiếu cũ chưa lưu đơn giá, tải lại file MISA vẫn ra số tính theo luật hiện tại, khác tiền đã thu (như trước nay).

## 28/12/2026 — TDH-073 · 3TNV-2601392 — BRD bản 3: Kế toán, Kho đổi mã linh kiện trên đơn từ app đổi trả (chưa sửa code)

- Yêu cầu (nguyên văn): "sao đơn linh kiện này kế toán không sửa được mã linh kiện (do bị sai hoặc đổi hàng): PCN-005121" → "Viết đề xuất cho Kế toán đổi mã và báo về app đổi trả, chưa sửa code".
- Nguyên nhân: 8 đơn còn trong phiếu có `nguon_tao = 'doitra'` nên `PATCH /don-hang/:id` chặn đổi mã (luật v1.498). Phiếu trả về "Đang tạo phiếu" vẫn giữ mã đơn hàng + mã MISA
  nên `phanLoaiHuyDon` coi là Kế toán đã xử lý → app đổi trả cũng không sửa được. Kẹt cả hai app.
- Đề xuất: mở khoá đúng ô mã linh kiện khi phiếu "Đang tạo phiếu", bắt buộc lý do, giữ nguyên số DDH. App đổi trả tự nhận mã mới qua đường kéo `GET /don-sc` sẵn có (15 phút / lúc mở đơn).
- Số thật (chỉ đọc, trưa 28/12): 29 đơn từ app đổi trả, 9 đơn đang xử lý; Kế toán đã đổi mã 77 đơn thường từ 01/12.
- File: `thiet-ke/ke-toan-doi-ma-don-doi-tra.html` + `.spec.py`. Còn 2 câu cần chốt (cảnh báo tồn; ghi lịch sử bên app đổi trả). Chưa ghi gì vào dữ liệu thật.
- Bản 2 (28/12/2026): chủ hệ thống chốt B cả hai câu, nguyên văn: "Chốt B cả hai. Cảnh báo tồn kho, chỉ sửa app Đặt linh kiện; anh gửi mã TDH sau". Hết câu cần chốt; bản 1 giữ ở `-v1`. Chờ mã TDH để commit, chờ duyệt trên Mây để sửa code.
- Bản 3 (28/12/2026): chủ hệ thống thêm (nguyên văn): "cho phép cả kho". Kho (6 tài khoản) đổi mã như Kế toán, bắt buộc lý do, Kế toán vẫn chốt cuối. Còn 1 câu: Kho đổi trên đơn thường không (đề xuất: không). Bản 2 giữ ở `-v2`.
- Chốt bản 3 (28/12/2026), nguyên văn: "Chỉ đơn đổi trả. Chốt BRD theo bản 3; đơn thường vẫn do Kế toán đổi". Hết câu cần chốt. Chờ mã TDH để commit, mã MAY đã duyệt để sửa code.
- Mã việc: TDH-073 · 3TNV-2601392 (hạn 05/01/2027). Chờ mã MAY đã duyệt mới sửa code.

## 28/12/2026 — v1.648: TDH-073 · 3TNV-2601392 — Kế toán, Kho đổi mã linh kiện trên đơn từ app đổi trả

- Chủ hệ thống cho làm trước khi có mã MAY (nguyên văn): "việc này ko ảnh hưởng đến các luồng khóa, nên có thể tự triển khai trước". Làm theo BRD bản 3 (`thiet-ke/ke-toan-doi-ma-don-doi-tra.html`).
- Đã làm: `backend/src/lib/doiMaDonDoiTra.ts`, `GET` + `POST /dat-mua-lk/don-hang/:id/doi-ma-lk`, cờ `duoc_doi_ma_lk` ở chi tiết đơn, nút "Đổi mã LK" (`DoiMaLk.tsx`), bản dịch EN / ID. Không migration.
- Who: Kế toán, Tác nghiệp, Kho, Admin đổi; NV sửa chữa / Admin BH thấy mã mới bên app đổi trả. When: phiếu "Đang tạo phiếu" (kể cả Kế toán vừa trả về). Where: chi tiết đơn › Mã tham chiếu › Mã LK.
  What: đổi đúng mã linh kiện, giữ số DDH và phiếu. Why: PCN-005121 kẹt 8 đơn vì cả hai app đều khoá. How: bấm nút → chọn mã → ghi lý do → Lưu; mã mới thiếu tồn thì cảnh báo, bấm "Vẫn lưu mã mới".
- Kiểm thử ở máy (D1 tạm, dữ liệu giả): 32 ca qua API theo vai Kế toán / Kho / KTV / GS, gồm 2 người bấm cùng lúc, thiếu tồn, phiếu chờ Kế toán / đã chốt, đơn thường, đơn trừ công nợ, đơn mua hàng có giá chốt,
  và app đổi trả kéo về thấy mã mới. Bấm thử giao diện bằng vai Kho. Typecheck, build qua.
- Lên bản thật 28/12/2026: v1.648 (commit 730d62a, Worker 6cc54519). Trang thật đã trả v1.648; 8 đơn của PCN-005121 vẫn mang mã 2013100243, đủ điều kiện đổi, chờ Kế toán / Kho tự đổi.

## 28/12/2026 — v1.649: Sửa lỗi đổi mã linh kiện nhưng công nợ vẫn theo mã cũ

- Chủ hệ thống (nguyên văn): "Cảnh báo, vẫn cho lưu … hiện cảnh báo vượt trần, đơn vẫn ở phiếu" và "đây là fix lỗi nên có thể commit và push luôn." Phân tích + số liệu: `docs/de-xuat/sua-cong-no-khi-doi-ma.md`.
- Nguyên nhân: `so_tien_cong_no` chỉ tính lúc tạo đơn; "✎ Sửa" và Kho đổi linh kiện tương đương không tính lại. Từ 01/12 Kế toán đổi mã 10 đơn công nợ, 5 đơn lệch (148.100đ). Công nợ hiện tại vẫn đúng nhờ lần nạp MISA 08:54 28/12.
- Đã sửa: `backend/src/lib/congNoDoiMa.ts` (công thức + xét trần dùng chung), `PATCH /don-hang/:id`, `applyThieuLkLog`, `doiMaDonDoiTra.ts`; hộp hỏi `canhBaoTran.ts`. Không migration, không sửa đơn cũ.
- Who: Kế toán, Tác nghiệp, Kho; KTV có công nợ đúng ngay. When: sửa mã / số lượng / loại đề xuất, Kho đổi linh kiện tương đương. Where: chi tiết đơn, phiếu xuất, ticket Thiếu hàng. What: công nợ = giá công nợ mã mới × số lượng,
  nhật ký ghi số cũ và mới. Why: công nợ tạm tính sai tới lần nạp MISA sau, đơn mới bị chặn / cho qua sai trần. How: lưu như cũ; vượt trần thì hiện số vượt, bấm "Vẫn lưu".
- App Kho vận gọi qua API đối tác chưa có hộp cảnh báo: vẫn lưu, nhật ký ghi số vượt.
- Kiểm thử ở máy (D1 tạm): 27 ca API + bấm thử hộp cảnh báo bằng vai Kế toán. Typecheck, build qua. Đường API đối tác của app Kho vận chưa gọi thử.
- Lên bản thật 28/12/2026: v1.649 (commit cdf7633, Worker 518c17d0). Trang thật đã trả v1.649; chưa thử trên đơn thật.

## 28/12/2026 — TDH-074 — BRD bản 1: Đơn chưa thanh toán không giữ hàng (chờ Giám đốc duyệt, chưa đưa code lên)

- Yêu cầu (nguyên văn): "sửa logic đơn chưa thanh toán thì không giữ chỗ nữa." Trường hợp thật: mã 2010020187, kho còn 9, đơn 50 cái chưa trả tiền chặn đơn 5 cái và 1 cái đặt sau.
- BRD: `thiet-ke/don-chua-tra-tien-khong-giu-hang.html` + `.spec.py`. Trạng thái thẻ TDH-074: "Chờ Giám đốc duyệt".
- Code đã viết và thử ở máy (11 ca), chưa commit, chưa đưa lên bản thật; chờ duyệt.

## 28/12/2026 — TDH-074 — Đơn chưa thanh toán không giữ hàng: viết code ở máy (số bản dự kiến 1.650, sau đổi thành v1.655)

- Yêu cầu (nguyên văn): "sao mã 2010020187 này có hàng tồn kho mà sáng nay ktv đặt hàng lại bị báo thiếu lk" → "sửa logic đơn chưa thanh toán thì không giữ chỗ nữa."
- Nguyên nhân: kho 6803 còn 9; DDH-012862 đặt 50 từ 24/12, chưa trả tiền, vẫn giữ chỗ → DDH-013293 (5) và DDH-013304 (1) sáng 28/12 bị báo "còn 0".
- Đã sửa `lib/tonKhoCongTy.ts`: đơn "Cho thanh toan" không giữ hàng; khi trả tiền xét lại tồn, trừ cả đơn đặt sau đã duyệt để không cấp trùng. Không migration.
- Who: KTV đặt hàng, Kho, Kế toán. When: tạo đơn, xác nhận tiền, hàng về. Where: mọi nơi tính tồn kho công ty. What: đơn lớn chưa trả tiền không chặn đơn nhỏ. Why: báo thiếu oan. How: tự động, thao tác như cũ.
- Kiểm thử ở máy (D1 tạm, đặt đơn + duyệt tiền qua API thật): 11 ca, gồm đơn cũ trả tiền muộn không duyệt trùng hàng. Typecheck, build qua.
- Còn lại: đơn ĐÃ trả tiền mà thiếu hàng ("Chờ hàng") vẫn giữ chỗ, vẫn có thể chặn đơn nhỏ đặt sau.

## 30/12/2026 — TDH-076 · 3TNV-2601412 — BRD bản 2: KPI Kho, tỷ lệ thiếu hàng chốt đến ngày 10 tháng sau (đã chốt nội dung, chưa sửa code)

- Yêu cầu (nguyên văn): "tỉ lệ này =số lk thiếu/tổng số lk đã đặt. từ bây giờ tình KPI lùi tháng nên đổ số vào chốt ngày 10 vì có nhiều mã cuối tháng ktv đặt mua nhiều đột xuất
  theo doanh thu (đơn đặt sẽ tính đến hết ngày cuối tháng N, nhưng tỷ lệ thiếu hàng tính đến ngày 10 tháng sau N + 1) * LK B2B ko tính cho kho, vì đối tác ko cho hàng sang
  * máy đặt về đổi mới cũng ko tính vào KPI kho được 9 (cứ đơn đặt máy là ko tính vào tỷ lệ thiếu kho)".
- BRD: `thiet-ke/kpi-ty-le-thieu-hang.html` + `.spec.py` (bản 1: `-v1`).
- Đã chốt 30/12: LK thiếu = còn thiếu đến hết ngày 10 tháng N+1; áp dụng từ tháng 12/2026, tháng 11 giữ số cũ; cột Tuần theo tuần đặt hàng; từ ngày 11 app tự tính lại và ghi "Đã chốt".
- Tính thử chỉ đọc trên số thật tháng 11: MB 2,97% → 1,13% (33 / 2.915 LK), MN 3,16% → 0,71% (54 / 7.576 LK). Tháng 10 cùng cách: MB 3,81%, MN 1,82%.
- Lưu ý: tháng 11 có 2 đơn tên "Máy…" mà danh mục khai Phân loại "Khác" → vẫn bị tính tới khi sửa phân loại.
- Còn dở: chờ mã MAY đã duyệt mới sửa `backend/src/routes/bcKpiThang.ts` + `frontend/src/modules/BcKpisThangModule.tsx`; cần lên bản thật trước 10/01/2027.

## 30/12/2026 — v1.650 (sửa lỗi - chủ hệ thống cho sửa luôn, không cần mã Mây): Còn tồn kho mà báo thiếu hàng

- Yêu cầu (nguyên văn): "sao linh kiện này còn tồn kho mà lại báo thiếu hàng?" (2013100266, khu vực MB3) → "Sửa luôn" → "kho snk chung 2 miền nhưng chỉ có 1 số mã riêng độc lập,
  nên sẽ chỉ trừ nếu đặt mã lk đó có trong kho snk".
- Nguyên nhân: từ v1.619 app trừ đơn của khu vực khác nếu chung bất kỳ kho nào; kho Sanaky SNKMB gán cả 2 miền nên 30 chiếc của 6 đơn miền Nam bị trừ vào 25 chiếc ở kho miền Bắc.
- Who: mọi người tạo đơn, Kho. When: kiểm tồn lúc tạo đơn, hàng về, gợi ý miền khác, API tồn kho đối tác. Where: form tạo đơn, Thiếu hàng. What: chỉ trừ đơn khu vực khác khi chung kho đang có chính mã đó.
  Why: báo hết hàng sai, KTV phải chờ oan. How: thao tác như cũ.
- Ảnh hưởng trước khi sửa (tồn 30/12): MB3 60 mã bị trừ sai, 13 mã báo hết dù còn; MN3 36 / 11.
- Kiểm thử: chạy câu SQL mới trên số thật (chỉ đọc): MB3 còn 25; 38 mã kho SNK vẫn trừ chung 2 miền; 0 mã khác bị trừ chéo. Trên máy: 5 trường hợp kiểm tra đơn đúng (đủ / vượt tồn, mã SNK, gợi ý miền khác). Typecheck.
- Lên bản thật 30/12/2026: v1.650 (commit 4075042, không migration, Worker f1377e61). Rà 235 đơn đang Chờ hàng / Chờ thanh toán: 1 đơn bị oan do lỗi này là DDH-013549 (A041-306, B2B_MN), chưa tự duyệt — bấm "Rà soát hàng về" hoặc đợi lần import tồn kế tiếp.

## 30/12/2026 — v1.651 (sửa lỗi, không cần mã Mây: không đổi luồng, quy trình): Bấm Mã LK trong đơn không hiện cửa sổ linh kiện

- Yêu cầu (nguyên văn): "bug: trong giao diện đơn đặt nếu ấn vào link kiện, cửa số thông tin linh kiện đó không hiện ra".
- Nguyên nhân: từ v1.608 cửa sổ chi tiết đơn được gắn thẳng vào `<body>`, còn cửa sổ linh kiện vẫn vẽ tại chỗ nên mở ra nhưng nằm DƯỚI cửa sổ đơn.
- Đã sửa: cửa sổ linh kiện (`PartDetailDrawer`) cũng gắn vào `<body>`, mở sau nên nằm trên. Không đổi API, không migration.
- Who: mọi người xem đơn. When: đang xem chi tiết đơn, cần tra linh kiện. Where: chi tiết đơn › Mã tham chiếu › Mã LK (máy tính, điện thoại). What: hiện lại cửa sổ linh kiện (Tổng quan / Tồn kho / Đặt hàng / Liên quan).
  Why: bấm mà không thấy gì, phải sang Bảng giá tra tay. How: bấm Mã LK; bấm Đóng thì về lại đơn đang xem.
- Kiểm thử ở máy (bản sao D1): mở từ đơn hiện trên cùng; mở đơn khác từ tab Đặt hàng rồi đóng về đúng lớp; Đóng về lại đơn; khổ điện thoại; Bảng giá mở chi tiết + Sửa thông tin vẫn đúng. Typecheck, build qua.

## 30/12/2026 — v1.652 (sửa lỗi - chủ hệ thống xác nhận 30/12, không cần mã Mây): Đơn linh kiện B2B tính Giá EU

- Yêu cầu (nguyên văn): "đối với linh kiện B2B: đơn lk b2b đều áp dụng giá EU, nếu ko có giá EU lấy giá NY" · "giá EU là giá End users" · "ko cần, đây là fix lỗi".
- Trước đó: B2B tính Giá KTV; có hóa đơn / KH chuyển khoản / KH lẻ thì tính giá niêm yết (chốt 27/11, v1.575). Cột Giá EU có trong Bảng giá nhưng không dùng để tính tiền.
- Who: KTV, TN, Kế toán. When: đơn MUA và TRỪ CÔNG NỢ có LK nhóm B2B. Where: form tạo đơn, chi tiết đơn, phiếu xuất. What: tính Giá EU, không có thì giá niêm yết; nhãn mới "Giá EU (linh kiện B2B)".
  Why: đơn B2B đang thu sai giá. How: thao tác như cũ, app tự tính; giá chốt tay vẫn thắng.
- Không đổi: phiếu Kế toán đã duyệt tiền, giá chốt tay, mua hàng công nợ đối tác, công nợ KTV.
- Số thật lúc sửa: 2.653 LK B2B, 429 có Giá EU. 9 đơn chưa khoá tiền có Giá EU; phiếu PMH-005313 sẽ từ 1.296.880đ về 1.185.600đ, chưa ai chuyển tiền.
- Cần rà: 3 mã có Giá EU cao hơn giá niêm yết (A041-314, A041-348, A041-369), app vẫn lấy Giá EU.
- Kiểm thử ở máy (bản sao D1, chạy song song mã cũ / mới): 16 ca đạt, gồm khách chuyển khoản, hóa đơn, KH lẻ, dự trữ, trừ công nợ, không có Giá EU, giá chốt tay, đối tác, LK Karofi, phiếu khoá cũ / mới. Tính lại phiếu và cảnh báo Kế toán đúng. Typecheck, build qua.
- Lên bản thật 30/12/2026 14:42: v1.652 (commit 60c6b09, migration 0152, Worker 01915b8d), gồm cả v1.651 (commit a30bda2, Worker d8b9e0b6). 8 mã B2B đang trong hàng đợi, cron 15:00 tính lại các đơn / phiếu chưa khoá.

## 30/12/2026 — v1.653 — TDH-076 · 3TNV-2601412 (đã duyệt, chủ hệ thống báo 30/12): KPI Kho, tỷ lệ thiếu hàng chốt đến hết ngày 10 tháng sau

- Yêu cầu (nguyên văn): "dự án này đã được duyệt => triển khai" (thẻ TDH-076). Làm đúng BRD bản 2 `thiet-ke/kpi-ty-le-thieu-hang.html`.
- Who: Kho, quản lý, văn phòng, Admin xem; KTV / Vệ tinh không vào được (không đổi).
- When: từ báo cáo tháng 12/2026. Đến hết 10/01/2027 là Tạm tính; từ 11/01/2027 người mở đầu tiên thì app tự tính số Đã chốt.
- Where: Hệ thống › BC KPIs tháng › KPIs Kho (web, điện thoại) và file Excel.
- What: Tỷ lệ = SL còn thiếu đến hết ngày 10 tháng N+1 ÷ tổng SL đặt trong tháng N. Bỏ B2B, đơn đặt máy, KH lẻ, đơn hủy, "Do nhà máy hết hàng". Thêm nhãn Tạm tính / Đã chốt, số LK dưới thẻ, cột Máy, Tuần đặt.
- Why: KTV đặt dồn cuối tháng, hàng chưa kịp về đã bị tính thiếu; máy và B2B không thuộc trách nhiệm Kho.
- How: mở tháng như cũ; muốn số mới trong lúc Tạm tính thì bấm Tính lại.
- Không đổi: Tốc độ Kho (chốt cuối tháng), tab Năng suất, mục tiêu 1,5% / 2%, số tháng 11 trở về trước. Không migration.
- Kiểm thử: chạy chính hàm mới trên số thật (chỉ đọc). Tháng 11: MB 33 / 2.915 = 1,13%, MN 54 / 7.576 = 0,71%, từng tuần khớp BRD; tháng 10 MB 3,81%, MN 1,82%. Mã cũ và mới ra cùng kết quả cho tháng 11 cách cũ;
  tốc độ Kho giống hệt. Excel: SL sheet "Đơn thiếu LK" = tử số, công thức đúng cột, bản cũ giữ bố cục. API ở máy: tự tính lại khi quá hạn / bản kiểu cũ, chặn tháng tương lai. Màn hình máy tính + điện thoại. Typecheck, build qua.
- Số tạm tính tháng 12 (đến hết 29/12): MB 97 / 5.596 = 1,73%, MN 353 / 6.446 = 5,48%.
- Lên bản thật 30/12/2026 18:13: v1.653 (commit 5f43825, không migration, Worker fd495484), lịch cron kiểm lại đủ. Số tháng 11 đã lưu giữ nguyên (MB 2,97%, MN 3,16%). Tháng 12 đang có bản chụp kiểu cũ (tạo 17:54 30/12), app tự tính lại theo cách mới ở lần mở kế tiếp.

## 30/12/2026 — v1.654 — TDH-076 · 3TNV-2601412 (chủ hệ thống chốt 30/12): KPI thiếu hàng cách mới áp dụng từ tháng 11/2026

- Yêu cầu (nguyên văn): "Áp dụng tháng 11. Lưu số cũ vào nhật ký, đổi mốc sang tháng 11, đưa lên bản thật". Thay điều đã chốt "áp dụng từ tháng 12, tháng 11 giữ số cũ" (BRD bản 2 → bản 3).
- **Số tháng 11 cũ, trước khi ghi đè** (bản chụp tạo 05/12/2026 10:48, chốt 00:00 01/12, 4.432 đơn, 1.396 PXK):

| Miền | Tỷ lệ thiếu hàng | Kho xuất ≤24h |
|---|---|---|
| MB | 109 / 3.674 = 2,97% | 428 / 476 = 89,92% |
| MN | 273 / 8.650 = 3,16% | 786 / 902 = 87,14% |

- **Số tháng 11 cách mới** (xét thiếu đến hết 10/12): MB 33 / 2.914 = 1,13%, MN 54 / 7.576 = 0,71%; Kho xuất ≤24h giữ nguyên. MB ít hơn 1 LK so với BRD vì mã 1001040933 đã đổi Phân loại thành "Máy".
- Who: Kho, quản lý, văn phòng. When: xem KPI tháng 11 trở đi. Where: Hệ thống › BC KPIs tháng. What: tháng 11 tính theo đơn đặt trong tháng, chốt hết 10/12. Why: đánh giá KPI tháng 11 theo cách mới.
  How: mở tháng 11, app tự tính lại 1 lần và ghi "Đã chốt".
- Tháng 10 trở về trước không đổi. Không migration. Bản chụp cũ đầy đủ lưu ở máy: `backups/kpi_2026-11_cach_cu_261230.json` (không lên GitHub).
- Kiểm thử: chạy hàm thật trên số thật (chỉ đọc), bản tháng 11 đang lưu được nhận là cần tính lại, tháng 10 thì không; SL đơn thiếu = tử số; tốc độ Kho giống bản đang lưu. Typecheck, build qua.
- Lên bản thật 30/12/2026: v1.654 (commit 41b54c7, Worker 82896f04). Tháng 11 được ghi đè ở lần mở kế tiếp của người dùng.

## 31/12/2026 — v1.655 — TDH-074 · 3TNV-2601403: Đơn chưa thanh toán không giữ hàng — ghép bản chính, thử lại, lên bản thật

- Duyệt: Giám đốc duyệt BRD trên Mây 09:55 ngày 29/12/2026. Chủ hệ thống chỉ cho "ghép code, thử lại, chưa deploy". Nhánh `giu-hang-chua-tt`, đã ghép `origin/main` v1.654 (2389cca). Không migration.
- Quan hệ với bản sửa v1.650 (30/12): không trùng, không trái nhau. v1.650 quyết đơn của khu vực nào bị trừ (chỉ khi chung kho đang có mã đó); việc này quyết đơn ở trạng thái nào bị trừ. Ghép: đơn bị trừ khi thoả cả hai.
- Xung đột 5 file: `lib/tonKhoCongTy.ts` (giữ tham số đánh số của v1.650, thêm vế "đơn đặt sau đã duyệt"), tài liệu API đối tác, `noiDung.ts` (ghép 2 câu), `version.ts` (1.655), nhật ký (giữ cả hai).
- Sửa thêm khi thử: trong cùng 1 lần đặt, dòng thiếu hàng chưa trả tiền vẫn chặn dòng sau cùng mã (trái BRD). Đã sửa ở `danhGiaPhieu` (`lib/tuDongDuyet.ts`).
- Who: KTV / người đặt hộ, Kế toán, Kho. When: tạo đơn, xác nhận tiền, đổi khu vực, hàng về. Where: form tạo đơn, phiếu xuất, Thiếu hàng, API tồn kho đối tác. What: đơn chưa trả tiền không chặn đơn khác; trả tiền thì xét lại tồn.
  Why: kho còn 9 cái mà đơn 1 cái bị báo thiếu vì đơn 50 cái chưa trả tiền. How: thao tác như cũ.
- Kiểm thử ở máy (D1 tạm, qua API, cắt hết kết nối app khác): 11 ca cũ + 14 ca mới (kho chung / kho riêng 2 khu vực, đổi khu vực, cho thanh toán sau, cùng 1 lần đặt, đơn đã chốt MISA, hàng về) đều đạt. Đối chứng v1.654 chạy 11 ca mới đầu tiên: sai 7. Typecheck 2 phía, build qua.
- Chưa kiểm: số thật, màn hình trên trình duyệt, lời gọi API tồn kho đối tác.
- Lên bản thật 31/12/2026: v1.655 (commit bd37fef, không migration, Worker 909444fd), chủ hệ thống đồng ý ("Đưa lên bản thật"). Bản trước để lùi: Worker 82896f04 (v1.654).
- Kiểm sau khi lên (chỉ đọc số thật): 9 mã vừa có tồn vừa có đơn "Chờ thanh toán"; 5 mã trước báo hết nay còn hàng: 2010021396, 2010021397 (MN2, còn 1), 2012010254 (MB2, còn 4), 3003030269, 3004010545 (MN3, còn 1). Đơn "Chờ thanh toán" cũ không tự đổi, xét lại khi trả tiền.

## 31/12/2026 — v1.656 — TDH-074 · 3TNV-2601403 (sửa lỗi, chủ hệ thống cho dùng mã TDH-074): Báo thiếu hàng bảo hành trừ tồn lặp

- Phát hiện khi đọc code lúc ghép TDH-074. Khi app Bảo hành đổi trả báo thiếu hàng, app tính tồn của miền bằng cách cộng đơn của từng khu vực MB1, MB2, MB3.
  Từ v1.619 mỗi lần tính đã gồm đơn của mọi khu vực chung kho, nên 1 đơn bị trừ 3 lần: kho còn 10, có 1 đơn x2 thì báo còn 4 thay vì 8.
- Đã sửa: thêm `computeTonKhoPhatSinhNhieuKv` (`lib/tonKhoCongTy.ts`, dùng lại `DON_GIU_HANG_SQL`), `tonKhaDungMien` (`routes/suachuaPartner.ts`) gọi 1 lần cho cả miền. Không migration, không đổi API.
- Who: Kho, Mua hàng, app Bảo hành đổi trả. When: app đó báo thiếu linh kiện cho đơn Đổi mới. Where: Thiếu hàng, nguồn "Đổi trả — thiếu hàng BH". What: mỗi đơn chỉ trừ tồn 1 lần.
  Why: kho còn đủ vẫn mở ticket thiếu, Kho / Mua hàng đặt bù thừa. How: thao tác như cũ.
- Kiểm thử ở máy (bản sao D1 tạm, gọi thẳng API báo thiếu, không nối app khác): 12 ca. Mã cũ sai 8, mã mới đạt cả 12: 1 đơn / 3 khu vực, B2B chung kho, kho Sanaky chung 2 miền, miền khác, đơn không giữ hàng,
  đơn trước lần nhập tồn, hết hàng, không kiểm tồn, xin vượt tồn. Typecheck backend, build qua.
- Lên bản thật 31/12/2026 09:00: v1.656 (commit c6744b0, không migration, Worker 13f8e87d), 2 lịch cron còn đủ.
- Đối chiếu số thật (chỉ đọc, 25 mã kho MB): 8 mã đang có đơn giữ hàng, cách cũ trừ đúng gấp 3 lần cách mới. Vd 2003030581: kho 14, đơn giữ 13, cũ ra −25, mới ra 1.
- Chưa kiểm: lần báo thiếu thật đầu tiên từ app Bảo hành.
- Rà ticket cũ (chỉ đọc, 31/12/2026): 266 ticket mở từ 11/12/2026 14:44 (v1.619) đến 30/12. 5 ticket còn mở không dính lỗi (lúc mở không có đơn khác giữ mã đó). 95 ticket loại trừ được, gồm 5 ticket này;
  171 ticket không kết luận chắc vì app không lưu tồn theo ngày, đều đã đóng: 133 ticket mã 2008010401 (17/12 kho MN không đủ 8 cái, nhu cầu 133 nên vẫn phải đặt), 2 ticket mã 3004010539 (THB-000622, THB-000624) nghi mở thừa nhưng Kho đã từ chối,
  36 ticket của 8 mã khác. Không sửa dữ liệu.

## 31/12/2026 — v1.657 — TDH-074 · 3TNV-2601403 (không cần mã Mây: không đổi luồng, quy trình; chủ hệ thống cho dùng mã TDH-074): Cảnh báo xuất vượt đơn chờ lâu hơn + hủy đơn trái vùng

- Yêu cầu: "lk về, thì lại bị xuất mất cho ktv khác ... thêm 1 cảnh báo ... hiện danh sách các đơn tồn lâu hơn kèm mã PO, id" + "kho hoặc kế toán hủy 1 đơn thiếu hàng mà ktv không thuộc khu vực mình ... sẽ hiện cảnh báo".
- Nguyên nhân (dữ liệu thật, chỉ đọc, mã 3003030196): PO 3TDO-000890 của DDH-010403 (đặt 06/12) về 28/12; 13:28 cùng ngày Kho xác nhận "đã có hàng" cho DDH-013236 (đặt 26/12). DDH-010403 vẫn chờ (tra 30/12).
  PMH-005225 trong ảnh là đơn DDH-006633 (đặt 09/11), đơn chờ lâu nhất, xuất đúng thứ tự. DDH-010038 (MN1) bị chuyển MB1 ngày 25/12, Kho MB từ chối 28/12 "xuất kho MN" → đơn tự hủy.
- Vì sao Kho không thấy đơn chờ: màn Thiếu hàng của Kho mặc định mở "Cần xử lý"; 171 ticket "Mua hàng đã đặt" (30/12) nằm ở nhóm "Đang chờ". Chưa đổi màn này.
- Who: Kho, Kế toán, TN. When: xác nhận hàng về, gửi KTV / hàng trừ kho, hủy / từ chối đơn thiếu hàng. Where: Thiếu hàng, Đơn hàng, Phiếu xuất. What: hộp hỏi lại kèm danh sách; đồng ý thì ghi vết lịch sử.
  Why: đơn chờ lâu mất hàng, đơn đúng bị hủy vì sai vùng. How: "Dừng lại" / "Vẫn xuất đơn này trước"; "Không hủy" / "Chuyển lại <khu vực>" / "Vẫn hủy đơn".
- Ghép vào v1.656 (nhánh `canh-bao-kho`): xung đột ở bước xử lý ticket với hộp "vượt trần công nợ". Chủ hệ thống chốt: giữ cả hai, hỏi đơn chờ trước; so đơn theo cùng miền.
- Không migration. Kiểm thử ở máy (D1 tạm, qua API): 24 bước kiểm đạt (17 cũ + tồn 0 khác khu vực cùng miền, kho Sanaky chung 2 miền, vượt trần, đổi sang mã cũng hết hàng). Typecheck 2 phía, build qua.
  Đã bấm thử 2 hộp ở màn Thiếu hàng (trước khi ghép). Chưa bấm trên giao diện: Phiếu xuất, Đơn hàng, thao tác hàng loạt.
- Lên bản thật 31/12/2026: v1.657 (commit 8f908b4, không migration, Worker 9ab35595), 2 lịch cron còn đủ. Bản trước để lùi: Worker 13f8e87d (v1.656).
- Đối chiếu số thật (chỉ đọc): chạy câu truy vấn cảnh báo cho DDH-013236 (ca 28/12) ra DDH-010403 (PO 3TDO-000890, đã về đủ, sớm hơn 20 ngày) và DDH-011800 (MH-000131, sớm hơn 10 ngày). Hai đơn này vẫn đang chờ hàng.

## 31/12/2026 — v1.658 — Sửa lỗi: đổi / xác nhận khu vực KTV không được đẩy sang app khác (sửa lỗi, chủ hệ thống cho miễn mã 31/12/2026: "Miễn mã, làm cả hai")

- Việc giao 26/12 từ phiên app Bảo hành: khu vực KTV bên Bảo hành lệch bên này ở 5 mã NS-2235, NS-240, NS-3278, NS-3488, NS-3939.
- Nguyên nhân: cron mỗi giờ chỉ gửi dòng có `ngay_cap_nhat` mới hơn lần gửi trước, nhưng 2 đường sửa KTV ghi khu vực mà không ghi `ngay_cap_nhat`:
  Kế toán / TN bổ sung Mã MISA kèm xác nhận khu vực (`PATCH /:ma/cong-no-misa`) và Admin sửa KTV (`PATCH /:ma/dat-mua-lk`).
- Đã sửa: 2 đường trên ghi `nguoi_cap_nhat` + `ngay_cap_nhat`; cron lấy lùi 5 phút trước mốc lần trước (riêng danh bạ KTV) để không sót dòng đang ghi dở đúng lúc cron chạy. Không migration.
- Who: Kế toán, TN, Admin sửa KTV; Giám sát / Kho bên Bảo hành thấy kết quả. When: đổi / xác nhận khu vực KTV. Where: Danh sách KTV. What: khu vực mới tới DVBH, Bảo hành, Kho vận, Vi phạm.
  Why: khu vực trống / sai bên Bảo hành làm thùng gán sai miền, sai Giám sát. How: thao tác như cũ, tới lượt cron đầu giờ thì tự đẩy.
- Kiểm thử ở máy (bản sao D1, route + hàm đồng bộ thật, 4 app nhận giả lập): 7 ca, mã mới đạt cả 7; mã cũ hỏng 3. Typecheck backend qua. Chưa bấm thử trên giao diện.
- Lên bản thật 31/12/2026: v1.658 (commit ae53ab2, không migration, Worker 26dda021). Bản trước để lùi: Worker 9ab35595 (v1.657).
- Dữ liệu thật (chủ hệ thống đồng ý): 11:37 ghi lại `ngay_cap_nhat` cho 35 mã KTV có xác nhận khu vực sau 16/10 mà chưa gửi đi; khu vực và thông tin KTV giữ nguyên. Mốc cũ lưu ở máy: `backups/ktv_moc_dong_bo_truoc_261231.json` (không lên GitHub).
- Lượt đồng bộ 12:00: Bảo hành khớp khu vực 35/35 (trước đó 4 mã trống: NS-2235, NS-240, NS-3278, NS-3488); Kho vận, Vi phạm nhận xong theo mốc đồng bộ. DVBH chưa nhận (mốc vẫn 11:00, chưa rõ lý do; 10:00 cùng ngày
  vẫn nhận danh mục LK); cron tự gửi lại lượt sau. DVBH không lưu khu vực KTV nên không ảnh hưởng việc sửa khu vực.
- Lượt 13:00: DVBH nhận đủ 35/35, cả 4 app đều đồng bộ xong. Lỗi lúc 12:00 không lặp lại, chưa rõ nguyên nhân.

## 31/12/2026 — v1.659 — TDH-078 · 3TNV-2601431: VAT 10% toàn hệ thống từ 00:00 ngày 01/01/2027 (đã lên bản thật 31/12, tự đổi lúc 00:00 01/01/2027)

- Yêu cầu (nguyên văn): "00:00 đêm ngày 1/1 2026 sửa toàn bộ VAT (%) toàn hệ thống thành 10%" (hiểu là 01/01/2027). Chốt cách tính: "sẽ dựa vào thời gian tải file misa về, file misa tải về từ sau
  ngày 31/12 sẽ tính theo VAT mới nhất đã đổi".
- Số thật trước khi đổi (chỉ đọc, 31/12): 7.245 mã 8%, 1 mã 10%.
- Đã làm: app tự đổi toàn bộ mã sang 10% đúng 1 lần (cron 00:00, dự phòng ngay trước khi tải file MISA), ghi nhật ký từng mã; mã mới từ 01/01/2027 nhận 10% (migration 0153).
- Who: Kế toán, TN tải file; Kế toán, Admin sửa VAT. When: từ 00:00 01/01/2027. Where: Bảng giá › Danh mục cột VAT (%), file MISA mẫu Bán hàng. What: thuế GTGT 10%, phiếu tháng 12 tải lại cũng ra 10%.
  Why: đổi mức thuế, sửa tay hơn 7.000 mã không kịp. How: không phải thao tác; mã nào cần mức khác thì sửa trên bảng sau 00:00.
- Tiền đơn, tiền KTV chuyển không đổi; mẫu CN, hỗ trợ / Chuyển kho giữ thuế 0.
- Mây (31/12 13:56, theo tin phiên điều phối): "Đang làm", tự duyệt "không phải loại 3". Việc đụng thuế trên file MISA nên vẫn chờ chủ hệ thống cho phép rõ ràng mới gộp nhánh chính, chạy migration thật và deploy.
- Kiểm thử lần đầu (trên v1.656, bản sao D1, 7.246 mã, giờ giả lập): 11 ca đạt.
- Gộp lên v1.658 (9489a1a): code không xung đột, chỉ trùng số phiên bản và cuối nhật ký. Đổi số thành v1.659 (1.657, 1.658 đã dùng cho việc khác); migration 0153 không trùng.
- Kiểm lại trên code đã gộp (bản sao D1, hơn 7.200 mã, giờ giả lập): 19 bước đạt, gồm lịch chạy thật trong `index.ts` (00:00 đổi hết trong khoảng 0,4 giây, lịch phút 30 không đụng VAT), tải file lúc cron chưa chạy,
  2 người tải cùng lúc, mẫu Xuất kho / Chuyển kho giữ thuế 0, mã mới, Kế toán sửa lại 8% thì giữ nguyên, `ngay_cap_nhat` không đổi (không đẩy hàng loạt sang DVBH).
- Deploy trễ sau 00:00: file tải bằng bản cũ ra 8%; sau deploy, lần tải file đầu tiên hoặc lịch đầu giờ kế tiếp tự đổi sang 10%, gồm cả mã tạo trong khoảng trễ. Quên migration: file vẫn 10% nhưng mã tạo mới về sau là 8%.
- Quay lui: trước 00:00 chỉ cần về bản cũ. Sau 00:00 bản cũ vẫn ra 10% vì mức đã nằm trong danh mục; muốn về 8% phải ghi lại dữ liệu và bỏ trigger.
- Giao diện (trình duyệt, máy thử): cột VAT ở Bảng giá › Danh mục hiện 8% trước mốc, 10% sau khi đổi, không giữ số cũ. Migration 0153 chạy qua `wrangler d1 migrations apply --local`. Typecheck 2 phía, build qua. Chưa kiểm: lịch chạy trên Cloudflare đúng lúc 00:00, tốc độ đổi trên D1 thật.
- Chủ hệ thống cho phép 31/12/2026: "Đồng ý, deploy ngay. Gộp nhánh chính, chạy migration 0153, deploy v1.659, kiểm bản thật rồi báo lại".
- Lên bản thật 31/12/2026 khoảng 16:50: gộp nhánh chính (dae2b95), migration 0153 trước, rồi v1.659, Worker 89f43a82. Bản trước để lùi: Worker 26dda021 (v1.658); lùi trước 00:00 thì gỡ thêm trigger `trg_linh_kien_vat_mac_dinh`.
- Kiểm bản thật (chỉ đọc, 16:54): v1.659, 109/109 file tải được, trigger đã có, 7.245 mã 8% + 1 mã 10%, cờ `vat_10_tu_2027` chưa bật, 2 lịch chạy còn nguyên. Còn lại: sau 00:00 kiểm đủ 7.246 mã đã 10%.

## 31/12/2026 — TDH-079 · 3TNV-2601440 — BRD bản 3: Tự động lên PO phát sinh cho đơn thiếu linh kiện (chưa sửa code)

- Yêu cầu (nguyên văn, rút gọn): "tất cả các đơn bị đẩy sang mua hàng sẽ phải kiểm tra thực tế mã đó ở bên mua hàng đang có kế hoạch đặt hàng chưa … nếu đã có kế hoach đặt hàng rồi thì sẽ chuyển sang trạng thái
  chờ hàng về kế hoạch. nếu chưa có kế hoạch mà đơn đặt phát sinh cho ID case này chưa có => tự động đẩy vào PO mua hàng"; "tắt hoàn toàn tính năng tạo PO thủ công, thêm đơn đặt thủ công cho nhân viên mua hàng";
  "19h tối hàng ngày sẽ tổng hợp tất cả PO phát sinh trong ngày của từng đối tác và gửi mail tự động … (chỉ gửi với phân loại phát sinh từ app linh kiện)".
- Chủ hệ thống gửi thêm sơ đồ luồng nhân viên đang làm (Karofi, B2B), hỏi đã bao quát chưa: 5 / 7 nhánh đã có; bổ sung 2 nhánh B2B (đặt qua Zalo không gửi mail; chưa có mã thì chờ người phụ trách).
- Số thật (chỉ đọc D1 hai app, 01/11 – 31/12): 862 ticket sang Mua hàng; tính thử: 113 chờ kế hoạch (đều Karofi), 101 đã có PO cho ca / đơn, 648 cần PO phát sinh. "Tạo luôn PO" mới dùng 2 ticket.
- Phát hiện khi khảo sát: `lenEoMuaHang` lấy ID case từ `dat_don_case`, còn case chính nằm ở `dat_don_hang.ma_yeu_cau_su_co` → PO tạo tự động không mang ID case. Chưa sửa, đưa vào phạm vi BRD.
- File: `thiet-ke/tu-dong-po-phat-sinh.html` + `.spec.py`. Còn 7 câu cần chốt. Không ghi gì vào dữ liệu thật.
- Bản 2 (31/12/2026): chủ hệ thống trả lời 7 câu (nguyên văn): "1. Duyệt PO cứ đủ điều kiện là đặt không cần duyệt (đơn đặt mua thì phải chuyển tiền hoặc được duyệt cho phép nợ) => 1 khi đơn là lên PO mà đã gửi mail
  thì không cho hủy => nếu hủy mà chưa gửi thì sẽ hủy cả bên PO"; "4. App GĐ tạo qua API rồi"; "6. tạo lúc 16h nhưng có thể cho phép chốt lại giờ nếu cần"; "7. … yêu cầu nhân viên tạo mã chuẩn => khi tạo mã
  linh kiện b2b sẽ yêu cầu tạo thêm mã đối tác => khi gửi sang để tạo PO sẽ thêm mã đối tác trong ghi chú"; câu 2, 3, 5: OK.
  Số thật: 95 / 97 đơn mua đang chờ hàng đã trả tiền; 91 ticket bị hủy sau khi Mua hàng đã đặt; 2.582 mã B2B chưa có mã đối tác (137 mã được đặt 2 tháng qua); app Giám đốc tạo 5 PO qua API từ 25/12,
  nhân viên vẫn lập tay 12 PO "Hết hàng" trong tháng 12. Còn 2 câu cần chốt. Bản 1 giữ ở `-v1`. Chưa sửa code, chưa có mã TDH / 3TNV để commit.
- Bản 3 (31/12/2026), nguyên văn: "1. đồng ý 2 phương án B. 2. Đối tác B2B sẽ dựa vào mã linh kiện để xác định đó là đối tác gì. ví dụ A01, BH02 => tất cả mã chung tiền tố này là của cùng 1 đối tác.
  3. Trên PO mua hàng chỉ khóa tạo, hủy và giải trình, sửa... vẫn cho phép như cũ." Hiểu câu 3: chỉ khoá TẠO; hủy, giải trình, sửa trên PO giữ như cũ (khoá hủy chỉ áp cho đơn / ticket bên app linh kiện).
  Kiểm tiền tố trên dữ liệu thật: 271 / 272 ticket B2B có tiền tố đã biết đối tác, mỗi tiền tố chỉ 1 đối tác (A041 Mishio, A046 Cuckoo, BH004 Sanaky, BH047 MASUTO, BH024 Media Mart); 286 / 2.582 mã chưa theo dạng tiền tố.
  Hết câu cần chốt. Bản 2 giữ ở `-v2`. Chờ mã TDH / 3TNV để commit, chờ duyệt trên Mây để sửa code (2 app, mỗi app 1 phiên).
- 31/12/2026: theo yêu cầu chủ hệ thống, đặt nội dung gửi Mây + BRD bản 3 vào `../Quan ly tien do chung/yeu-cau/2026-12-31_tu-dong-po-phat-sinh*` để bên đó tạo yêu cầu trên Mây. Chờ mã về mới commit.
- Mã việc: TDH-079 · 3TNV-2601440, gửi Mây 20:57 31/12/2026, hạn 29/01/2027. Chưa có mã MAY. Mây tự duyệt với lý do "không phải loại 3", nhưng nội dung gửi ghi rõ Loại 3 → KHÔNG coi là đã duyệt, chờ Giám đốc.
  Chủ hệ thống dặn (nguyên văn, qua phiên Quản lý tiến độ chung): "Gửi kèm BRD bản 3, ghi rõ Loại 3 xin Giám đốc duyệt, chưa code".
- Đính chính trạng thái (31/12/2026): **Mây đã duyệt 31/12/2026, chờ chủ hệ thống báo triển khai** (thay dòng "KHÔNG coi là đã duyệt" ở trên). Chủ hệ thống nói (nguyên văn, qua phiên Quản lý tiến độ chung):
  "mây đã duyệt thì cứ tính là đã được duyệt, khi nào tôi báo thì cứ triển khai thôi". Chưa có lệnh triển khai → chưa code.

## 01/01/2027 — TDH-079 · 3TNV-2601440 — BRD bản 4: bỏ tự gửi mail, hệ thống của sếp tự kéo PO về gửi (chưa sửa code)

- Giám đốc bấm "Không đồng ý" bản 3 lúc 14:53 01/01, góp ý (nguyên văn): "1/Về nghiệp vụ chung: cần làm rõ các loại đơn đặt trên PO và logic tự động là gì 2/Tự động gửi email thôi, còn chuyển qua các app tin nhắn
  thì Admin sẽ phải tự làm và có ảnh chụp xác minh --> khai báo thời gian (KRF ko cần) thì KRF ko giao tiếp qua zalo. 3/Đơn phát sinh gửi cho KRF: làm rõ ko là trùng với App tồn kho & Công nợ đang xử lý rồi, đơn hàng ngày."
- Chủ hệ thống báo sau đó (nguyên văn): "sếp báo bỏ không cần tự gửi mail nữa"; "hệ thống của sếp sẽ tự kéo về gửi".
- Họp với Ms Giang, Tuyết: Admin B2B tạo xong mã chuẩn mới lên được đơn; PO có cả mã công ty và mã đối tác; đơn định kỳ do app của sếp gửi.
- Đối chiếu app Tồn kho & Công nợ (chỉ đọc): kế hoạch tháng 01/2027 + 2 đơn thiếu hàng hằng ngày Karofi (25/12, 31/12; 12 dòng, không dòng nào trùng đơn phát sinh); 28 mã vừa trong kế hoạch tháng vừa phát sinh theo ca từ 22/12.
- Bản 4: bỏ mail; chốt PO 16:00; khoá hủy từ giờ chốt (đề xuất); Zalo phải khai giờ + ảnh. API `GET /api/partner/so-don-hang` của app EO đã có sẵn để sếp kéo. Còn 3 câu cần chốt. Bản 3 giữ ở `-v3`. Trạng thái: chờ duyệt lại, chưa code.
- Bản 5 (01/01/2027), nguyên văn: "1. sếp tự kéo hết 2. khóa sau 17h 3. khóa hết". Ghi: hệ thống của sếp kéo cả Karofi và B2B, app bỏ luôn bước gửi / khai Zalo; khoá hủy đơn từ 17:00, giờ chốt PO dời 16:00 → 17:00
  cho trùng giờ khoá; khoá tạo PO tay với mọi người, gồm cả ký gửi và đặt lần đầu. Hết câu cần chốt. Bản 4 giữ ở `-v4`. Chờ sếp duyệt lại, chưa code.
