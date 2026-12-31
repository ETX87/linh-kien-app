# Tổng hợp logic — App Đặt linh kiện (`linh-kien-app`)

> Mô tả logic **đang chạy thật** (theo code + `CLAUDE.md` tới 17/11/2026, v1.516). `CLAUDE.md` giữ chi tiết kỹ thuật (tên hàm, mã lỗi,
> migration, lý do từng quyết định); file này là bản tóm tắt nghiệp vụ để nắm nhanh. Yêu cầu đã chốt: `Yeu_cau_tong_hop_du_an.md`
> (đóng vai trò SRS); lịch sử: `nhat_ky_lam_viec.md`. Trong app còn có màn "Luồng & logic hệ thống" (`modules/luongHeThong/noiDung.ts`).
> Logic đổi thì sửa đè đúng mục. Không ghi tài khoản, mật khẩu, khoá.

## 1. Hệ thống là gì

- Quản lý toàn bộ luồng **mua / xuất kho / trả hàng / công nợ linh kiện** cho KTV, Trạm, văn phòng — tách từ module "Đặt mua linh kiện"
  của DVBH (19/08/2026), nay là hệ độc lập: 1 Worker (Hono, phục vụ cả API và React build) + D1. Cron mỗi giờ. Ảnh lưu Google Drive
  (uỷ quyền 1 tài khoản Google; token lưu mã hoá theo khoá hệ thống — đổi khoá thì Admin phải "Kết nối lại" ở Cài đặt › Google Drive, trang này báo "Cần kết nối lại").
  Tải ảnh: hiện % đã gửi (chuyển tiền, nộp quỹ); đứng 30 giây thì tự gửi lại 1 lần, vẫn lỗi thì báo và cho chọn lại; ảnh chuyển khoản trên 1,5MB tự nén.
- Đơn = `dat_don_hang` (DDH-…); phiếu xuất kho = `phieu_xuat_kho` (PMH mua / PCN công nợ / PTL trả hàng).

## 2. Vai trò (cờ trên tài khoản)

| Vai trò | Việc chính |
|---|---|
| KTV DVBH / Vệ tinh (Vệ tinh → Trạm nhận thay; Vệ tinh không tự tạo đơn) | Đặt hàng cho mình, chuyển tiền, xác nhận nhận hàng, báo nhận thiếu |
| Tác nghiệp (TN) — Kế toán được làm thay toàn bộ | Duyệt tay đơn còn sót, sửa / chuyển đơn, quản lý phiếu xuất |
| Kế toán | Xác nhận tiền, mã đơn hàng / mã MISA, chốt phiếu, quỹ, công nợ, hạn mức dự trữ |
| Kho | Thiếu hàng (tiếp nhận, hàng về, từ chối), in / gửi phiếu, nhận hàng trả |
| Mua hàng | Xem toàn bộ (chỉ đọc) + xét duyệt mã LK + ticket "Chờ mua hàng" |
| QC | Kiểm hàng trả; đặt hàng cho chính mình như 1 KTV; phiếu xuất chỉ thấy phiếu mình nhận (v1.520) |
| Giám sát (GS chính theo khu vực + GS phụ) | Đặt hộ mọi KTV, duyệt vượt trần (mã EO), hủy hộ, xác nhận chuyển tiền hộ |
| TBP | Duyệt LK đặc thù |
| View | Xem mọi menu, chỉ đọc, theo khu vực được gán |
| NV sửa chữa | Đặt CÔNG NỢ SỬA CHỮA cho chính mình (như 1 KTV) |
| Admin | Toàn quyền |

Phạm vi dữ liệu theo **Khu vực** (khu vực hiệu lực của đơn / phiếu = khu vực chọn tay nếu có, không thì khu vực tự tính bằng trigger).

## 3. Tạo đơn & tự động duyệt (100%)

1 bộ quyết định dùng chung cho tạo tay, import Excel, kiểm tra trước trên form, API đối tác:
- **Chặn tạo**: đơn có tiền mà giá 0 (trừ LK cho phép giá 0đ); công nợ khi người nhận chưa có Mã MISA; TRỪ CÔNG NỢ thiếu tồn KTV.
- Đơn TRỪ CÔNG NỢ chỉ đối chiếu tồn kho công nợ của KTV nhận hàng, không xét kho công ty (không chờ hàng, không ticket thiếu hàng); form tạo đơn không hiện số tồn kho công ty ("x123" / "hết hàng") cho dòng loại này.
- LK đặc thù (loại đề xuất không bỏ qua TBP) → **Chờ TBP**; công nợ vượt trần → **Chờ GS duyệt** (nhập mã EO). GS, KTV "không có trần",
  LK B2B, HỖ TRỢ 0 ĐỒNG, trả góp TG12, đơn sửa chữa không xét trần.
- **Đơn "Chờ thanh toán" (thiếu hàng, chưa trả tiền) không giữ hàng** (v1.655): đơn đặt sau mà kho đủ vẫn được duyệt. Trả tiền xong thì xét lại tồn, trừ cả hàng đã cấp cho đơn đặt sau đã duyệt; vẫn thiếu → Chờ hàng và giữ chỗ từ lúc đó.
  Đơn đủ hàng đã duyệt, đang chờ KTV chuyển tiền, vẫn giữ hàng. Áp dụng cả giữa các dòng cùng mã trong một lần đặt, và cả đơn khu vực khác dùng chung kho có mã đó.
- Còn lại kiểm **tồn kho công ty theo khu vực của đơn** (FIFO theo thời gian tạo): đủ → tự duyệt + vào phiếu; thiếu + có tiền → **Chờ thanh toán**
  (vào phiếu, KTV chuyển tiền trước); thiếu + không tiền → **Chờ hàng** + ticket thiếu hàng. LK "không kiểm tra tồn kho" luôn coi là đủ.
- **Tồn khả dụng** (v1.619, dùng chung cho tạo đơn, tự xác nhận hàng về, gợi ý "Kho đủ hàng", gợi ý miền khác, API tồn kho đối tác — 1 công thức ở
  `lib/tonKhoCongTy.ts`): tổng tồn file MISA mới nhất của mọi kho đang bật phục vụ khu vực − SL các đơn Mua / Công nợ (không TRỪ CÔNG NỢ, chưa từ chối / hủy)
  mà file chưa trừ: đơn tạo sau lần import, **hoặc tạo trước nhưng Kế toán chưa chốt xuất MISA trước lần import**; tính đơn của **mọi khu vực dùng chung một kho đang còn tồn chính mã đó** (v1.650 — vd kho Sanaky SNKMB gán cả 2 miền: chỉ mã nằm trong kho này mới trừ chéo Nam / Bắc)
  (vd kho 6803 phục vụ MN1 / MN2 / MN3 / B2B_MN…). Khi rà soát hàng về, các khu vực cùng nhóm kho chia chung phần tồn còn lại.
- **Nguồn tồn kho** (v1.640): khi Admin đã bật "Tự lấy từ hệ 3T", mỗi ngày từ 8h app thử lấy từ hệ 3T Tồn Kho & Công nợ 30 phút / lần, có bản nạp hôm nay
  thì thay toàn bộ tồn kho công ty + tồn KTV rồi dừng đến hôm sau. Kế toán nạp lại file trong ngày → bấm "Đồng bộ ngay" (Admin / Kế toán) ở màn Công nợ.
  "Lần import" ở trên = lúc Kế toán nạp file ở hệ 3T. Kế toán không import ở app này nữa (nút khoá); Admin vẫn import dự phòng được. Lấy lỗi, thiếu dòng hoặc số dòng
  sụt quá nửa thì giữ tồn cũ và cảnh báo ở màn Công nợ. Chưa bật thì Kế toán import file như cũ.
- Mọi quyết định tự động ghi lý do vào lịch sử đơn; giao diện giải thích "đang ở đâu, chờ ai" bằng luồng quy trình ngang.

- **Nhật ký chỉnh sửa linh kiện** (v1.618): mọi lần đổi cờ Bật / tắt mã, LK đặc thù, Only sửa chữa, Không kiểm tra tồn kho, Cho phép giá 0, Cấm bán, Thuế VAT,
  Phân loại đặc thù, Nhóm LK được ghi tự động (cũ → mới, ai, lúc nào) — kể cả hệ thống đổi (ghi "Hệ thống"). Giá bán, giá trị công nợ, phân loại, ghi chú chỉ ghi
  khi NGƯỜI sửa (đồng bộ gia88 / app Sửa chữa không ghi). Xem ở Bảng giá › chi tiết linh kiện › "Lịch sử chỉnh sửa". Trước 11/12/2026 chỉ còn lần đổi gần nhất.

## 4. Giá & chiết khấu

**Chặn nhập tay giá dự phòng** (v1.643, TDH-071): sửa giá chốt ở đơn, tiền dòng ở phiếu, đổi loại chiết khấu kèm giá (1 hoặc nhiều đơn) đều bị chặn, phải ghi lý do mới lưu khi:
(1) đơn MUA DỰ TRỮ, KTV không còn đủ hạn mức cho cả phiếu và giá nhập thấp hơn giá hệ thống; (2) đơn MUA HÀNG / MUA HÀNG CÓ ID, giá nhập ≤ giá dự phòng của LK và thấp hơn giá hệ thống.
Người nhập tự ghi lý do là lưu được, không cần duyệt. Tăng SL / đổi mã LK / đổi loại khi đơn đang có giá đó thì hỏi lại. Phiếu + chi tiết đơn hiện khối "⚠ Giá ngoại lệ hạn mức" / "⚠ Giá dự phòng nhập tay"
kèm lý do, chỉ văn phòng (Kế toán, Kho, TN, Admin) thấy; nhật ký KTV xem được chỉ ghi giá cũ / mới. Đơn có giá chốt từ trước không bị tính lại. KTV vượt hạn mức vẫn đặt được theo giá thường.

Giá chốt tay luôn thắng. **Linh kiện B2B** (v1.652): luôn Giá EU (End User), chưa có Giá EU → giá niêm yết; áp cho mọi đơn B2B kể cả có yêu cầu hóa đơn, KH chuyển khoản, KH lẻ; không áp bậc thang 200–500k / Đình tủ / giá dự phòng (riêng mua hàng công nợ đối tác vẫn giá niêm yết lúc tạo); tiền B2B vẫn cộng vào tổng ngày để xét mốc cho LK khác. **Phí dịch vụ** (LK có tên "phí dịch vụ", vd mã 10002 / 1002 — 150.000đ): lúc tạo đơn KTV được nhập số tiền thực tế
(mặc định giá danh mục); khác giá danh mục → ghi làm giá chốt của đơn (không chiết khấu), log ghi rõ. Bậc thang theo **tổng ngày** của KTV (+ phiếu đang mở chưa chốt): < 200k giá bán, 200–500k ×70%, ≥ 500k giá KTV;
Đình tủ ×85%; có yêu cầu hóa đơn / KH chuyển khoản về công ty / KH lẻ / công nợ đối tác = giá niêm yết (trừ LK B2B ở trên). Dự phòng chỉ cho MUA DỰ TRỮ trong hạn mức. Backend là nguồn
duy nhất tính tiền (`tinhToanPxk`), form tạo đơn có bản sao để xem trước.

**VAT khi tải file import MISA** (v1.617): mỗi linh kiện có cột "VAT (%)" ở Bảng giá › Danh mục (mặc định 8, mã 2013080187 = 10;
**từ 00:00 01/01/2027 toàn bộ mã = 10**, app tự đổi 1 lần, sau đó sửa mã nào thì giữ mức đó). VAT tính theo LÚC TẢI FILE, không theo ngày phiếu: phiếu tháng 12 tải từ 01/01/2027 cũng ra 10. Chỉ Kế toán + Admin sửa
(sửa ngay trên bảng, 0–100). Chỉ áp cho mẫu **Bán hàng**: % thuế GTGT = VAT của mã, Đơn giá chưa thuế = đơn giá thực tế × 100 / (100 + VAT), Tiền thuế =
Thành tiền × VAT / 100. Mẫu CN, hỗ trợ / Chuyển kho không đổi (thuế 0). Mã mới tạo tự nhận 8, từ 01/01/2027 nhận 10. Không ảnh hưởng tiền đơn / phiếu trong app.

## 5. Phiếu xuất kho & tiền

`Dang tao phieu` (chờ chuyển tiền / chờ mã HĐ) → `Cho ke toan` (Kế toán nhập Mã MISA) → `Da chot xong don xuat` → `Dang gui KTV` →
`KTV da nhan` (tự xác nhận sau 10 ngày) | `Hang tru kho` | `Kho da nhan hang tra`; `Ke toan huy`.
- **Thùng hàng Kho gửi KTV** (chuyển `Dang gui KTV`, ở app hoặc qua khovan): Kho nhập **Mã vận đơn** (lưu `phieu_xuat_kho.ma_van_don`) + **ghi chú**
  (lưu ở log phiếu bước `Dang gui KTV`). Hiện ở: chi tiết đơn của KTV (vùng Phiếu xuất kho: "Mã vận đơn", "Ghi chú Kho gửi hàng" + người gửi — lấy lần
  gửi gần nhất), đầu chi tiết phiếu, thông báo/Web Push "Kho đã gửi hàng" (nối "— Mã vận đơn: … · Ghi chú Kho: …"), API đối tác `GET /v1/dat-hang` (`ghi_chu_gui_ktv`).
  File tải ở màn Phiếu xuất kho (v1.594): "Tải chi tiết phiếu" có cột Mã vận đơn, Ghi chú Kho gửi KTV, Ghi chú phiếu; "Tải chi tiết đơn" và nút tải
  danh sách đơn trong chi tiết phiếu có cột Mã vận đơn + Ghi chú Kho gửi KTV của phiếu chứa đơn (ngay sau cột mã phiếu).
- 1 phiếu chỉ chứa đơn cùng người nhận + loại đơn + nhóm loại đề xuất + hình thức hóa đơn + đối tác + cờ chờ hàng.
- Người đặt TỰ CHỌN gộp / tách phiếu khi tạo đơn (v1.578 — hệ thống không tự quyết). Form hiện ô chọn BẮT BUỘC (chưa chọn thì nút Tạo đơn khoá) khi:
  - **Có đơn kho thiếu** ("Chờ thanh toán") cùng nhóm phiếu với đơn có hàng trong lần đặt, hoặc với phiếu đang tạo của người nhận: **Gộp chung 1 phiếu**
    (chuyển tiền 1 lần, cả phiếu chờ đủ hàng mới xuất) hoặc **Tách phiếu chờ hàng riêng** (đơn có hàng xuất trước). Lịch sử phiếu ghi lựa chọn.
  - **Người nhận có phiếu đang tạo Kế toán đã duyệt đủ tiền** cùng nhóm: **Gộp vào phiếu đã đủ tiền** (phiếu về "Chờ KTV chuyển" phần tăng thêm, Kế toán
    xác nhận lại) hoặc **Tách phiếu mới chờ chuyển tiền**.
  - Tách theo người nhận / loại đơn / loại đề xuất / hóa đơn / KH chuyển khoản / đối tác vẫn BẮT BUỘC, không hỏi. API đối tác không gửi lựa chọn → tách như cũ.
- Phiếu vừa đủ tiền theo BẤT KỲ đường nào (Kế toán duyệt khoản, tự đủ bằng quỹ, Kế toán từ chối ảnh nhưng quỹ đã trả đủ, sửa thực nhận tăng) → đơn "Chờ thanh toán"
  trong phiếu được xét lại tồn: đủ → tự duyệt ở lại phiếu; vẫn thiếu → rời phiếu mang theo tiền sang "Chờ hàng". Bấm gửi Kế toán cũng chạy lại bước này trước khi kiểm.
- Phiếu "Đang tạo phiếu" không còn đơn: ai liên quan (văn phòng / người nhận / người tạo) bấm "Hủy phiếu trống"; cron mỗi giờ tự hủy phiếu trống
  im lặng ≥ 30 phút. Danh sách "tất cả" ẩn phiếu đã hủy không còn đơn (lọc "Kế toán hủy" vẫn thấy).
- **Mở lại phiếu Kế toán hủy** (v1.616): chân chi tiết phiếu "Kế toán hủy" có "↩ Mở lại phiếu" (TN / Kế toán trong 24h từ lúc hủy, Admin không giới hạn,
  bắt buộc lý do). Phiếu về đúng bước trước khi hủy (Chờ mã HĐ / Chờ mã MISA), các đơn bị hủy THEO phiếu về "TN đã duyệt"; lấy lại từ quỹ số tiền đã
  hoàn lúc hủy (tối đa số dư hiện có). Quỹ không đủ (đã tự trả phiếu khác) → phiếu về Chờ mã HĐ + chờ KTV chuyển phần thiếu. Sau đó tính lại tiền các
  phiếu đang mở của KTV như lúc thêm / bớt đơn. Không mở được: hủy kiểu "phiếu lỗi" / phiếu trống (đơn đã về khả dụng — gom phiếu mới), hoặc có đơn
  đã được xử lý khác sau khi hủy.
- Sửa đơn: tích / bỏ "KH đã chuyển khoản về công ty" được khi đơn không giữ tiền riêng và phiếu chứa đơn chưa được Kế toán chốt xuất
  ("Đang tạo phiếu" / "Chờ mã MISA", kể cả đã có tiền): đơn tự rời phiếu cũ như đơn chưa thanh toán (tiền thừa hoàn về quỹ cũ), gom lại đúng quỹ / nhóm.
- **Danh sách Đơn hàng — cột "Hóa đơn"** (v1.571): hiện mặc định, nhãn gọn (Không / HĐ - Không thu phí / HĐ - Có thu phí / HĐ - Xuất cho trạm), lọc chọn nhiều
  trên tiêu đề cột (lọc phía server); "Tải danh sách chi tiết" xuất đúng các đơn đang lọc (cột `yeu_cau_hoa_don` trong file).
- **Quỹ tiền dư KTV**: mọi tiền KTV chuyển vào quỹ người nhận, Kế toán nhập số thực nhận → quỹ tự trả phiếu thiếu cũ nhất; thừa ở lại quỹ;
  hủy / giảm thì hoàn quỹ. Quỹ KH chuyển khoản (đơn tích "KH đã chuyển khoản về công ty", có hoặc không xuất hóa đơn) tách riêng. Tiền cần chuyển = 0 thì không cần Kế toán duyệt.
  Quỹ còn tiền thì tự trừ cả phiếu đang chờ Kế toán ("KTV đã chuyển") — đủ thì Kế toán xác nhận thực nhận 0đ; Kế toán từ chối bằng chứng mà quỹ
  đã trả đủ phiếu thì phiếu đóng luôn "Kế toán đã duyệt" (TN đẩy lại thì giữ "Chờ KTV chuyển").
- **Số dư quỹ theo kỳ**: chọn Từ – Đến ngày ở tab Số dư quỹ → Đầu kỳ (tổng biến động Sổ quỹ trước ngày bắt đầu), Tăng / Giảm trong kỳ, Cuối kỳ = Đầu kỳ + Tăng − Giảm;
  bỏ trống "từ" = từ đầu, "đến" = đến nay; tải Excel theo đúng kỳ đã chọn. Tổng Sổ quỹ luôn bằng Quỹ dư nên Cuối kỳ đến hôm nay = Quỹ dư hiện tại.
- **Sổ quỹ — Tiền theo đơn**: đơn rời phiếu A mang theo tiền đã trả rồi vào phiếu B → tiền đi thẳng A → B, KHÔNG qua quỹ. Sổ quỹ hiện dòng xem
  "Tiền theo đơn (không qua quỹ)" (biến động 0, ghi A → B + số tiền) lấy từ log phiếu để tra được theo mã phiếu B; không ảnh hưởng số dư.
- **Sổ quỹ — Tổng theo kỳ** (lọc Từ – Đến ngày, theo người / loại quỹ đang lọc): Đầu kỳ + Chuyển vào quỹ (nộp tiền KT xác nhận) ± Tiền ngoài vào quỹ / điều chỉnh (− hoàn tiền KTV) — thẻ riêng
  − Đã lên đơn − Còn treo = Cuối kỳ. "Trả phiếu" ròng trong kỳ (trừ phần phiếu hủy / giảm hoàn lại) chia thành Còn treo = tiền các đơn HIỆN đang chờ hàng
  giữ, xuất phát từ phiếu được quỹ trả trong kỳ (lần theo chuỗi tiền theo đơn), và Đã lên đơn = phần còn lại.
- Thêm / bớt / tách / chuyển đơn được tới khi Kế toán chốt; đẩy lùi từng bước có lý do; Kế toán duyệt nhanh hàng loạt.
- OCR đọc số tiền ảnh chuyển khoản trên trình duyệt + đối soát ảnh nghi trùng — chỉ cảnh báo, không chặn.
- **Đơn rời phiếu mà không ai gộp lại (v1.585, 02/12/2026 — hết vai trò TN thật sự)**: mọi đường làm đơn "TN đã duyệt" / "Chờ thanh toán" rời khỏi
  phiếu (gỡ tay qua `DELETE /phieu-xuat-kho/:id/dong/:donHangId`, đổi loại đề xuất làm đổi loại đơn Mua↔Công nợ↔Trả hàng) đều tự vào **PHIẾU MỚI RIÊNG**
  ngay (không chờ ai gộp tay, không gộp vào phiếu khác đang xử lý — `luonTaoMoi` ở `lib/pxkAutoBundle.ts`). Admin có nút dọn 1 lần
  `POST /api/phieu-xuat-kho/tao-phieu-cho-don-cho` cho các đơn còn kẹt từ trước (không chạy định kỳ).
- **Admin đổi người nhận hàng bị chọn sai (v1.586)**: nút "Đổi người nhận" cạnh dòng Người nhận hàng ở chi tiết đơn (mua / công nợ / trả hàng),
  chỉ Admin; bắt buộc lý do; tuỳ chọn đổi luôn mọi đơn cùng phiếu đặt đang ghi cùng người nhận. Không đổi được: đơn đã đóng, đơn đồng bộ app khác,
  đơn đang giữ tiền đã thanh toán, đơn TRỪ CÔNG NỢ, phiếu chứa đơn đã gửi Kế toán hoặc Kế toán đã duyệt tiền. Đơn trong phiếu "Đang tạo phiếu"
  → tự gỡ khỏi phiếu người cũ (tiền thừa về quỹ người cũ) và vào phiếu mới riêng của người mới. Khu vực đơn tự tính lại theo người mới (đơn mua /
  công nợ chưa vào phiếu đổi khu vực thì xét lại tồn kho như đổi khu vực). Tài khoản đã khoá chỉ nhận được đơn trả hàng (trả tồn của KTV đã nghỉ);
  đơn công nợ cần người nhận có Mã MISA. Lịch sử đơn ghi "Admin đổi người nhận hàng: A → B — lý do".

## 6. Thiếu hàng

- **Cảnh báo trước khi xuất / hủy (v1.657)** — chỉ hỏi lại, Kho vẫn quyết định; bấm đồng ý thì lịch sử ghi vết:
  - *Có đơn chờ lâu hơn*: Kho / TN xác nhận hàng về, Kho bấm "Đang gửi KTV" hoặc "Hàng trừ kho" mà còn đơn "Chờ hàng" khác cùng mã LK, CÙNG MIỀN (không phụ thuộc file tồn), đặt từ ngày trước
    → hiện danh sách (mã đơn, KTV, khu vực, ngày đặt, sớm hơn bao nhiêu ngày, SL, mã PO + đã về đủ chưa, ticket). Đơn khiếu nại chỉ so với đơn khiếu nại khác; đơn TRỪ CÔNG NỢ, mã không kiểm tồn,
    đổi sang mã tương đương cũng đang hết hàng (chỉ đổi mã) thì không hỏi.
  - *Hủy đơn trái vùng*: Kho / Kế toán / TN hủy hoặc từ chối đơn Chờ hàng / Chờ thanh toán khi KTV thuộc khu vực không được gán cho người bấm, hoặc đơn đã bị chuyển khỏi khu vực của KTV
    → nhắc báo Giám sát khu vực (hiện tên) hoặc bấm "Chuyển lại <khu vực>" thay vì hủy. KTV tự hủy đơn mình không hỏi. Thao tác từ app Kho vận không có 2 cảnh báo này.
- **Đặt mua**: ticket theo đơn "Chờ hàng": Kho tiếp nhận / cập nhật dự kiến / chuyển Mua hàng / hàng đã về / từ chối (bắt buộc lý do);
  hàng về → đơn tự duyệt vào phiếu; từ chối / hủy → đơn tự hủy, tiền về quỹ. Tự xác nhận hàng về theo ưu tiên (khiếu nại > ngày cũ > VIP)
  sau mỗi lần nhập tồn. Tách đơn khi về một phần; đổi sang LK tương đương (mã mới đủ tồn kho công ty khu vực của đơn — cùng công thức tự duyệt, đã trừ đơn khác đang giữ — thì ghi hàng về, đơn tự duyệt, vào phiếu; mã mới chưa đủ tồn thì CHỈ đổi mã trên đơn, ticket giữ nguyên trạng thái chờ hàng, không sang Kế toán; Mua hàng đã đặt mã cũ thì không đổi sang mã chưa có hàng; đổi mã thì BỎ giá chốt tay của mã cũ — giá tính lại theo mã mới).
  Giá chốt tay luôn thắng giá theo loại chiết khấu; dòng đơn trong phiếu có nhãn "Giá chốt tay" khi đang áp.
  **Sửa tiền 1 dòng trong phiếu (v1.570)**: khi phiếu còn "Đang tạo phiếu" VÀ Kế toán CHƯA duyệt tiền — TN bấm số tiền mở "Sửa SL thực xuất / Đơn giá" như cũ;
  Kế toán bấm số tiền mở "Sửa tiền cần chuyển" (nhập tiền của dòng + lý do bắt buộc, hoặc "Về giá tự tính") → ghi giá chốt = tiền ÷ SL, phiếu và quỹ dư tự tính lại,
  log ở cả phiếu và đơn. Kế toán đã duyệt tiền thì không sửa được.
- **Chuyển đơn về "Chờ hàng" bằng tay**: Mua hàng / Kế toán / Admin bấm "⏳ Chuyển chờ hàng" (bắt buộc ghi chú) ở chi tiết đơn Mua / Công nợ
  (không TRỪ CÔNG NỢ, không gửi bù) đang Chờ duyệt / Chờ thanh toán / Đã duyệt mà phiếu chứa đơn còn "Đang tạo phiếu" — kể cả khi Kế toán đã duyệt tiền
  phiếu. Đơn rời phiếu MANG THEO tiền đã trả, ticket mở thẳng ở "Chờ mua hàng". Nút "Chờ hàng" của Tác nghiệp chỉ có khi Kế toán CHƯA duyệt tiền phiếu.
  Ngày dự kiến có hàng (Kho tiếp nhận / cập nhật, Mua hàng "Đã đặt hàng", cả ticket bảo hành) là TUỲ CHỌN — Mua hàng chưa rõ ngày thì bỏ trống (mã EO vẫn bắt buộc);
  nếu nhập phải là ngày thật từ hôm nay tới tối đa 1 năm sau; giá trị 01/01/1900 coi như trống (`lib/ngayDuKien.ts`, v1.545).
  **Mua hàng đồng ý → tự tạo EO Nháp (v1.627, migration 0146, `lib/lenEoMuaHang.ts`)**: ticket "Chờ mua hàng" có **2 nút** cho Mua hàng (v1.628): **"Tạo luôn PO"** (1 ticket hoặc chọn
  nhiều — luồng dưới đây) và **"Chỉ ghi nhận"** (= nút "Đã đặt hàng" cũ: Mua hàng tự đặt trên EO, nhập tay mã EO bắt buộc + ngày dự kiến tuỳ chọn → "Mua hàng đã đặt"). Hệ thống gọi API tạo PO của App EO Mua hàng (khoá riêng nguồn `linhkien`): mỗi ticket = 1 dòng (mã LK, tên, SL đề xuất, kho theo khu vực — mã có "MB" → kho
  Miền Bắc, "MN" → kho Miền Nam —, lý do "Phát sinh", ID CRM = mã case của đơn hoặc mã ticket nếu đơn không có case, ID đặt hàng = mã đơn DDH, ghi chú = ticket · KTV ·
  khu vực). Ticket chia **nhóm phân loại** theo mã nhãn hàng của LK (danh mục chưa khai thì lấy đầu mã LK, vd `A041-415` → A041; rồi nhóm LK, cuối cùng nhóm Mặc định)
  → NCC của dòng + loại hình PO + người duyệt mua. **Gom (v1.630)**: mọi ticket cùng người Mua hàng + cùng **loại hình PO** vào CHUNG 1 PO Nháp đang mở (NCC khác nhau
  vẫn chung PO, NCC ghi từng dòng); PO đó đã gửi trình / ban hành → tự tạo PO Nháp mới (tiêu đề "PO.Dxxx - ĐƠN LK PHÁT SINH (dd.mm.yyyy)").
  Thành công → ticket "Mua hàng đã lên EO" + mã MH-… (báo người tạo đơn; SLA bước Mua hàng dừng ở đây). Mua hàng vào EO soát, chọn NCC nếu cần, Gửi trình.
  Cron mỗi giờ: PO ban hành (3TDO) → ticket tự "Mua hàng đã đặt" + mã 3TDO (báo người tạo đơn); PO / dòng bị hủy hết → ticket về "Chờ mua hàng".
  Lỗi EO rõ ràng (NCC / lý do ngoài danh mục, tài khoản chưa có bên EO, chưa cài người duyệt) → ticket giữ "Chờ mua hàng", báo lỗi tiếng Việt. Mất kết nối → lần gửi ghi
  "chưa rõ", lần bấm sau tra lại EO theo mã gửi (`LK-GUI-<id>`, EO chống tạo trùng) trước khi gửi mới. Nút "Chỉ ghi nhận" (nhập tay mã EO) bấm được cả ở
  "Mua hàng đã lên EO" (dự phòng). **Ticket THB (v1.629, migration 0147)**: popup THB cũng có "Tạo luôn PO" / "Chỉ ghi nhận" (cùng API, cùng gom PO). THB KHÔNG
  đổi trạng thái (app Đổi trả / khovan dùng danh sách trạng thái cố định) — giữ "Chờ mua hàng", đánh dấu cột `eo_len` (MH-…) + `ma_eo_mua`, đẩy bản tin sang app Đổi trả;
  danh sách gộp hiện là "Mua hàng đã lên EO", không đếm vào việc cần làm của Mua hàng. Dòng EO: kho theo miền MB / MN, ID CRM = mã case hoặc mã THB, ID đặt hàng = mã THB,
  ghi chú kèm mã đơn BH. Cron: PO ban hành → `thbGhiBuoc` "Mua hàng đã đặt" + 3TDO (báo app Đổi trả); PO hủy hết → xoá `eo_len`, về chờ Mua hàng. Cấu hình ở Cài đặt › **Kết nối EO Mua hàng** (Admin sửa; bật / tắt, kho Bắc / Nam, phòng ban, người duyệt mặc định, bảng nhóm). Nhật ký gửi: bảng `eo_po_gui`.
  **EO Mua hàng là nguồn chuẩn của ngày dự kiến (v1.568)**: mỗi giờ app hỏi EO cho mọi ticket THB / TLK đang mở; dòng EO đã ban hành, chưa kết thúc, có ngày dự kiến
  và ghi mã ticket (hoặc mã đơn DDH của TLK) ở ô ID CRM / ID đặt hàng, hoặc khớp "mã EO ticket ghi ~ mã LK" → ngày dự kiến của ticket bị GHI ĐÈ bằng ngày sớm nhất
  của EO (kể cả ngày Kho / Mua hàng đã nhập tay), kèm mã PO nếu ticket chưa ghi. EO chưa có ngày → giữ nguyên ticket. THB đổi ngày → thêm 1 dòng lịch sử
  "tự động theo EO Mua hàng" + đẩy sang app Sửa chữa bảo hành. TLK không thêm dòng lịch sử (giữ đồng hồ SLA), chỉ ghi nhật ký `dong_bo_ngay_eo_log`.
  **Cảnh báo "EO báo đã về" (v1.572)**: cùng lượt chạy mỗi giờ, ticket đang mở mà MỌI dòng EO khớp (trừ dòng bị hủy) đã kết thúc và có hàng nhập kho → nhãn đỏ
  "EO báo đã về x/y" ở danh sách Thiếu hàng + khung cảnh báo trong chi tiết ticket (TLK và THB) + chip lọc "EO báo đã về (n)". Hệ thống KHÔNG tự xác nhận hàng về —
  Kho kiểm hàng thực tế rồi bấm "Hàng đã về". Ticket đóng / không còn đúng điều kiện → hết cảnh báo.
- **Đẩy lại** đơn / ticket bị người khác hủy / từ chối: ticket về trạng thái trước khi bị từ chối, đơn về Chờ hàng, lấy lại tiền đã hoàn về quỹ
  (tối đa số dư quỹ). TN / Kế toán / Kho trong 24h kể từ lúc hủy; Admin không giới hạn thời gian.
- **KTV báo nhận thiếu** (ticket NTH): Kho kiểm → gửi bù hoặc hoàn tiền → Kế toán cân đối. Với gửi bù, Kế toán chọn: tạo đơn + phiếu gửi bù trên app (SL thực xuất đơn gốc = SL thực nhận, tiền phần thiếu sang phiếu gửi bù) HOẶC "Kho gửi bù ngoài hệ thống" (không tạo đơn / phiếu, giữ nguyên SL + tiền phiếu gốc, ticket "Đã gửi bù" không có phiếu gửi bù). Gửi được khi: có ít nhất 1 dòng SL thực nhận < SL xuất (lý do "Không nhận được hàng" tự coi = 0) + có mô tả + ảnh đã tải xong; thiếu điều kiện nào thì form ghi rõ ngay trên nút.
- **Thiếu hàng bảo hành** (ticket THB) nhận từ app Bảo hành đổi trả, phản hồi trạng thái về đơn gốc. Từ v1.565 nằm CHUNG 1 danh sách với ticket thiếu hàng đặt mua (menu Thiếu hàng › "Thiếu hàng (đặt mua + bảo hành)" — không còn tab riêng): cột + bộ lọc chọn nhiều **Nguồn tiếp nhận** = App đặt LK · Đổi trả — cấp LK (đơn tạo từ app đổi trả) · API đối tác · Đổi trả — thiếu hàng BH (THB); số đếm cột trạng thái cộng cả THB (Hàng đã về → nhóm "Đã duyệt đơn gốc", từ chối / không mua được / app rút lại → "Đã huỷ bỏ"); dòng THB bấm vào mở popup xử lý THB, không có nút nhanh / chọn hàng loạt. KTV / người không xem được THB chỉ thấy ticket đặt mua. Ticket THB chỉ báo thiếu — KHÔNG tạo đơn xuất; muốn xuất linh kiện cho NV sửa chữa phải có đề xuất linh kiện (đơn DDH) bên app đổi trả. **Từ 30/11/2026 (v1.580, app đổi trả v1.176) không nhận THB mới**: app đổi trả tự chuyển THB còn mở thành đơn sửa chữa (`/don-sc` kèm `thb_id`) — đơn kiểm tồn như thường (thiếu → Chờ hàng + TLK), tiến độ THB (Kho tiếp nhận / Chờ Mua hàng / Mua hàng đã đặt, ngày dự kiến, mã EO) chép sang TLK mới, THB đóng "Đã rút lại" kèm ghi chú chuyển đơn. **Ngoại lệ đơn Đổi mới (v1.581, app đổi trả v1.179)**: app đổi trả vẫn gửi THB cho đơn đổi trả (không qua NV sửa chữa) kèm `kiem_ton` — kho công ty cùng miền còn đủ → không mở ticket (trả `du_hang`). Tồn khả dụng của miền = tồn kho công ty của miền − SL đơn đang giữ hàng ở mọi khu vực của miền và khu vực chung kho, **mỗi đơn chỉ trừ 1 lần**; thiếu → THB chờ hàng để Kho / Mua hàng đặt bù về kho, không tạo đơn xuất. Ô tìm Ctrl+K tìm được ticket THB theo mã ticket / mã case / mã đơn BH (Kho, TN, Mua hàng, Kế toán, View, Admin, Giám sát — Giám sát chỉ xem, từ v1.569) và đơn sửa chữa theo mã đơn BH. Danh sách Đơn hàng tìm ra 0 đơn (từ khoá ≥ 3 ký tự) mà khớp ticket THB → hiện dòng gợi ý + chip mở chi tiết ticket (v1.566, cùng quyền xem THB).
- **Công nợ của đơn khi sửa** (v1.649): đổi mã, số lượng, loại đề xuất hoặc Kho đổi linh kiện tương đương thì công nợ đơn = giá công nợ của mã × số lượng (loại 0 đồng = 0; đơn mua, TRỪ CÔNG NỢ không mang công nợ). Nếu công nợ đơn tăng và
  KTV vượt trần: hiện số vượt, bấm "Vẫn lưu" là lưu được; đơn giữ trạng thái và phiếu, không qua Giám sát. Không cảnh báo với loại / linh kiện / người nhận vốn không xét trần (sửa chữa, B2B, Giám sát, KTV không trần).
- **Đơn cấp linh kiện tạo từ app Bảo hành đổi trả**: số lượng, loại đề xuất, ghi chú chỉ sửa ở app đó. Riêng **mã linh kiện** (v1.648, TDH-073): Kế toán, Tác nghiệp, Kho, Admin đổi được ở chi tiết đơn (nút "Đổi mã LK")
  khi phiếu còn "Đang tạo phiếu", bắt buộc lý do. Mã mới thiếu tồn thì cảnh báo, vẫn cho lưu. Giữ số đơn và phiếu; giá và công nợ tính theo mã mới, bỏ giá chốt của mã cũ; loại 0 đồng vẫn 0đ. App đổi trả tự nhận mã mới
  trong khoảng 15 phút. Đơn thường: chỉ Kế toán / Tác nghiệp đổi mã qua "✎ Sửa" như cũ.

## 7. Hàng trả

Kế toán duyệt mềm → Kho xác nhận (sửa SL thực nhận) → QC xác nhận (tách phần chưa đạt, từ chối kèm ảnh / video; QC chỉ xác nhận đơn CÙNG MIỀN với khu vực của mình — miền suy từ mã khu vực, không ra thì từ tên khu vực; Admin không bị chặn) → tự gom phiếu PTL →
Kế toán chốt → Kho nhận hàng trả. Mỗi giai đoạn hạn 8 giờ làm việc (xem 10a), quá hạn bắt lý do chậm.
**Tự hủy chờ Kho**: đơn ở "Chờ kho xác nhận" quá 10 ngày (KTV không gửi hàng) = "Đơn tự hủy" — tính lúc đọc, KHÔNG đổi trạng thái
(`traHangTuHuySql` ở `lib/hanLyDoCham.ts`): không đếm "Chờ Kho" / việc cần làm / còn tồn, nằm ở tab "Đơn tự hủy (quá 10 ngày)" (lọc `__TU_HUY_KHO__`);
hàng về muộn Kho vẫn xác nhận như thường từ tab đó. Ca quá hạn "Kho xác nhận (trả hàng)" của đơn tự hủy KHÔNG tính cho Kho: lần quét kế tiếp
tự chuyển "Đã giải trình" (lý do "Đơn tự hủy — KTV không gửi hàng"), kể cả ca đã Tồn CEO.

## 8. Công nợ, dự trữ, công nợ đối tác

- Công nợ chốt = thực tế (file MISA) + phát sinh − đã trừ (đơn TRỪ CÔNG NỢ đã duyệt tiền); công nợ 0 đồng theo chương trình.
- Màn "Công nợ" › Xem chi tiết 1 KTV: danh sách từng mã hàng (đầu kỳ, nhập, xuất, cuối kỳ, đã trừ theo đơn, tồn còn lại, SL hỗ trợ 0đ, công nợ thực tế = (cuối kỳ − SL 0đ) × giá trị công nợ LK). Người xem tìm (không dấu) / lọc từng cột (chọn nhiều hoặc khoảng số) / sắp xếp ngay trên máy; dòng tổng và file Excel tải về tính theo đúng các dòng đang lọc. Phạm vi xem KTV vẫn theo `scopeKtvTonKho()` (không đổi).
- Hạn mức dự trữ theo Mã MISA (tab riêng): đã mua dự trữ = số MISA + mua sau mốc MISA của từng KTV − trả hàng dự trữ đã chốt.
- MUA HÀNG CÔNG NỢ ĐỐI TÁC: phiếu riêng, không cần chuyển tiền, ghi nợ đối tác, vượt hạn mức → chờ GS.

## 9. Công nợ sửa chữa (NV sửa chữa)

3 loại theo đơn bảo hành (hết BH → MUA HÀNG SỬA CHỮA; còn BH + Karofi → HỖ TRỢ SỬA CHỮA 0 ĐỒNG; còn lại → CÔNG NỢ SỬA CHỮA; ưu tiên TRƯỚC bảo hành: Admin BH duyệt hướng xử lý
"Dịch vụ tính phí" → MUA HÀNG SỬA CHỮA) = loại hệ thống GỢI Ý; người đặt được chọn loại khác (VD sản phẩm hết BH nhưng linh kiện
bên trong còn BH) — đơn lưu `loai_goi_y` + lý do, gắn cảnh báo đỏ "Khác loại gợi ý" ở danh sách đơn, chi tiết đơn, dòng đơn trong phiếu và
bên app Bảo hành đổi trả. Admin BH xác nhận
tiêu hao bên app Bảo hành → tự tạo đơn TRỪ CÔNG NỢ - SỬA CHỮA / TRẢ HÀNG CÔNG NỢ - SỬA CHỮA đi thẳng Kế toán. Đơn "SỬA CHỮA TẠI KHO" cũ
đồng bộ về chỉ để xem (khoá bằng trigger).

## 10a. SLA, quá hạn & vi phạm

13 bước có SLA (bảng `sla_buoc`, thêm "GS xác nhận máy từ kho" 15/12/2026 — mục 10c, Admin sửa ở menu "Quá hạn & vi phạm" › Cấu hình SLA): TBP xác nhận, GS duyệt vượt trần, Duyệt đơn
(TN), Kho tiếp nhận thiếu hàng, Mua hàng đặt hàng, Kế toán xác nhận chuyển tiền, Kế toán chốt phiếu, Kho xuất hàng, 4 bước trả hàng.
**Ticket thiếu hàng bảo hành (THB) dùng CHUNG 2 bước "Kho tiếp nhận thiếu hàng" / "Mua hàng đặt hàng" với TLK** (16/12/2026, chốt "Dùng chung bước TLK"):
cùng số giờ / bật tắt, nguồn phụ `thieu_hang_bh_log` (`BUOC_VI_PHAM[].nguonPhu`); ca vi phạm `doi_tuong_id` = THB-…, không có đơn gốc (mã LK / tên / case lấy từ
`thieu_hang_bh`, bấm mã mở chi tiết THB). Đồng hồ Mua hàng dừng khi "Tạo luôn PO" (nhật ký THB ghi "Mua hang da len EO", ticket VẪN "Cho mua hang" —
app Đổi trả / khovan đọc cột trạng thái, không đọc nhật ký); dòng nhật ký chỉ ghi ngày dự kiến giữ trạng thái nhật ký gần nhất; PO huỷ → nhật ký "Cho mua hang"
= Mua hàng bắt đầu lại đồng hồ. Báo cáo năng suất vai trò chưa tính THB.
**Mọi hạn SLA tính theo GIỜ LÀM VIỆC** (`lib/gioLamViec.ts`, từ v1.527): T2–T6 08:00–12:00 + 13:00–17:00 (8h), T7 08:00–12:00 (4h),
CN nghỉ, chưa trừ ngày lễ. Mặc định mỗi bước 8 giờ làm việc (Mua hàng đặt hàng 16), hạn giải trình 8; hạn "Lý do chậm" của TN và hạn từng
giai đoạn trả hàng cố định 8 giờ làm việc (`GIO_SLA_LY_DO_CHAM`). Hạn = lúc vào bước + số giờ làm việc (vào ngoài giờ thì đếm từ đầu ca kế
tiếp); bước bật "Giờ lịch 24/7" (`tinh_cuoi_tuan` = 1) thì cộng giờ lịch liên tục. "Trễ X giờ" cũng tính theo giờ làm việc; nhắc sắp hết
hạn giải trình khi còn ≤ 2 giờ làm việc. Cron mỗi giờ quét thực thể đang ở
bước + thực thể có log mới → bước quá hạn thành 1 ca `vi_pham` "Chờ giải trình" (hạn giải trình = lúc quá hạn, không sớm hơn lúc ghi nhận,
+ số giờ giải trình). Bộ phận phụ trách (theo cờ vai trò; Kế toán làm thay TN) giải trình → "Đã giải trình"; hết hạn → **"Tồn CEO"** (`Ton CEO`, trước v1.524 gọi "Gắn thẻ"; kết quả cuối,
không gỡ; chuyển ở lần quét mỗi giờ kế tiếp sau hạn). Chỉ nhân viên văn phòng giải trình, KTV không. Lý do chậm bắt buộc của trả hàng và giải trình lý do chậm trên đơn tự thành giải trình. Ca vẫn giữ khi đơn rời bước (ghi người
xử lý, lúc rời). Không quét ngược lịch sử: lần đầu chạy lấy mốc hiện tại; thực thể có log mới (vd đơn vừa bị hủy) chỉ xét khoảng còn mở hoặc vừa kết thúc sau lần quét trước — khoảng đã đóng từ trước bỏ qua (v1.563). Đối tác kéo `GET /api/partner/v1/vi-pham` (con trỏ `cap_nhat_luc`, `id`) + danh sách Tồn CEO
`GET /api/partner/v1/danh-sach-ton?loai=ton-ceo` (cùng hình dạng API `danh-sach-ton?loai=canh-bao-ceo` của DVBH; kéo tăng dần bằng con trỏ `cap_nhat_tu` + `after_id` → `next`).
**Cổng tốc độ cho App Mục tiêu (v1.598):** `GET /api/partner/v1/toc-do?tu=&den=` — người × bước (`tbp_xac_nhan`, `gs_duyet`, `tn_duyet`, `th_ke_toan`, `th_kho`, `th_qc`, `th_tn`):
`so_don` (lượt rời bước trong khoảng, chỉ người phụ trách — cùng luật màn Tốc độ xử lý), `tb_gio` giờ làm việc, `dung_han` / `tre` so hạn SLA bước (tắt SLA → null),
`ton_ceo` = ca Tồn CEO còn kẹt người đó phụ trách. Tính 1 lần / ngày / khoảng.
Người PHẢI giải trình (`vi_pham.nguoi_phu_trach`, tính lại mỗi lần quét khi còn chờ): GS = GS của đơn + GS chính/phụ khu vực; bộ phận khác = người
được gán khu vực của đơn → không ai thì người không gán khu vực → không ai thì cả bộ phận (Kho lọc thêm nhóm LK). Tác nghiệp KHÔNG còn tham gia giải trình (v1.531): 2 bước của TN (Chờ duyệt đơn, duyệt tổng trả hàng) giao Kế toán; người có cờ Tác nghiệp (không phải Kế toán) không tính vào Kho / Mua hàng / QC / TBP / GS dù có bật cờ đó.
Thông báo chuông + đẩy gộp theo người: ca mới / còn ≤ 6 giờ làm việc là hết hạn giải trình / chuyển Tồn CEO. Mở app (nhân viên văn phòng) mà còn ca chờ mình giải trình → popup nhắc (`NhacGiaiTrinhPopup`): số ca, ca sắp hết hạn, nút Giải trình từng ca, "Mở danh sách cần giải trình"; "Để sau" ẩn tới lần mở app sau hoặc khi có ca mới / ca chuyển sắp hết hạn. Giải trình = chọn lý do ("Ghi nhận không
đúng / không thuộc trách nhiệm" + danh mục lý do chậm "Mua hàng" + "Khác") + **lỗi thuộc về** (Lỗi nội bộ / Lỗi đối tác — bắt buộc; từ v1.553 bỏ "Lỗi của tôi" / "Khác", ca cũ giữ nhãn) + **ảnh bằng chứng** 0–5 ảnh (tùy chọn từ v1.553) + nội dung; ca ghi nhận sai cũng chỉ là 1 giải trình, không có bước
Admin xem xét / gỡ thẻ. Chi tiết đơn / phiếu / ticket / đơn trả hàng hiện thanh cảnh báo quá hạn. Mỗi ca hiện "Lỗi vi phạm" (v1.542, `moTaLoi`/`KhoiLoiViPham` ở `modules/viPham/ViPhamUi.tsx`): bộ phận phải làm gì ở bước đó, vào bước lúc nào, hạn SLA, đã xử lý lúc nào / chưa xử lý, trễ bao lâu — cột "Lỗi vi phạm" ở danh sách, khối đầu hộp giải trình + chi tiết ca; mã đơn / phiếu / ticket TLK đều bấm được để mở chi tiết (`MaTicketLink`). Thêm bước SLA mới phải thêm câu ở `VIEC_BUOC`. Tab "Tổng hợp theo dõi" theo bộ phận và theo người.
Hướng dẫn người dùng: `docs/Huong_dan_giai_trinh_qua_han_theo_vai_tro.html`.
Báo cáo "Tốc độ xử lý" (v1.579) hiện cột **SLA** (đọc sống `sla_buoc.so_gio`, ghép giai đoạn báo cáo ↔ bước SLA ở `STAGE_SLA_MA`, `lib/slaMetrics.ts`)
và cột **So với SLA**: Đạt khi TB giờ làm việc ≤ SLA, ngược lại Không đạt (tab Tổng quan so TB toàn hệ thống; tab từng giai đoạn so TB từng tài khoản;
có trong file Excel). Giai đoạn chưa có SLA (Trạm duyệt, TN tạo PXK, chờ chuyển tiền / chờ KTV nhận) để "—". Bước tắt SLA vẫn so, ghi "(tắt)".
**Kỳ tuần** = thứ 6 tuần trước 00:00 → hết thứ 5 (nhãn "Www" = tuần ISO chứa thứ 5 kết thúc kỳ; thứ 6 / 7 / CN thuộc kỳ tuần kế tiếp); kỳ tháng giữ ngày 1 → cuối tháng.
**Bấm 1 dòng tài khoản** (tab từng giai đoạn) → tấm danh sách ca (lượt) của tài khoản ở bước đó trong kỳ, cùng bộ lọc khu vực / loại đề xuất: mã (bấm mở chi tiết),
LK / người nhận, vào bước, xử lý lúc, giờ chờ (giờ làm việc), Quá hạn (giờ chờ > SLA bước) / Đúng hạn, kết quả; mặc định chỉ hiện ca quá hạn (không có thì hiện tất cả).
**App Nhiệm vụ eOffice** (v1.554, `lib/congNhiemVu.ts`, mã app `dat-linh-kien`, secret `TASK_FEED_KEY`): mỗi ca "Chờ giải trình" thành 1 việc `VP-<id>` của
TỪNG người trong `nguoi_phu_trach` (gửi theo Mã nhân sự, chưa có thì email) — tiêu đề mã đơn / phiếu / ticket · tên bước · lúc quá hạn SLA · hạn giải trình,
hạn = ngày hạn giải trình, khẩn (🔴) khi còn ≤ 6 giờ làm việc, bấm mở "Cần tôi giải trình". Luôn gửi ẢNH CHỤP ĐỦ (`toanBo`): ca đã giải trình / chuyển Tồn
CEO tự biến mất. Gửi: cron mỗi giờ ngay sau quét, ngay sau khi 1 ca được giải trình, Admin bấm "Đẩy lên App Nhiệm vụ" (tab Cấu hình SLA, hiện lần đẩy
cuối). Danh sách không đổi so với lần gửi thành công trước thì không gọi cổng. Chưa nạp khoá → bỏ qua, không ảnh hưởng nghiệp vụ.

## 10d. Cờ "Đã in phiếu" đồng bộ khovan (15/12/2026, migration 0145)

Cờ phụ `phieu_xuat_kho.da_in_phieu` (Kho đánh dấu đã in khi phiếu chờ Kho gửi) đồng bộ 2 chiều với khovan (Gửi đi "Chờ kho in / Kho đã in"): khovan gọi
`POST /api/khovan-partner/kho-action/phieu-xuat-kho/:id/da-in-phieu`; đổi cờ ở bất kỳ đâu → trigger `trg_kvo_pxk` → hàng đợi báo khovan (`da_in` trong bản tin PXK).
khovan đọc vi phạm SLA còn mở của bước Kho / Mua hàng / GS qua `GET /api/khovan-partner/kho-action/vi-pham/dang-mo` (16/12/2026, chỉ đọc, 30 phút / lần) để chia nhánh "Tồn quá hạn" bên khovan — hạn vẫn tính duy nhất ở app này (`sla_buoc`, `vi_pham`). Mỗi dòng kèm `id, bo_phan, trang_thai, han_giai_trinh, ly_do,
phan_loai_loi, nguoi_giai_trinh, giai_trinh_luc` để khovan bắt giải trình.
Giải trình từ khovan (ghi NGƯỢC về app này): `GET …/vi-pham/ly-do` (cùng danh mục lý do màn "Quá hạn & vi phạm") + `POST …/vi-pham/:id/giai-trinh`
{ ly_do, noi_dung, phan_loai_loi (noi_bo | doi_tac), bang_chung? (≤ 5 link ảnh Drive), actor_email } — cùng kiểm tra + cập nhật với màn nội bộ (`giaiTrinhViPham`
ở `lib/viPham.ts`): ca "Chờ giải trình" → "Đã giải trình", người giải trình = email người bấm bên khovan. Chỉ nhận ca bộ phận Kho (khác → 403 `KHONG_PHAI_BO_PHAN_KHO`);
ca đã "Tồn CEO" / đã giải trình → 409 như màn nội bộ. Giải trình xong gỡ việc khỏi App Nhiệm vụ như màn nội bộ.

## 10c. GS khu vực xác nhận máy từ kho (từ khovan, 15/12/2026, migration 0144)

Kho nhận máy / hàng trên khovan, chọn phương án "GS khu vực xác nhận" → khovan gọi `POST /api/khovan-partner/kho-action/gs-may` (gọi lặp được: tạo,
đẩy lại, Sửa phiếu cập nhật) → bảng `gs_xac_nhan_may` "Cho GS xac nhan". **Ai thấy / xử lý:** Admin; tài khoản vai trò Giám sát là GS được giao
(`email_gs`), GS chính (`khu_vuc.gs_email`) hoặc GS phụ (`user_khu_vuc`) của khu vực. Menu "Chờ giám sát xác nhận máy từ kho" (số = phiếu đang chờ
trong phạm vi): GS **Xác nhận** hoặc **Từ chối** (lý do bắt buộc); ảnh kiện hàng đọc trực tiếp từ khovan (`/api/v1/gs-may/:id`, ảnh Kho thêm sau vẫn
thấy). Kết quả → trigger `trg_kvo_gsx` → hàng đợi `khovan_outbox` loại GSX → `POST khovan /api/v1/gs-may/:id/ket-qua`; khovan còn đối chiếu
`GET /gs-may/trang-thai` mỗi 5 phút. Kho đổi phương án khi GS chưa xử lý → `/gs-may/:id/huy` ("Da huy"); gửi lại → mở lượt chờ mới (mốc SLA mới).
**SLA:** bước vi phạm `gs_xac_nhan_may` 8 giờ làm việc (bộ phận Giám sát, người giải trình = GS được giao + GS chính / phụ khu vực), Kho huỷ thì đóng
vi phạm đang mở. GS nhận thông báo đẩy khi có phiếu mới (link `/?gs_may=<mã>`).

## 10b. BC KPIs tháng (menu Hệ thống › BC KPIs tháng)

Bản chụp KPIs theo THÁNG lưu trên server (`routes/bcKpiThang.ts`, bảng `bc_kpi_thang` + `bc_kpi_thang_phan`); nhân viên văn phòng + Admin xem (chặn KTV / Vệ tinh). Menu "BC KPIs" cũ (tính ngay, không lưu) đã bỏ từ v1.588.
Tuần = kỳ thứ 6 tuần trước → hết thứ 5 (v1.638, nhãn "wNN" = tuần ISO chứa thứ 5 kết thúc kỳ — cùng cách đánh số báo cáo Tốc độ xử lý; bản chụp tạo trước v1.638 giữ nhãn WEEKNUM cũ tới khi bấm "Tính lại"). Miền theo khu vực hiệu lực (có "MB" / "MN"; không có = Khác); PXK đã chuyển kho xuất thì theo miền xuất.
- **Mốc chốt T** (không bao gồm): tháng đang chạy → 00:00 ngày bấm tạo (số liệu hết ngày hôm trước); tháng đã qua → 00:00 ngày 1 tháng sau (= 24:00 ngày cuối tháng).
- **Lưu / tính lại**: lần đầu có người mở 1 tháng → tính + lưu (ghi giờ tạo, người tạo). Các lần sau trả đúng bản đã lưu, KHÔNG tự tính lại. Chỉ nút
  "Tính lại" mới tính theo mốc chốt mới và ghi đè (ngoại lệ duy nhất: thiếu hàng tháng N, lần mở đầu tiên từ ngày 11 tháng N+1 — xem dưới). Bản chụp tháng cũ có mốc chốt giữa tháng → màn hình nhắc bấm Tính lại.
- **Phạm vi đơn** (mua / công nợ / trả hàng): Kho xuất trong [00:00 ngày 1, T) + TỒN tại T (tạo trước T, chưa hủy / từ chối trước T, chưa Kho xuất trước T).
  Đơn tạo 30/11 Kho xuất 01/12 = tồn của tháng 11 và đơn xuất của tháng 12. Kho xuất = log PXK đầu tiên Đang gửi KTV / Hàng trừ kho / Kho đã kết thúc / Kho đã nhận hàng trả.
  Mọi trạng thái dựng lại TẠI T từ log (hủy đơn = log hủy cuối, thiếu LK = ticket mới nhất tạo trước T + log cuối trước T).
- **Tỷ lệ thiếu hàng từ tháng 11/2026** (TDH-076, v1.653, mốc áp dụng đổi từ tháng 12 sang tháng 11 ở v1.654; `kieu_thieu = "dat_trong_thang"`, hằng `THANG_THIEU_MOI`) — phạm vi + mốc RIÊNG, không theo T:
  Tỷ lệ = SL còn thiếu đến hết ngày 10 tháng N+1 ÷ tổng SL linh kiện ĐẶT trong tháng N (ngày 1 → hết ngày cuối tháng). Đơn mua + công nợ, chưa hủy / từ chối tại mốc xét.
  Bỏ khỏi cả tử và mẫu: KH lẻ, B2B, **đơn đặt máy** (Phân loại danh mục = "Máy"), lý do "Do nhà máy hết hàng". "Đã về hàng" xét như cách cũ nhưng tại mốc thiếu hàng. Tuần = tuần KTV đặt.
  Mốc xét = 00:00 ngày bấm tính, muộn nhất 00:00 ngày 11 tháng N+1. Trước mốc muộn nhất = **Tạm tính**; từ ngày 11 người mở đầu tiên → hệ thống tự tính lại thành **Đã chốt**
  (tính lại sau đó ra cùng số). Tốc độ Kho + Data chi tiết vẫn chốt cuối tháng theo T. Mục tiêu giữ MB 1,5%, MN 2%.
- **Tỷ lệ thiếu hàng tháng 10/2026 trở về trước (cách cũ)** (cộng SL thực xuất, chưa có thì SL đề xuất; ticket thiếu LK mới nhất của đơn): đơn có người nhận là KH lẻ / tài khoản nhóm KH lẻ
  = KH lẻ; LK nhóm b2b = B2B (2 loại này bỏ HẲN khỏi tỷ lệ, dù thiếu hay không — từ v1.590); không có ticket = Bình thường;
  lý do "Do nhà máy hết hàng" = Khách quan (không tính); Tỷ lệ = Có đơn thiếu ÷ (Có đơn thiếu + Bình thường + Đã về hàng); mục tiêu MB 1,5%, MN 2%. Xét tại T:
  "Đã về hàng" = đơn đã Kho xuất trước T, hoặc ticket ở "Đã kết thúc" / "Kho xác nhận hàng đã về", hoặc có ngày hàng về trước T, hoặc đơn vào PXK trước T.
  Đơn trả hàng không xét. Tuần = tuần Kho xuất; đơn tồn ở dòng "Tồn".
- **Tốc độ Kho**: PXK Kế toán chốt trước T và Kho xuất trong tháng hoặc chưa xuất tại T (bỏ phiếu Kế toán hủy trước T). Giờ = chốt → Kho xuất (chưa xuất: → T).
  Đạt ≤ 24h; quá 24h = Không đạt; chưa xuất chưa quá 24h = Đang xử lý (không vào tỷ lệ). Kèm ≤ 8 giờ làm việc.
- **Excel** (tạo ở trình duyệt từ bản chụp, tô màu + kẻ viền): "1. KPIs KHO" (bố cục file BC mua hàng, công thức tỷ lệ; tiêu đề cột nền xanh, dòng Total
  nền xám, ô tỷ lệ thiếu xanh lá = đạt mục tiêu / đỏ = chưa đạt), "Data chi tiết" (CHỈ đơn có mã sự cố, 3 cột: ID đơn · Mã sự cố = CRM và Lada gộp
  "CRM / Lada" · Thời gian xử lý giờ = tạo đơn → Kho xuất hoặc → T), "Đơn thiếu LK" (đúng các đơn "Có đơn thiếu" = tử số tỷ lệ, xếp MB → MN → Khác,
  SL lớn trước, dòng Tổng SUBTOTAL theo bộ lọc), "Hướng dẫn" (mốc chốt, cách tính, mô tả từng cột).
  Mã rác ("Ko", "k", "0", ".", "1111", "123456", "Dự phòng", "Dự trù", "Công nợ", "Mua hàng", "Np"…) coi như không có mã.
- **Tab "Năng suất theo vai trò"** (v1.615, `lib/nangSuatVaiTro.ts`, `GET /api/bc-kpi-thang/nang-suat?thang=`): tính TRỰC TIẾP mỗi lần mở (không lưu bản chụp),
  khoảng [00:00 ngày 1, min(00:00 ngày 1 tháng sau, lúc bấm)). Dùng đúng 12 bước SLA của Vi phạm (`BUOC_VI_PHAM` + cấu hình `sla_buoc` hiện tại).
  1 lượt = 1 lần đơn / ticket thiếu LK / PXK RỜI 1 bước trong tháng (khoảng cắt từ log bằng `tachKhoang`, như quét vi phạm; chuyển tiền đọc `khoan_chuyen_tien`
  có `duyet_luc` trong tháng; GS xác nhận máy từ kho đọc `gs_xac_nhan_may_log` lượt GS xác nhận / từ chối có `luc` trong tháng, đối tượng = mã phiếu khovan). Vai trò: Kế toán (bước tn + ke_toan), Kho, Mua hàng, QC, Giám sát, TBP.
  Kết quả theo trạng thái sau: Từ chối (TN từ chối, Từ chối, Mua hàng từ chối, Kho từ chối sai TT, Kế toán hủy, KT từ chối bằng chứng, GS từ chối máy) · Bị hủy khi chờ
  (Đã hủy / Đã hủy bỏ — KHÔNG tính vào Tổng xử lý, SLA) · còn lại Duyệt / hoàn thành. Tổng xử lý = Duyệt + Từ chối.
  Trong SLA = rời bước ≤ vào bước + số giờ SLA (giờ làm việc, trừ bước 24/7); bước tắt SLA → không xét. Tỷ lệ = Trong SLA ÷ (Trong SLA + Quá hạn).
  Lượt quá hạn tra `vi_pham` (buoc + doi_tuong_id + moc_vao): Đã giải trình / Chờ giải trình / còn lại (Tồn CEO hoặc không có ghi nhận) = Quá hạn không giải trình.
  Màn: thẻ số mỗi vai trò, bảng vai trò → bước (+ dòng Total), bảng theo người xử lý (lọc / sắp xếp kiểu Excel). Excel 3 sheet: "1. Năng suất vai trò"
  (2 bảng), "Chi tiết" (từng lượt), "Hướng dẫn".

## 10. Lịch chạy tự động (cron mỗi giờ)

Đồng bộ danh bạ KTV / danh mục LK sang DVBH + app Bảo hành mỗi giờ (chỉ gửi dòng có `ngay_cap_nhat` mới; đổi hoặc xác nhận khu vực KTV ở mọi màn đều tính là mới); giá gia88 0h VN; ETX nhân sự 0h thứ Hai (tự tạo KTV + tài khoản, nghỉ
việc tự khoá — Gmail đã là tài khoản văn phòng / Giám sát không bao giờ tự tạo KTV; nút "Tạo tài khoản" ở tab ETX cũng bị chặn khi Gmail đã
khai báo vai trò văn phòng hoặc đã là KTV). Chuyển tài khoản KTV sang văn phòng: mã có Mã MISA hoặc Gmail đã có đơn thì GIỮ liên kết (Mã MISA của
đơn tra theo người nhận → mã gắn Gmail, gỡ là đơn cũ mất Mã MISA); mã chưa dùng thì gỡ Gmail + TỰ TẮT (Admin bật lại được); gắn Gmail cho mã đang trống thì mã tự bật lại; 8h VN tự xác nhận phiếu quá hạn nhận + nhắc KTV; mỗi giờ quét quá hạn SLA + gắn thẻ vi phạm, tự hủy phiếu trống; 0h dọn thông báo cũ / bộ đếm ảnh.

## 11. Kết nối hệ khác

DVBH (tra case CRM — ô Mã YCSC chỉ gửi tra cứu khi mã > 5 ký tự dạng toàn số / `T`+số / `SC`+số / `TSC`+số (mã sự cố 3T, v1.573), quy về chữ HOA; KTV/Trạm tự nhận hàng mà mã KTV không khớp Trạm (`ky_thuat_vien`) lẫn KTV triển khai (`ktv_trien_khai`) của ca → chặn "không phải ca của bạn", khớp 1 trong 2 là được (v1.582); API đối tác tồn kho / lịch sử LK / đơn theo ca — `case-timeline` khớp mã ca trên đơn + mã đơn DDH DVBH gửi kèm từ giải trình (`ma_don`, v1.567); `case-timeline` + `linh-kien/lich-su` kèm `trang_thai_pxk` = trạng thái phiếu chứa đơn (v1.568) / đặt hàng qua API) · App Bảo hành đổi trả (Service Binding: phân loại,
thiếu hàng BH, đơn sửa chữa, trừ công nợ; `GET /api/suachua-partner/lk-theo-case` trả linh kiện đã đặt theo mã case hoặc mã Lada (`ma_lada`); `GET /api/suachua-partner/lada?id=` tra mã Lada (center.dichvu3t.com, cache 10 phút) cho app đổi trả — bỏ đơn trả
hàng / từ chối / hủy — để app đó ưu tiên lên đầu ô chọn linh kiện khi gửi bảo hành) · Phân tích tồn kho 3T (kho dữ liệu MISA) · khovan (đẩy phiếu sang kho — tạm dừng 27/11/2026 (`KHOVAN_TAM_DUNG="1"`), **BẬT LẠI 14/12/2026 (v1.620, `KHOVAN_TAM_DUNG="0"`)**: đẩy phiếu xuất lúc chốt xong (kèm kho xuất bac / nam), thùng TRA- lúc Kế toán duyệt mềm kèm PXK (`ma_xuat_kho`) / mã sự cố / khu vực KTV — **khovan lỗi thì chặn Kế toán duyệt** (sự cố khoá → đặt lại "1" + deploy); khovan rà soát 00:00 giờ VN qua `GET /api/khovan-partner/kho-action/ra-soat/trang-thai` + `ra-soat/dang-mo` (tạo bổ sung việc Kho bị lỡ); `tra-hang/cho-kho` tìm thêm theo PXK / mã sự cố; từ v1.600 khovan gọi `/api/khovan-partner/kho-action` — `ping`, `tra-hang/cho-kho`, `ly-do-cham`, `tra-hang/:TRA/kho-xac-nhan` với `actor_email` = tài khoản Kho thật, chạy đúng luật Kho xác nhận trả hàng của app này; **từ 14/12/2026 (Đợt 2 kế hoạch khovan)**: mọi lần đổi trạng thái phiếu xuất / thùng TRA- / ticket thiếu LK (TLK) / thiếu hàng bảo hành (THB) được trigger ghi vào hàng đợi `khovan_outbox` (migration 0142) → `lib/khovanOutbox.ts` (chạy nền sau mỗi request ghi + cron mỗi giờ) đọc trạng thái HIỆN TẠI rồi báo khovan: phiếu xuất / TRA- → `POST /api/v1/inbound/orders/:ma/status` kèm bước (KTV đã nhận, hàng trừ kho, Kho kết thúc, Kế toán huỷ / quay lại → huỷ; TRA- bị từ chối trước khi về kho → huỷ, sau khi Kho nhận → QC từ chối — cùng ánh xạ rà soát đêm khovan), TLK / THB → `POST /api/v1/thieu-hang` (bản tin có `doc_luc`, khovan bỏ bản cũ hơn; **TLK của linh kiện B2B (`linh_kien.nhom_lk = 'b2b'`) KHÔNG sang khovan** — từ 15/12/2026 v1.624, lọc ở `SQL_TLK` nên cả đẩy / kéo / chi tiết đều bỏ, xử lý trên app này); thay các lệnh báo rời cũ (notifyPxkAdvancedViaApp, notifyTraHang*, pushThieuLkToKhovan — TLK không còn tạo "đơn hàng" bên khovan). Kho xử lý thiếu hàng qua khovan: `GET thieu-hang/cho-kho[?cap_nhat_tu=]`, `GET thieu-hang/:TLK|THB/:id`, `POST thieu-lk/:id/log`, `POST thieu-hang-bh/:id/log` (chỉ bước Kho, `actor_email` = tài khoản Kho thật, chạy đúng applyThieuLkLog / thbGhiBuoc); NTH (KTV báo nhận thiếu) từ 15/12/2026 cũng qua khovan: trigger `nhan_thieu` (migration 0143) đẩy phiếu sang khovan, Kho "Xác nhận thiếu / Từ chối" qua `POST /nhan-thieu/:id/kho` — cùng hàm `khoXuLyNhanThieu` với nút trên app; bước Kế toán (tiền, đơn gửi bù) vẫn chỉ trên app này) · ETX nhân sự · gia88 (giá) · **EO Mua hàng** (`muahang`, Service Binding
`MUAHANG_SERVICE`, chỉ đọc `GET /api/partner/theo-id`; `POST /api/partner/theo-id` mỗi giờ để đồng bộ ngày dự kiến sang ticket THB / TLK): khung "Mua hàng (EO)" ở chi tiết đơn và chi tiết ticket thiếu hàng hiện PO (3TDO), trạng thái,
SL đặt / về / thiếu, ngày dự kiến, ngày về. App gửi mã đơn, các ticket của đơn, mã case của đơn + cặp "mã EO ticket đã ghi ~ mã LK của đơn"; bên Mua hàng
khớp nếu mã nằm trong ô ID CRM hoặc ID đặt hàng của dòng EO. Đơn có ticket → khung luôn hiện (kể cả "chưa có PO"); đơn khác chỉ hiện khi có PO khớp.

**Cửa sổ thông tin eOffice** (popup toàn màn hình Giám đốc soạn): `GET /api/cua-so` (không cần đăng nhập) → Worker gọi `csApi` eOffice bằng secret `CUA_SO_KHOA`, đệm 60 giây, kèm tranh SVG. Frontend `CuaSoThongTin` hiện mỗi lần mở app (và khi quay lại sau ≥ 10 phút ẩn), nút "Vào app" khoá vài giây (theo `khoaNutGiay`). API lỗi / chậm / chưa có khoá → không hiện, người dùng vào app bình thường. Cùng 1 bộ mã ở mọi app hệ DVBH.

## 12. Giới hạn & bảo vệ chung

Giới hạn tần suất theo tài khoản / IP / khoá API; request ghi phải cùng origin; ảnh chỉ JPG/PNG/WEBP/GIF/HEIC ≤ 10MB, hạn mức ảnh / ngày
theo vai trò; thu hồi phiên "đăng xuất mọi thiết bị". Danh sách tham số truyền 1 bind JSON (D1 ≤ 100 tham số).

## 13. Giao diện mới phong cách Apple (demo, v1.603)

- Bật bằng `?gd=moi` (nhớ trên máy), tắt `?gd=cu` hoặc nút "Về giao diện cũ". Mặc định = giao diện cũ (`MAC_DINH` trong `frontend/src/gd/cheDo.ts`).
- Chỉ đổi KHUNG + vẻ ngoài: khung 3 cột `gd/KhungApple.tsx` (cột icon màu thương hiệu · cột menu giai đoạn · thanh trên kính mờ; điện thoại = thanh ứng dụng + tấm ⊞),
  token Apple `gd/apple.css` (mọi quy tắc dưới `html.gd-moi`). Nội dung mọi màn, quyền, số đếm, link sâu, popup toàn cục = dùng chung với khung cũ
  (`App.tsx`: `noiDungModule`, `toanCuc`, `bannerTren`) → không có chức năng nào chỉ có ở 1 khung. Đối chiếu đủ: `docs/DEMO_GIAO_DIEN_APPLE.md`.
- v1.604 "làm lại từng màn" (`gd/oDich.tsx`): component dùng chung TỰ CHUYỂN CHỖ ở giao diện mới, giao diện cũ vẽ tại chỗ như trước:
  `Tabs` cấp 1 → cột 2, cấp 2 → tab chữ thanh trên; `LenTren` (ô tìm / lọc / Excel) → thanh trên; `BoLocTren` → nút "≡ Bộ lọc (n)" mở tấm lọc;
  `LenDay` / `KhungHangLoat` (nút tác động, thao tác hàng loạt khi tick) → thanh đáy cố định (`chinh` = nút chính của màn, cụm khác hạ nút phụ);
  `LenCot2` (menu phụ có số đếm) → cột 2; nút ⧉ sao chép tự gắn cạnh mọi mã / ID (`gd/maCopy.ts`, từ v1.625 chạy ở CẢ giao diện cũ lẫn mới, gọi 1 lần ở `main.tsx`;
  quét trong nội dung trang + mọi popup / tấm trượt `.fixed`; mã trong ngoặc cuối "Tên LK (MÃ)" → ⧉ ở ĐẦU ô; `#PMH-…` chép bỏ `#`). Bảng tải hết về máy lọc + sắp xếp trên tiêu đề:
  `lib/useLocClient.tsx`. Bộ lọc chọn nhiều dùng chung `ChonNhieu` (= `KhuVucChipFilter`); backend nhận nhiều giá trị nối "|" (giữ tương thích 1 giá trị):
  `/users` vai_tro + khu_vuc, `/etx-nhan-su` tai_khoan, `/quy-ktv` email (mọi tab) + `ket_qua` (khoản chuyển) + loai (sổ quỹ) + nguon (tiền ngoài),
  `/khach-le` nhom, `/bao-cao-toc-do` nhom_id. Rà soát + phần còn lại: `docs/RA_SOAT_GIAO_DIEN_APPLE.md`.
- Cấm trình duyệt tự dịch trang (`index.html` `translate="no"`, v1.641): Google Dịch đổi chữ ngoài tầm React làm vỡ màn. Đổi ngôn ngữ dùng nút VI / EN / ID của app.
- v1.605: lọc + sắp xếp kiểu Excel trên tiêu đề cột cho mọi bảng phân trang server (Người dùng 6 bảng, Quỹ 6 bảng, KTV báo nhận thiếu — backend `lib/locCot`
  `cf/cs/cd`, danh sách giá trị tính trên CÙNG bộ lọc đang áp trừ cột đó; file tải đi kèm bộ lọc) và bảng tải hết về máy còn lại (`lib/useLocClient`).
  Ngoại lệ: bảng pivot / tổng quan báo cáo.
- v1.606: danh sách Thiếu hàng (gộp ticket TLK + ticket bảo hành THB) lọc / sắp xếp trên tiêu đề ở CẢ 2 nguồn; số đếm trạng thái + file tải đi theo bộ lọc cột.
- v1.607 (theo cỡ màn): laptop < 1280px → cột 2 thu lại, nút "☰ <tên mục đang chọn> ▾" trên thanh trên mở cột 2 dạng tấm nổi (bấm mục → tự đóng);
  thanh trên giữ 1 dòng, tab / công cụ bị khuất có nút cuộn ‹ › + mép mờ; điện thoại: thanh đáy 1 hàng cuộn ngang (nút chính đứng đầu), bảng thành thẻ có
  "▾ Xem thêm n mục" hiện đủ các cột không lên thẻ, luôn có hàng chip lọc / sắp xếp từng cột trên bảng; cột ẩn theo cỡ màn (`hidden sm:table-cell`) luôn hiện trong khung mới;
  thanh đáy chỉ hiện khi có phần tử bấm được.
- v1.608: tab cấp 2 của trang (vd trạng thái của "KTV báo nhận thiếu", Công nợ, Vi phạm) KHÔNG còn lên thanh trên — nằm trong cột 2, lõm vào ngay dưới
  mục cấp 1 đang chọn (cột 2 không do Tabs vẽ thì xếp cuối cột 2); laptop hẹp nút mở cột 2 ghi "mục › tab con". Tấm trượt (`Drawer`) luôn vẽ ra `<body>`
  (trước đây tấm Thông báo nằm trong thanh trên kính mờ nên chỉ hiện phần đầu).
- v1.609: số đếm trong cột 2 / tab / menu trạng thái một kiểu duy nhất — viên đỏ chữ trắng, dòng đang chọn viên trắng chữ đỏ, số 0 ẩn, >99 hiện "99+"
  (Tabs nhận `count`, không ghép "(n)" vào nhãn). Rà soát 100% + phương án các đợt tiếp: `docs/RA_SOAT_GIAO_DIEN_APPLE.md` mục 12.
- v1.610 (đợt 1 + 2 của phương án rà soát): số đếm dùng chung `components/ui/SoDem.tsx` (cả nút "Cần làm", chip loại đơn Phiếu xuất, tab Vi phạm);
  mọi màn tiêu đề = tên màn, "Cần làm n" là nút viên cạnh tiêu đề; lọc nhanh giữa trang chuyển vào cột 2: khối "Người nhận hàng" (Đơn hàng / Phiếu xuất / Hàng trả)
  và nhóm "LỌC NHANH" Mã LK / Kho đủ hàng / EO báo về (Thiếu hàng); Vi phạm bỏ 3 ô đếm trùng (số đã nằm trên mục cột 2).
- v1.611 (đợt 3 + 4): thẻ số (KPI) một kiểu ở giao diện mới — thẻ trắng phẳng, màu chỉ ở icon tròn nhỏ, số 21px, nhãn ≤ 2 dòng, lưới tự xuống hàng
  (CSS `.kpi-card` trong `gd/apple-man.css`, áp cho mọi StatCard); dòng mô tả / giải thích đầu trang (`MoTa` trong `gd/oDich.tsx`) thành nút "i" cạnh tiêu đề,
  bấm xem nội dung (25 màn). Giao diện cũ giữ nguyên (thẻ màu pastel + dòng mô tả tại chỗ).
- v1.612 (đợt 5): không còn hộp của trình duyệt — mọi xác nhận dùng `xacNhan()` (Promise<boolean>), mọi hỏi lý do dùng `nhapChu()` (Promise<string|null>)
  ở `components/ui/XacNhan.tsx`, hộp kiểu Apple (phủ mờ, hộp bo 20, Huỷ + Đồng ý; câu xoá / gỡ / huỷ / tắt / đăng xuất / rút lại / từ chối → nút đỏ; điện thoại = tấm đáy),
  áp CẢ giao diện cũ lẫn mới. Ô chọn `<select>` ở giao diện mới: nền xám không viền, mũi tên mảnh, focus vòng xanh.
- v1.613 (đợt 6): mọi popup (`Modal`) + tấm trượt (`Drawer`) ở giao diện mới một kiểu — tiêu đề kính mờ 17px, nút đóng tròn 30px, bo 20; điện thoại popup = tấm đáy
  (bo 22 trên, thanh kéo). Lớp phủ không đặt hiệu ứng mờ trực tiếp (mờ bằng lớp con) để gợi ý `datalist` trong popup vẫn hiện. Thẻ số trên điện thoại lưới 2 cột.
- v1.614: Bảng giá › Linh kiện thay thế = 1 bảng phẳng (mỗi dòng 1 mã trong 1 nhóm, cột Nhóm lặp lại, dòng cùng nhóm liền nhau ghi 〃, vạch đậm giữa 2 nhóm),
  lọc + sắp xếp kiểu Excel 7 cột (Nhóm, Mã, Tên, Giá NY, Ghi chú, Trạng thái, Cập nhật); "Sửa nhóm" / "Xoá" trên từng dòng áp cho cả nhóm của dòng đó. Dữ liệu / API không đổi.

## Thông báo đẩy (Web Push) — khoá VAPID & tự kiểm khoá

- Cặp khoá VAPID: khoá công khai trong `wrangler.jsonc` (`VAPID_SERVER_PUBLIC_KEY`), khoá bí mật là secret `VAPID_SERVER_PRIVATE_KEY`
  (bản gốc trong kho etx87-khoa). Đổi khoá thì mọi đăng ký cũ trên máy người dùng hết hiệu lực. Đổi lần gần nhất: 30/11/2026.
- Mỗi lần mở app (sau đăng nhập), app so khoá của đăng ký trên máy với khoá server: khác → tự huỷ + đăng ký lại (không hỏi lại nếu đã có quyền).
  Không tự sửa được (quyền bị thu hồi / chặn, đăng ký lỗi) → thẻ đáy màn hình "Thông báo trên máy này đã ngừng" + nút "Bật lại thông báo";
  "Để sau" chỉ ẩn trong phiên, lần mở sau vẫn nhắc tới khi bật lại hoặc người dùng tự tắt.
- Bấm "Bật thông báo" khi máy còn đăng ký khoá cũ → huỷ đăng ký cũ trước rồi mới đăng ký khoá mới.

- **DVBH đọc miền phụ trách đơn (v1.644)**: miền hiện tại của đơn = miền kho xuất TN chọn trên phiếu mới nhất, không có thì khu vực Kho chọn lại (phiếu, rồi đơn), không có thì khu
  vực lúc đặt. Khác miền lúc đặt = "đã chuyển". API "đơn gần nhất theo ca" trả kèm mọi mã đơn + ticket cùng mã LK của ca để DVBH ghép PO.
- **Truy vết ca cho hệ DVBH (TDH-070, chưa lên bản thật)**: DVBH gửi mã ca + các mã đã biết, app trả mọi đơn của ca (kể cả đã huỷ, trừ đơn trả hàng) kèm ticket và phiếu xuất. Mã phiếu xuất chỉ được
  coi là bằng chứng của ca khi phiếu có đúng 1 đơn (phiếu thường gom đơn của nhiều ca). Chỉ đọc.
- **Đồng bộ tên linh kiện sang đơn (TDH-065, v1.647)**: danh mục đổi tên (gia88 ban đêm, Mua hàng xác nhận / cập nhật / đổi / gộp mã, sửa danh mục, import) →
  cùng lượt đó tên trên **đơn chưa chốt** (chưa vào phiếu, hoặc phiếu Đang tạo phiếu / Chờ Kế toán) và ticket thiếu hàng bảo hành đang mở đổi theo. Đơn trong phiếu Đã chốt xong đơn xuất
  trở đi, đơn huỷ / từ chối, đơn từ app Sửa chữa giữ tên cũ (đổi / gộp mã thì mã vẫn chuyển ở mọi đơn). Ghi "Đổi tên (gia88)", "Đồng bộ tên đơn" ở Lịch sử mã.
- **Đơn giá lưu lúc khoá tiền (TDH-065, v1.647)**: phiếu khoá tiền (Kế toán đã duyệt tiền, hoặc đã qua bước Đang tạo phiếu) thì đơn giá sau chiết khấu của từng dòng Mua / TRỪ CÔNG NỢ
  được lưu lại. Từ đó tiền dòng, tiền phiếu, file MISA (kể cả tải lại phiếu đã chốt) tính theo giá đã lưu, danh mục đổi giá không ảnh hưởng. Giá chốt tay vẫn thắng; sửa SL = SL mới × giá đã lưu.
  Kế toán huỷ duyệt tiền, đơn rời phiếu, đổi mã / loại đề xuất / yêu cầu hoá đơn → bỏ giá đã lưu, tính lại. Phiếu chưa khoá luôn theo giá danh mục hiện tại.
- **Giá danh mục đổi → phiếu chưa khoá tính lại ngay (TDH-065, v1.647)**: nguồn đổi giá: gia88 ban đêm, giá tạm, đổi / gộp mã. Đơn chưa khoá tiền lấy giá mới (giá chốt tay giữ nguyên), phiếu Đang tạo phiếu
  tính lại tiền, kể cả phiếu chỉ đổi mức chiết khấu vì đơn khác cùng ngày đổi giá. KTV chưa chuyển: chỉ ghi trên phiếu + log. KTV đã chuyển mà tổng tăng: phiếu về "Chờ KTV chuyển bổ sung", báo KTV đúng số thiếu.
  KTV đã chuyển mà tổng giảm: giữ "KTV đã chuyển", báo KTV; "Số tiền thực nhận" điền sẵn số KTV đã chuyển để phần thừa vào quỹ khi Kế toán duyệt. Phiếu đã khoá tiền không đổi.
  Lịch sử mã ghi "Đổi giá" (cũ → mới) và "Đồng bộ giá đơn" (số đơn, số phiếu tính lại, số phiếu giữ giá cũ).
- **Cảnh báo Kế toán "Giá LK đã đổi" (TDH-065, v1.647)**: phiếu đã khoá tiền nhưng chưa chốt xong đơn xuất giữ giá đã duyệt; danh mục đổi làm đơn giá của đơn khác đi (cùng loại chiết khấu) thì sinh cảnh báo.
  Kế toán / Admin thấy ở menu Phiếu xuất › ⚠ Giá LK đã đổi (có số đếm), Cần làm ở Trang chủ, nhãn trên dòng phiếu, ô đầu chi tiết phiếu. Popup nêu giá đã duyệt, ngày và người tạo đơn, giá mới, ngày đổi, SL, chênh.
  Chỉ xem và bấm "Đã xem", không có cách áp giá mới. Tự đóng khi phiếu chốt / trừ kho / huỷ, Kế toán huỷ duyệt tiền, đơn rời phiếu, có giá chốt tay, hoặc giá quay về giá đã duyệt. Đã xem rồi mà giá đổi tiếp thì cảnh báo lại.
- **Màn Bảng giá › Đơn lệch danh mục (TDH-065, v1.647)**: mỗi dòng 1 mã còn đơn / ticket mang tên hoặc giá cũ trong phạm vi đồng bộ (bình thường danh sách rỗng vì danh mục đổi là đơn đổi theo ngay).
  Mua hàng / Admin tick mã, xem trước phiếu nào đổi tiền, KTV nào phải chuyển bổ sung, phiếu khoá nào chỉ cảnh báo, rồi bấm đồng bộ. Kế toán, Kho, người quản lý danh mục chỉ xem; KTV không thấy.
  Quy tắc giống đường tự động: đơn đã chốt / đã xuất giữ nguyên, phiếu khoá tiền chỉ cảnh báo Kế toán (mức giá Kế toán đã xem rồi thì không báo lại). Chạy lại lần 2 không đổi gì.
