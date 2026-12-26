# BRD "Đồng bộ tên và giá linh kiện cho đơn chưa xử lý xong" — dựng: python ~/.claude/mau-BRD/dung_brd.py thiet-ke/dong-bo-ten-lk.spec.py thiet-ke/dong-bo-ten-lk.html
# Bản 5 (26/12/2026): Giám đốc trả về "Ko hiểu vì sao tên lại lệch và lại phải đổi, bối cảnh chưa rõ" — viết lại phần Hiện trạng, cách làm giữ nguyên bản 4.
# Bản 4 (25/12/2026): chủ hệ thống đồng ý cả 4 đề xuất còn lại của bản 3 — hết câu cần chốt.
# Bản 3 (25/12/2026): theo 3 ý chủ hệ thống chốt — (1) phiếu đã khoá không tự đổi giá, cảnh báo Kế toán; (2) KTV đã chuyển mà giá tăng -> báo KTV
# chuyển bổ sung, ghi rõ trên phiếu; (3) đã chốt, đã xuất thì không thay đổi. Bản cũ: dong-bo-ten-lk-v1.html (chỉ tên), dong-bo-ten-lk-v2.html (thêm giá).
# Số liệu thật lấy CHỈ ĐỌC từ D1 production ngày 25/12/2026 (không có thông tin cá nhân; tên người trong mock là minh hoạ).


def rail(on):
    it = lambda t: f'<div class="it{" on" if t == on else ""}">{t}</div>'
    return ('<div class="rail" style="background:linear-gradient(#0a84ff,#0050b3)"><div class="lg"></div>'
            + it("Đơn hàng") + it("Phiếu xuất") + it("Bảng giá") + it("Cài đặt") + '</div>')


def menu_bg(on):
    m = lambda t: f'<div class="m sub{" on" if t == on else ""}">{t}</div>'
    return ('<div class="menu2"><h4>Bảng giá</h4><div class="mo-ta">Danh mục linh kiện (tên, giá theo gia88)</div><div class="nh">Danh mục</div>'
            + m("Tất cả linh kiện") + m("Chờ xét duyệt mã") + m("Nhóm thay thế") + '<div class="nh">Đồng bộ</div>' + m("Đơn lệch danh mục") + '</div>')


def menu_pxk(on):
    m = lambda t, n="": f'<div class="m sub{" on" if t == on else ""}">{t}{f" <span class=n>{n}</span>" if n else ""}</div>'
    return ('<div class="menu2"><h4>Phiếu xuất kho</h4><div class="mo-ta">Theo bước xử lý</div><div class="nh">Phiếu</div>'
            + m("Đang tạo phiếu", "12") + m("Chờ Kế toán", "5") + m("Đã chốt xong đơn xuất") + m("Đang gửi KTV")
            + '<div class="nh">Cảnh báo</div>' + m("⚠ Giá LK đã đổi", "2") + '</div>')


def hdr(ten, loc):
    return f'<div class="hdr"><h2>{ten}</h2><div>{loc}</div></div>'


# ---------- Bước 1: lịch sử mã ----------
LOG_MA = ('<table class="lon"><tr><th>Thời gian</th><th>Hành động</th><th>Cũ → mới</th><th class="r">Số đơn</th><th class="r">Phiếu đổi tiền</th><th class="r">Phiếu khoá (cảnh báo KT)</th><th>Người</th></tr>'
          '<tr><td>25/12/2026 00:00</td><td><span class="st dang">Đổi tên (gia88)</span></td><td>Lõi KAROFI Mineral Plus - Smart Connect → <b>Lõi khoáng EZ270T-2RV 1/4 ngang (XL)</b></td><td class="r">—</td><td class="r">—</td><td class="r">—</td><td>Hệ thống</td></tr>'
          '<tr><td>25/12/2026 00:00</td><td><span class="st da">Đồng bộ tên đơn</span></td><td>áp tên mới cho đơn chưa xong</td><td class="r"><b>2</b></td><td class="r">—</td><td class="r">—</td><td>Hệ thống</td></tr>'
          '<tr><td>(minh hoạ) 26/12 00:00</td><td><span class="st dang">Đổi giá (gia88)</span></td><td>Giá NY 381.000 → <b>395.000</b></td><td class="r">—</td><td class="r">—</td><td class="r">—</td><td>Hệ thống</td></tr>'
          '<tr><td>(minh hoạ) 26/12 00:00</td><td><span class="st da">Đồng bộ giá đơn</span></td><td>áp giá mới cho đơn chưa khoá tiền</td><td class="r"><b>3</b></td><td class="r"><b>1</b></td><td class="r"><b>1</b></td><td>Hệ thống</td></tr></table>')

MK_B1 = ('<div class="mk">' + rail("Bảng giá") + menu_bg("Tất cả linh kiện") + '<div class="main">'
         + hdr("Bảng giá", '<span class="chip on">🔍 2003031088 ×</span>')
         + '<div class="fs"><div class="pop" style="max-width:720px;margin:0 auto"><div class="ph"><b>2003031088 · Lõi khoáng EZ270T-2RV 1/4 ngang (XL)</b><span>×</span></div>'
           '<div class="pb"><p class="lu">Lịch sử mã</p>' + LOG_MA
         + '<p class="lu">Đơn đã chốt / đã xuất giữ tên + giá cũ. Phiếu Kế toán đã duyệt tiền giữ giá cũ và hiện cảnh báo cho Kế toán (bước 3).</p></div>'
           '<div class="pf"><span class="btn">Đóng</span></div></div></div></div></div>')

# ---------- Bước 2: KTV chuyển bổ sung ----------
PXK_BS = ('<div class="mk">' + rail("Phiếu xuất") + menu_pxk("Đang tạo phiếu") + '<div class="main">'
          + hdr("Phiếu xuất kho", '<span class="chip">KTV ▾</span><span class="chip">Khu vực ▾</span>')
          + '<div class="fs"><div class="pop" style="max-width:600px;margin:0 auto"><div class="ph"><b>PXK-minh-hoa · Đang tạo phiếu</b><span>×</span></div><div class="pb">'
            '<div class="the hoi" style="margin:0 0 8px"><b>⚠ Cần chuyển bổ sung 28.000 — giá linh kiện đã đổi sau khi KTV chuyển tiền</b><br>'
            '<small>2003031088 · Lõi khoáng EZ270T-2RV 1/4 ngang (XL) × 2: giá áp lúc tạo đơn 23/12 = 381.000 → gia88 đổi 26/12 00:00 = <b>395.000</b>. '
            'Đã chuyển 762.000 · cần 790.000 · <b>thiếu 28.000</b>.</small></div>'
            '<div>Tiền cần chuyển: <s>762.000</s> → <b>790.000</b> <span class="st toi">Chờ KTV chuyển bổ sung</span></div>'
            '<p class="lu">Lịch sử xử lý</p>'
            '<div class="dg"><span><b>Hệ thống</b> · 26/12 00:00<br><small>Đã sửa tổng tiền cần chuyển 762.000 → 790.000 — giá danh mục 2003031088 đổi 381.000 → 395.000. Đã báo KTV chuyển bổ sung 28.000.</small></span></div>'
            '<div class="dg"><span><b>Trần B (KTV)</b> · 23/12 15:10<br><small>KTV đã chuyển 762.000</small></span></div>'
            '</div><div class="pf"><span class="btn">Đóng</span></div></div></div></div></div>')

MB_KTV = ('<div class="mb"><div class="top"><span>Thông báo</span><span class="chip on">1 mới</span></div>'
          '<div style="padding:8px"><div class="dg"><span><b>🔔 Cần chuyển bổ sung 28.000</b><br><small>Phiếu PXK-minh-hoa: giá 2003031088 đổi 381.000 → 395.000 (26/12). '
          'Đã chuyển 762.000, cần 790.000.</small></span><span class="st toi">Chuyển</span></div>'
          '<div class="dg"><span><b>PXK-minh-hoa</b><br><small>Chờ KTV chuyển bổ sung · 790.000</small></span><span class="btn p">Chuyển bổ sung</span></div></div>'
          '<div class="ft"><span>Đơn của tôi</span><span class="on">Phiếu</span><span>Quỹ</span></div></div>')

# ---------- Bước 3: cảnh báo Kế toán ----------
BANG_KT = ('<table class="lon"><tr><th>Phiếu</th><th>KTV</th><th>Bước</th><th class="r">Tiền đã duyệt</th><th class="r">Theo giá mới</th><th>Cảnh báo</th></tr>'
           '<tr><td>PXK-minh-hoa-2</td><td>Lê C</td><td>Chờ Kế toán</td><td class="r">1.143.000</td><td class="r">1.185.000</td><td><span class="st toi">⚠ Giá LK đã đổi</span></td></tr>'
           '<tr><td>PXK-minh-hoa-3</td><td>Phạm D</td><td>Đang tạo phiếu (KT đã duyệt tiền)</td><td class="r">381.000</td><td class="r">395.000</td><td><span class="st toi">⚠ Giá LK đã đổi</span></td></tr>'
           '<tr><td>PXK-minh-hoa-4</td><td>Ngô E</td><td>Chờ Kế toán</td><td class="r">2.040.000</td><td class="r">—</td><td></td></tr></table>')

POP_KT = ('<div class="fs"><div class="pop" style="max-width:760px;margin:0 auto"><div class="ph"><b>⚠ Giá linh kiện này đã thay đổi — PXK-minh-hoa-2</b><span>×</span></div><div class="pb">'
          '<table class="lon"><tr><th>Đơn</th><th>Linh kiện</th><th>Giá áp lúc tạo</th><th>Giá mới</th><th class="r">SL</th><th class="r">Chênh</th></tr>'
          '<tr><td>DDH-minh-hoa</td><td>2003031088 · Lõi khoáng EZ270T-2RV…</td><td>381.000<br><small>ngày 22/12 · GS Nguyễn A tạo</small></td>'
          '<td><b>395.000</b><br><small>gia88 đổi ngày 26/12 00:00</small></td><td class="r">3</td><td class="r">+42.000</td></tr></table>'
          '<p class="lu">Phiếu đã được Kế toán duyệt tiền ⇒ <b>giữ giá cũ</b>, không tự đổi tiền, file MISA theo giá cũ. Cảnh báo chỉ để Kế toán biết khi chốt.</p></div>'
          '<div class="pf"><span class="btn">Đóng</span><span class="btn p">Đã xem</span></div></div></div>')

MK_B3 = ('<div class="mk">' + rail("Phiếu xuất") + menu_pxk("⚠ Giá LK đã đổi") + '<div class="main">'
         + hdr("Phiếu xuất kho", '<span class="chip on">⚠ Giá LK đã đổi ×</span><span class="lu">2 / 17 phiếu</span>')
         + BANG_KT + '</div></div>')

# ---------- Bước 4: màn lệch + đồng bộ tay ----------
BANG_LECH = ('<table class="lon"><tr><th>☐</th><th>Mã LK</th><th>Lệch</th><th>Danh mục (mới)</th><th>Đang lưu trên đơn (cũ)</th><th class="r">Đơn được đổi</th><th class="r">Phiếu đổi tiền</th><th class="r">Phiếu khoá</th><th class="r">Giữ nguyên</th></tr>'
             '<tr><td>☑</td><td>2003031088</td><td><span class="st dang">Tên</span></td><td><b>Lõi khoáng EZ270T-2RV 1/4 ngang (XL)</b></td><td>Lõi KAROFI Mineral Plus - Smart Connect</td><td class="r"><b>2</b></td><td class="r">0</td><td class="r">0</td><td class="r">19</td></tr>'
             '<tr><td>☑</td><td>LK-minh-hoa-A</td><td><span class="st toi">Giá</span></td><td><b>Giá NY 1.250.000</b></td><td>Giá NY 1.180.000</td><td class="r"><b>3</b></td><td class="r"><b>1</b></td><td class="r">1</td><td class="r">40</td></tr>'
             '<tr><td colspan="9" class="lu">… toàn hệ thống (số thật 25/12/2026): tên lệch 240 đơn + 13 ticket THB; giá lệch 5 đơn chưa vào phiếu, 0 phiếu mở</td></tr></table>')

MK_B4 = ('<div class="mk">' + rail("Bảng giá") + menu_bg("Đơn lệch danh mục") + '<div class="main">'
         + hdr("Bảng giá", '<span class="chip on">Lệch: Tên, Giá ×</span><span class="chip">Đổi từ: 01/12/2026 ▾</span><span class="lu">2 / 41 mã</span><span class="btn">Excel</span>')
         + BANG_LECH + '<div class="bar"><span class="lu">Đã chọn 2 mã · 5 đơn · 1 phiếu đổi tiền · 1 phiếu khoá (chỉ cảnh báo)</span><span class="btn p">Đồng bộ 5 đơn</span></div></div></div>')

MB_B4 = ('<div class="mb"><div class="top"><span>Đơn lệch danh mục</span><span class="chip">2 mã</span></div>'
         '<div style="padding:8px"><div class="dg"><span><b>2003031088</b> · Tên<br><small>Mới: Lõi khoáng EZ270T-2RV 1/4 ngang (XL)<br>Cũ: Lõi KAROFI Mineral Plus…</small></span><span class="st dang">2 đơn</span></div>'
         '<div class="dg"><span><b>LK-minh-hoa-A</b> · Giá<br><small>1.180.000 → 1.250.000 · 1 phiếu đổi tiền · 1 phiếu khoá</small></span><span class="st toi">3 đơn</span></div></div>'
         '<div class="ft"><span class="btn p" style="width:100%;text-align:center">Đồng bộ 5 đơn</span></div></div>')

# ---------- Mục thêm ----------
PHAM_VI = ('<div class="bang"><table><tr><th>Đơn đang ở</th><th class="r">Lệch tên</th><th>Tên</th><th class="r">Lệch giá</th><th>Giá</th></tr>'
           '<tr><td>Chưa vào phiếu: Chờ hàng · Chờ kho xác nhận (trả hàng) · Chờ thanh toán · TN đã duyệt chờ gom phiếu</td>'
           '<td class="r">71</td><td><span class="st da">Đổi</span></td><td class="r">5</td><td><span class="st da">Đổi</span></td></tr>'
           '<tr><td>Phiếu <b>Đang tạo phiếu</b> — KTV chưa chuyển tiền</td>'
           '<td class="r" rowspan="4">169</td><td rowspan="4"><span class="st da">Đổi</span></td><td class="r" rowspan="3">0</td><td><span class="st da">Đổi + tính lại tiền</span></td></tr>'
           '<tr><td>Phiếu <b>Đang tạo phiếu</b> — KTV đã chuyển, Kế toán chưa duyệt</td><td><span class="st toi">Đổi + tính lại; tăng ⇒ báo KTV chuyển bổ sung (ý 2)</span></td></tr>'
           '<tr><td>Phiếu <b>Đang tạo phiếu</b> — <b>Kế toán đã duyệt tiền</b> (khoá)</td><td><span class="st chua">Không đổi · cảnh báo Kế toán (ý 1)</span></td></tr>'
           '<tr><td>Phiếu <b>Chờ Kế toán</b> · <b>Chờ Kế toán duyệt mềm</b> (đã khoá tiền)</td><td class="r">0</td><td><span class="st chua">Không đổi · cảnh báo Kế toán (ý 1)</span></td></tr>'
           '<tr><td>Phiếu <b>Đã chốt xong đơn xuất</b> (Kế toán đã chốt)</td><td class="r">6</td><td><span class="st chua">Không đổi (ý 3)</span></td><td class="r">0</td><td><span class="st chua">Không đổi (ý 3)</span></td></tr>'
           '<tr><td>Phiếu <b>Đang gửi KTV</b> trở đi (đã xuất); đơn Đã huỷ / Từ chối</td><td class="r">6.566</td><td><span class="st chua">Không đổi (ý 3)</span></td><td class="r">186</td><td><span class="st chua">Không đổi (ý 3)</span></td></tr>'
           '<tr><td>Đơn có <b>giá chốt tay</b> (TN / Kế toán nhập)</td><td class="r">—</td><td>theo dòng trên</td><td class="r">—</td><td><span class="st chua">Không đổi</span></td></tr>'
           '<tr><td>Đơn đồng bộ từ app Sửa chữa (khoá)</td><td class="r">7</td><td><span class="st chua">Không đổi</span></td><td class="r">—</td><td><span class="st chua">Không đổi</span></td></tr>'
           '<tr><td>Ticket <b>thiếu hàng bảo hành (THB)</b> đang mở</td><td class="r">13</td><td><span class="st da">Đổi (đã chốt)</span></td><td class="r">—</td><td>THB không có tiền</td></tr>'
           '</table></div><p class="phu">Lệch giá = giá chụp trên đơn (<code>gia_de_xuat</code>) khác giá NY danh mục hiện tại. Phạm vi đổi tên = <b>240 đơn + 13 ticket THB</b> '
           '(bản 2 là 246 — nay bỏ 6 đơn phiếu Đã chốt xong đơn xuất theo ý 3). Giá: hôm nay chỉ <b>5 đơn</b> chưa vào phiếu, chưa phiếu mở nào bị ảnh hưởng.</p>')

GIA_O_DAU = ('<div class="bang"><table><tr><th>Giá</th><th>Hiện nay</th><th>Sau khi làm</th></tr>'
             '<tr><td>Giá dùng tính <b>tiền cần chuyển</b></td><td>Giá danh mục hiện tại mỗi lần tính; giá chụp trên đơn chỉ là dự phòng</td>'
             '<td>Đơn chưa khoá: giá danh mục mới. Phiếu <b>đã khoá tiền</b> trở đi: <b>đơn giá lưu lúc Kế toán duyệt tiền</b>, không bao giờ đổi (ý 1, ý 3)</td></tr>'
             '<tr><td><b>Tiền cần chuyển</b> đã lưu trên phiếu</td><td>Chỉ tính lại khi có thao tác ⇒ giá đổi đêm qua, tiền nhảy lúc thao tác sau</td>'
             '<td>Tính lại <b>ngay lúc giá đổi</b> (phiếu chưa khoá), log lý do trên phiếu, báo KTV</td></tr>'
             '<tr><td>File MISA mẫu Bán hàng</td><td>Tính theo giá danh mục lúc tải file — kể cả phiếu đã chốt</td><td>Phiếu đã khoá / đã chốt: theo đơn giá đã lưu, khớp tiền KTV đã chuyển</td></tr>'
             '<tr><td>Mốc chiết khấu theo tổng ngày (200k / 500k)</td><td>Tính theo giá danh mục</td><td>Giá đổi ⇒ tính lại các phiếu chưa khoá của KTV theo luật hiện có</td></tr>'
             '<tr><td>Lịch sử đổi giá của mã</td><td>Gia88 đổi giá <b>không ghi</b> lịch sử (chỉ tên)</td><td>Ghi “Đổi giá (gia88)” giá cũ → mới + thời điểm — nguồn cho cảnh báo Kế toán “ngày bb giá đổi thành xxx”</td></tr>'
             '</table></div>')

HIEN_THI = ('<div class="bang"><table><tr><th>Nơi hiện tên</th><th>Hiện đang lấy</th><th>Sau khi làm</th></tr>'
            '<tr><td>Danh sách đơn, chi tiết đơn, phiếu xuất kho, việc cần làm, tin báo KTV</td><td>Tên lưu trên đơn (cũ)</td><td>Đơn chưa chốt: tên mới</td></tr>'
            '<tr><td>File MISA Kế toán tải ở phiếu</td><td>Tên trên đơn, trống mới lấy danh mục</td><td>Phiếu chưa chốt: tên mới</td></tr>'
            '<tr><td>Đẩy ticket thiếu hàng sang EO Mua hàng</td><td>Tên trên đơn</td><td>Ticket lên EO sau khi đồng bộ: tên mới; EO đã tạo trước giữ nguyên bên EO</td></tr>'
            '<tr><td>API đối tác (DVBH, Sửa chữa)</td><td>Đã ưu tiên tên danh mục</td><td>Không đổi</td></tr>'
            '</table></div>')

BRD = {
    "ten": "Đồng bộ tên và giá linh kiện cho đơn chưa xử lý xong",
    "ban": 5, "ngay": "26/12/2026", "lan": "đầy đủ", "ma_may": "TDH-065",
    "thay": "Thay bản 4", "trang_thai": "Đã làm rõ bối cảnh theo góp ý Giám đốc · Chờ duyệt",
    "phu": "App Đặt mua linh kiện. Khi tên hoặc giá linh kiện trên danh mục đổi, đơn <b>chưa xử lý xong</b> được cập nhật theo; đơn <b>đã chốt, đã xuất thì giữ nguyên</b>.",
    "hien_trang": [
        "<b>Vì sao có lúc tên linh kiện thay đổi?</b> Có 2 trường hợp:"
        "<br>① <b>Giám sát tạo linh kiện mới để đặt trước</b>, khi hệ thống chưa có hàng này. Tên lúc đó là tên tạm. Khi hàng về kho hoặc đối tác phản hồi, Mua hàng đổi sang tên, mã chuẩn. "
        "Ví dụ 17/12: “Mặt kính đỉnh tủ” thành “CK - Mặt kính đỉnh tủ mã SPH0340300200”. Từ 01/10 có 225 mã tạo như vậy (221 do Giám sát), <b>77 mã sau đó đổi tên hoặc đổi mã</b>."
        "<br>② <b>Đối tác đổi tên trên bảng giá</b> của mã đang dùng. App lấy bảng giá mỗi đêm nên danh mục có tên mới.",
        "<b>Vì sao đơn vẫn mang tên cũ?</b> Lúc đặt, app chép tên linh kiện vào đơn và giữ cố định. Trường hợp ① app đã tự sửa tên trên đơn; <b>trường hợp ② chưa sửa</b>, đó là phần đề xuất này bổ sung.",
        "<b>Ví dụ thật, cùng một mã 2003030526:</b>"
        "<div class=\"bang\" style=\"margin:6px 0\"><table><tr><th>Đơn</th><th>Ngày đặt</th><th>Tên hiện trên đơn</th></tr>"
        "<tr><td>DDH-012884</td><td>24/12/2026</td><td>Bộ lõi chức năng KAROFI Smax HP 6.2 <span class=\"st toi\">tên cũ</span></td></tr>"
        "<tr><td>DDH-013082</td><td>25/12/2026</td><td>Bộ lõi Karofi Smax HP 6.2-PPN v2 <span class=\"st da\">tên mới</span></td></tr></table></div>"
        "Hai đơn cách nhau 1 ngày, cùng một món hàng, nhưng nhìn như hai món khác nhau.",
        "<b>Không sửa có sao không?</b> Đơn vẫn chạy được, vì mã linh kiện vẫn đúng. Nhưng Kho, Kế toán, KTV thấy hai tên cho cùng một món; file nhập MISA và phiếu gửi Mua hàng cũng mang tên cũ, "
        "phải dò lại theo mã. Vì vậy <b>nên sửa để các hệ thống khớp nhau</b>, không phải việc gấp.",
        "<b>Bao nhiêu đơn?</b> Sáng 26/12 còn <b>84 đơn (31 mã)</b> chưa chốt đang mang tên cũ, tất cả thuộc trường hợp ②. Ngày 25/12 là 240 đơn; phần lớn đã được Kế toán chốt với tên cũ. "
        "Các bảng bên dưới dùng số ngày 25/12.",
        "<b>Giá cũng bị tương tự:</b> đối tác đổi giá thì tiền trên phiếu chưa đổi ngay, chỉ nhảy khi có người thao tác lần sau, nên KTV và Kế toán dễ thấy hai số tiền khác nhau. Hiện ít gặp: 5 đơn chưa vào phiếu (25/12).",
    ],
    "khung_chung": "<b>Khung chung:</b> nguồn tên, giá duy nhất = <b>danh mục linh kiện</b> (Bảng giá, theo gia88).<br>"
                   "<b>Tên</b> đổi cho đơn <b>chưa chốt</b>: chưa huỷ / từ chối và (chưa vào phiếu, hoặc phiếu Đang tạo phiếu · Chờ Kế toán · Chờ Kế toán duyệt mềm).<br>"
                   "<b>Giá</b>: chưa vào phiếu + phiếu Đang tạo phiếu <b>chưa Kế toán duyệt tiền</b> ⇒ đổi, tính lại tiền ngay. KTV đã chuyển mà tiền tăng ⇒ phiếu về “Chờ KTV chuyển bổ sung”, "
                   "đẩy thông báo KTV, ghi rõ trên phiếu. Phiếu <b>Kế toán đã duyệt tiền</b> ⇒ <b>không tự đổi</b>, hiện cảnh báo “Giá linh kiện này đã thay đổi” cho Kế toán. "
                   "Đơn có giá chốt tay giữ giá chốt.<br>"
                   "<b>Đã chốt (Đã chốt xong đơn xuất), đã xuất (Đang gửi KTV trở đi): không đổi tên, không đổi giá</b> — kể cả file MISA tải lại.<br>"
                   "Không đổi mã, số lượng, trạng thái đơn; đơn đồng bộ từ app Sửa chữa không đổi. Mỗi lần đồng bộ ghi 1 dòng <b>Lịch sử mã</b>.",
    "cot_buoc": ["#", "Bước", "Ai", "Ở đâu", "Khi nào", "Kết quả"],
    "buoc": [
        {"so": 1, "ten": "Tự đồng bộ khi tên / giá danh mục đổi", "mo_ta": "cùng lượt đổi danh mục, đơn trong phạm vi lấy tên, giá mới",
         "ai": "<b>Hệ thống</b> (gia88 đêm 0h · Mua hàng xác nhận mã)", "o_dau_ngan": "Chạy nền", "han": "ngay lúc danh mục đổi",
         "o_dau": "Chạy nền — xem ở <kbd>Bảng giá</kbd> › bấm mã › <kbd>Lịch sử mã</kbd>",
         "khi_nao": "Mỗi khi tên hoặc giá NY / giá KTV / giá dự phòng trên danh mục đổi",
         "trang_thai": "Đơn trong phạm vi khớp danh mục", "app_ghi": "Tên, giá trên đơn; tiền phiếu chưa khoá; Lịch sử mã (cả đổi giá)",
         "thao_tac": ["Không ai bấm. Đêm 0h gia88 đổi tên mã 2003031088 ⇒ cùng lượt app sửa tên <b>2 đơn chưa chốt</b>; 19 đơn đã xong giữ tên cũ.",
                      "Gia88 đổi <b>giá</b> ⇒ app ghi “Đổi giá (gia88)” vào Lịch sử mã, cập nhật giá chụp trên đơn chưa khoá tiền, tính lại tiền + mốc chiết khấu các phiếu chưa khoá.",
                      "Phiếu KTV đã chuyển mà thiếu tiền ⇒ bước 2. Phiếu Kế toán đã duyệt tiền ⇒ giữ giá, sinh cảnh báo bước 3.",
                      "Mua hàng xác nhận / cập nhật tên mã “Chờ xét duyệt” ⇒ cũng chỉ sửa đơn chưa chốt (thu hẹp từ “mọi đơn” — theo ý 3)."],
         "ghi_lai": ["<code>dat_don_hang.ten_lk_snapshot</code> (đơn chưa chốt), <code>thieu_hang_bh.ten_lk</code> (ticket mở) = tên mới.",
                     "<code>dat_don_hang.gia_de_xuat</code> = giá mới (đơn chưa khoá tiền); <code>phieu_xuat_kho.so_tien_can_chuyen</code> tính lại bằng hàm tính tiền hiện có.",
                     "<code>linh_kien_log</code>: “Đổi giá (gia88)” (mới — thêm cột giá cũ / mới), “Đồng bộ tên đơn”, “Đồng bộ giá đơn” — số đơn, số phiếu đổi tiền, số phiếu khoá.",
                     "Lúc Kế toán duyệt tiền: lưu <b>đơn giá đã tính</b> cho từng đơn của phiếu (cột mới) ⇒ phiếu đã khoá / đã chốt luôn tính theo giá này (ý 1, ý 3)."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 1 — máy tính (Lịch sử mã)", "html": MK_B1,
              "chu_thich": "2 dòng đầu là thật (mã 2003031088 đêm 25/12/2026); 2 dòng giá là minh hoạ — giá mã này hôm nay không đổi."},
         ]},
        {"so": 2, "ten": "KTV chuyển bổ sung khi giá tăng", "mo_ta": "phiếu KTV đã chuyển tiền, Kế toán chưa duyệt, giá tăng",
         "ai": "<b>KTV</b> (Hệ thống báo)", "o_dau_ngan": "Thông báo + Phiếu xuất", "han": "trước khi Kế toán duyệt tiền",
         "o_dau": "Thông báo đẩy về điện thoại + chuông trên app ⇒ <kbd>Phiếu xuất</kbd> › phiếu › <kbd>Chuyển bổ sung</kbd>",
         "khi_nao": "Ngay sau khi giá đổi làm tiền cần chuyển của phiếu vượt số KTV đã chuyển",
         "trang_thai": "Chờ KTV chuyển bổ sung ⇒ KTV đã chuyển", "app_ghi": "Ô cảnh báo + log trên phiếu; thông báo KTV",
         "thao_tac": ["Hệ thống tính lại: đã chuyển 762.000, giá mới cần 790.000 ⇒ phiếu về <b>Chờ KTV chuyển</b>, ghi ô cảnh báo “Cần chuyển bổ sung 28.000 — giá linh kiện đã đổi” "
                      "(mã, tên, giá cũ → mới, ngày đổi, SL).",
                      "KTV nhận thông báo đẩy “Cần chuyển bổ sung 28.000 — PXK…: giá 2003031088 đổi 381.000 → 395.000 (26/12)”.",
                      "KTV mở phiếu ⇒ <kbd>Chuyển bổ sung</kbd> (từ quỹ hoặc chuyển khoản, như luồng chuyển tiền hiện có) ⇒ phiếu lên lại “KTV đã chuyển” ⇒ Kế toán duyệt.",
                      "Giá <b>giảm</b> ⇒ phần thừa hoàn về quỹ KTV theo luật hiện có, vẫn báo KTV + ghi trên phiếu (đã chốt)."],
         "ghi_lai": ["Log phiếu: “Đã sửa tổng tiền cần chuyển 762.000 → 790.000 — giá danh mục 2003031088 đổi 381.000 → 395.000. Đã báo KTV chuyển bổ sung 28.000.”",
                     "Thông báo trong app + Web Push (cơ chế đang dùng) cho KTV nhận hàng của phiếu."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 2 — máy tính (phiếu ghi rõ vấn đề)", "html": PXK_BS,
              "chu_thich": "Ô cảnh báo đầu phiếu nói rõ vì sao thiếu tiền; log ghi người = Hệ thống. Số liệu minh hoạ."},
             {"tieu_de": "Màn hình bước 2 — điện thoại KTV", "html": MB_KTV,
              "chu_thich": "Thông báo đẩy + nút Chuyển bổ sung trên phiếu."},
         ]},
        {"so": 3, "ten": "Cảnh báo Kế toán — phiếu đã khoá", "mo_ta": "giữ giá cũ, nhắc Kế toán giá linh kiện đã đổi",
         "ai": "<b>Kế toán</b> (Admin xem)", "o_dau_ngan": "Phiếu xuất › ⚠ Giá LK đã đổi", "han": "trước / khi chốt MISA",
         "o_dau": "<kbd>Phiếu xuất</kbd> › menu <kbd>⚠ Giá LK đã đổi</kbd> (có số đếm) + nhãn ⚠ trên dòng phiếu + việc cần làm của Kế toán",
         "khi_nao": "Giá danh mục đổi khi phiếu đã được Kế toán duyệt tiền nhưng chưa chốt xong đơn xuất",
         "trang_thai": "Kế toán đã xem", "app_ghi": "Cảnh báo theo phiếu × đơn; người + giờ bấm Đã xem",
         "thao_tac": ["Phiếu đã khoá ⇒ <b>không tự đổi tiền</b>; dòng phiếu hiện nhãn <kbd>⚠ Giá LK đã đổi</kbd>, menu có số đếm.",
                      "Kế toán bấm nhãn ⇒ popup “Giá linh kiện này đã thay đổi”: từng đơn — <b>giá áp ngày aa, do (GS / người tạo đơn) bbb tạo = 381.000 ⇒ ngày bb gia88 đổi thành 395.000</b>, SL, chênh lệch.",
                      "Kế toán chốt MISA như bình thường theo giá đã duyệt (file MISA theo giá cũ). Bấm <kbd>Đã xem</kbd> ⇒ ẩn nhãn (vẫn xem lại được ở Lịch sử phiếu).",
                      "Kế toán <b>không</b> có nút áp giá mới (đã chốt) — phiếu đã khoá giữ giá đã duyệt tới khi xuất."],
         "ghi_lai": ["Bảng cảnh báo mới (migration): phiếu, đơn, mã, giá áp + ngày tạo đơn + người tạo, giá mới + ngày đổi, người / giờ Đã xem.",
                     "Phiếu chốt xong / huỷ ⇒ cảnh báo tự đóng. Phiếu đã chốt / đã xuất không sinh cảnh báo mới (ý 3)."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 3 — máy tính (danh sách)", "html": MK_B3,
              "chu_thich": "Lọc nhanh các phiếu có cảnh báo; cột “Theo giá mới” chỉ để tham khảo, tiền thật giữ theo cột “Tiền đã duyệt”."},
             {"tieu_de": "Popup chi tiết — máy tính", "html": POP_KT,
              "chu_thich": "Đúng mẫu chủ hệ thống yêu cầu: giá áp ngày aa do bbb tạo ⇒ ngày bb giá đổi thành xxx. Tên người minh hoạ."},
         ]},
        {"so": 4, "ten": "Màn “Đơn lệch danh mục” + đồng bộ tay", "mo_ta": "xem mã nào còn đơn mang tên / giá cũ, bấm đồng bộ",
         "ai": "<b>Mua hàng · Admin</b> (Kế toán, Kho xem)", "o_dau_ngan": "Bảng giá › Đơn lệch danh mục", "han": "khi cần / sau sự cố",
         "o_dau": "<kbd>Bảng giá</kbd> › menu <kbd>Đơn lệch danh mục</kbd>",
         "khi_nao": "Kiểm tra định kỳ; khi người dùng báo lệch; chạy bù lần đầu (bước 5)",
         "trang_thai": "Đã đồng bộ mã đã chọn", "app_ghi": "Như bước 1–3, người = tài khoản bấm",
         "thao_tac": ["Mở <kbd>Bảng giá</kbd> › <kbd>Đơn lệch danh mục</kbd>: mỗi dòng 1 mã — loại lệch, mới · cũ, đơn được đổi, phiếu đổi tiền, phiếu khoá (chỉ cảnh báo), giữ nguyên.",
                      "Lọc chọn nhiều <kbd>Lệch: Tên, Giá</kbd>; lọc / sắp xếp trên tiêu đề cột kiểu Excel.",
                      "Tick mã ⇒ thanh đáy <kbd>Đồng bộ N đơn</kbd> ⇒ popup nêu rõ phiếu nào đổi tiền, KTV nào phải chuyển bổ sung, phiếu nào chỉ cảnh báo Kế toán ⇒ xác nhận."],
         "ghi_lai": ["Như bước 1–3. Chạy lại lần 2 không đổi gì (0 đơn)."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 4 — máy tính", "html": MK_B4,
              "chu_thich": "Dòng đầu số thật mã 2003031088, dòng 2 minh hoạ."},
             {"tieu_de": "Màn hình bước 4 — điện thoại", "html": MB_B4, "chu_thich": "Mỗi mã 1 thẻ, nút đồng bộ ghim đáy."},
         ]},
        {"so": 5, "ten": "Chạy bù dữ liệu hiện có", "mo_ta": "1 lần sau triển khai: 240 đơn + 13 ticket (tên), 5 đơn (giá)",
         "ai": "<b>Admin</b> (Chuyên gia AI chạy cùng)", "o_dau_ngan": "Bảng giá › Đơn lệch danh mục", "han": "ngay sau khi triển khai",
         "o_dau": "<kbd>Bảng giá</kbd> › <kbd>Đơn lệch danh mục</kbd> › <kbd>Chọn tất cả</kbd>",
         "khi_nao": "1 lần, ngay sau bản triển khai",
         "trang_thai": "0 đơn trong phạm vi còn lệch", "app_ghi": "Lịch sử mã + báo cáo số đơn, số phiếu",
         "thao_tac": ["Tải <kbd>Excel</kbd> danh sách lệch (bằng chứng trước / sau).",
                      "<kbd>Chọn tất cả</kbd> ⇒ <kbd>Đồng bộ</kbd>. Hôm nay dự kiến 0 phiếu đổi tiền, 0 cảnh báo Kế toán (5 đơn lệch giá đều chưa vào phiếu).",
                      "Kiểm: 2 đơn mã 2003031088 ra tên mới; 6 đơn phiếu Đã chốt xong đơn xuất giữ tên cũ. Báo chủ hệ thống số đơn, ticket, mã."],
         "ghi_lai": ["Không đụng đơn đã chốt / đã xuất, phiếu đã khoá tiền (giá), đơn Sửa chữa."]},
    ],
    "muc_them": [
        {"tieu_de": "Phạm vi trạng thái — tên / giá đổi hay không (số thật 25/12/2026)", "html": PHAM_VI},
        {"tieu_de": "Giá lấy từ đâu — hiện nay và sau khi làm", "html": GIA_O_DAU},
        {"tieu_de": "Tên mới hiện ở đâu", "html": HIEN_THI},
    ],
    "phan_quyen": {"tieu_de": "Phân quyền", "cot": ["Vai", "Làm gì", "Quyền đặc biệt", "Cài thế nào"],
                   "dong": [["<b>Kế toán</b>", "Xem cảnh báo giá đổi ở phiếu đã khoá, bấm Đã xem; xem màn lệch", "Không có nút áp giá mới (đã chốt)", "Theo quyền Kế toán hiện có"],
                            ["<b>KTV</b>", "Nhận thông báo, chuyển bổ sung / nhận hoàn quỹ", "—", "Không đổi"],
                            ["<b>Mua hàng · Admin</b>", "Xem màn lệch, bấm đồng bộ", "Đồng bộ nhiều mã cùng lúc", "Theo quyền quản lý danh mục hiện có"],
                            ["Kho · TN · Giám sát · View", "Thấy tên, giá mới trên đơn được xem", "—", "Không đổi"],
                            ["Hệ thống", "Tự đồng bộ, tính lại tiền, sinh cảnh báo, gửi thông báo", "—", "Chạy cùng lượt gia88 / xác nhận mã"]]},
    "anh_huong": [
        ("Không thay đổi", "Đơn / phiếu đã chốt, đã xuất (tên, giá, file MISA); tiền phiếu Kế toán đã duyệt; giá chốt tay; đơn Sửa chữa; mã, SL, trạng thái đơn; "
                           "công thức chiết khấu / tiền cần chuyển; cách gia88 đổi danh mục."),
        ("Tiền · quỹ KTV", "Phiếu chưa khoá tính lại ngay khi giá đổi: tăng ⇒ KTV chuyển bổ sung (có thông báo, ghi rõ trên phiếu); giảm ⇒ hoàn quỹ theo luật hiện có, báo KTV, ghi trên phiếu."),
        ("Cơ sở dữ liệu", "Migration: cột đơn giá đã chốt lúc Kế toán duyệt tiền; cột giá cũ / mới cho Lịch sử mã; bảng cảnh báo giá cho Kế toán."),
        ("Hệ thống liên quan", "File MISA (tên mới cho phiếu chưa chốt; giá theo đơn giá đã lưu cho phiếu đã khoá). EO Mua hàng / khovan: bản tin sau đồng bộ mang tên mới, bản cũ không sửa bên kia."),
        ("Chi phí", "Không phát sinh chi phí dịch vụ ngoài; 1 người làm (Chuyên gia AI)."),
        ("Thời gian", "~2,5 ngày làm việc sau khi duyệt: 0,5 tên · 0,75 giá + tính lại tiền + chuyển bổ sung · 0,5 lưu đơn giá đã chốt + cảnh báo Kế toán · 0,25 màn lệch · 0,5 kiểm thử, triển khai, tài liệu."),
        ("Cách kiểm", "Máy local: đổi tên mã ⇒ đơn chưa chốt đổi, 6 đơn Đã chốt xong đơn xuất giữ · đổi giá ⇒ phiếu KTV chưa chuyển tính lại; phiếu KTV đã chuyển thiếu tiền về "
                      "Chờ KTV chuyển + ô cảnh báo + thông báo KTV; phiếu Kế toán đã duyệt giữ tiền + nhãn ⚠ + popup đúng ngày / người / giá; phiếu đã chốt không đổi, file MISA tải lại "
                      "giữ giá · chạy lại lần 2 = 0 đơn · điện thoại 375px không tràn ngang."),
    ],
    "da_chot": {"ngay": "25/12/2026", "y": [
        "<b>Ý 1 — Phiếu đã khoá</b> (Kế toán đã duyệt tiền): <b>không tự đổi giá</b>; hiện cảnh báo nhắc Kế toán “Giá linh kiện này đã thay đổi”, bấm xem chi tiết: "
        "giá áp ngày aa do GS bbb tạo là 100 ⇒ ngày bb giá bị đổi thành xxx (bước 3). <i>Thay câu 7 bản 2.</i>",
        "<b>Ý 2 — KTV đã chuyển tiền, giá tăng</b>: tính lại, <b>đẩy thông báo bắt KTV chuyển bổ sung</b>, ghi rõ vấn đề trong phiếu (bước 2). <i>Thay câu 8 bản 2 (chọn A).</i>",
        "<b>Ý 3 — Đã chốt, đã xuất thì không thay đổi.</b> Em áp cho cả tên và giá: tên chỉ đổi tới trước khi Kế toán chốt (240 đơn, câu 1 bản 2 = A); "
        "Đang gửi KTV không đổi (câu 6); 3 nhánh mã “Chờ xét duyệt” thu hẹp, không sửa đơn đã chốt / đã xuất nữa (câu 5); giá phiếu đã chốt giữ nguyên kể cả file MISA tải lại "
        "— lưu đơn giá lúc khoá tiền (câu 9 = B).",
        "<b>Mức ưu tiên</b> (26/12/2026): không sửa đơn vẫn chạy được; ưu tiên sửa để tên khớp giữa các hệ thống.",
        "<b>Cách chạy</b>: <b>tự động + nút tay</b> — danh mục đổi thì tự sửa đơn trong phạm vi (bước 1); màn “Đơn lệch danh mục” để kiểm tra và chạy bù (bước 4–5).",
        "<b>Kế toán chỉ xem cảnh báo + bấm Đã xem</b>, không có nút “Áp giá mới” cho phiếu đã khoá — giữ đúng ý 1 “không tự động đổi nếu phiếu đã khoá”.",
        "<b>Ticket thiếu hàng bảo hành (THB) đang mở</b> đổi tên theo danh mục (13 ticket hôm nay); ticket đã đóng giữ nguyên.",
        "<b>Giá giảm khi KTV đã chuyển tiền</b> (Kế toán chưa duyệt): hoàn phần thừa về quỹ KTV theo luật hiện có, ghi rõ trên phiếu, báo KTV.",
    ]},
    "ban_cu": ['<a href="dong-bo-ten-lk-v1.html">bản 1 (chỉ tên)</a>', '<a href="dong-bo-ten-lk-v2.html">bản 2 (thêm giá, 9 câu chốt)</a>', '<a href="dong-bo-ten-lk-v3.html">bản 3 (3 ý đã chốt, còn 4 câu)</a>', '<a href="dong-bo-ten-lk-v4.html">bản 4 (chốt đủ, bối cảnh chưa rõ)</a>'],
}
