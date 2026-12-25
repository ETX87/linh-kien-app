# BRD "Đồng bộ tên và giá linh kiện cho đơn chưa xử lý xong" — dựng: python ~/.claude/mau-BRD/dung_brd.py thiet-ke/dong-bo-ten-lk.spec.py thiet-ke/dong-bo-ten-lk.html
# Bản 2 (25/12/2026): thêm cập nhật giá theo yêu cầu chủ hệ thống "thêm cả việc cập nhật giá". Bản 1 (chỉ tên): dong-bo-ten-lk-v1.html.
# Số liệu thật lấy CHỈ ĐỌC từ D1 production ngày 25/12/2026 (không có thông tin cá nhân).

RAIL = ('<div class="rail" style="background:linear-gradient(#0a84ff,#0050b3)"><div class="lg"></div>'
        '<div class="it">Đơn hàng</div><div class="it">Phiếu xuất</div><div class="it on">Bảng giá</div><div class="it">Cài đặt</div></div>')


def menu(on):
    m = lambda t: f'<div class="m sub{" on" if t == on else ""}">{t}</div>'
    return ('<div class="menu2"><h4>Bảng giá</h4><div class="mo-ta">Danh mục linh kiện (tên, giá theo gia88)</div><div class="nh">Danh mục</div>'
            + m("Tất cả linh kiện") + m("Chờ xét duyệt mã") + m("Nhóm thay thế") + '<div class="nh">Đồng bộ</div>' + m("Đơn lệch danh mục") + '</div>')


def hdr(loc):
    return f'<div class="hdr"><h2>Bảng giá</h2><div>{loc}</div></div>'


# ---------- Bước 1: lịch sử mã ghi lần tự đồng bộ ----------
LOG_MA = ('<table class="lon"><tr><th>Thời gian</th><th>Hành động</th><th>Cũ → mới</th><th class="r">Số đơn</th><th class="r">Phiếu đổi tiền</th><th>Người</th></tr>'
          '<tr><td>25/12/2026 00:00</td><td><span class="st dang">Đổi tên (gia88)</span></td><td>Lõi KAROFI Mineral Plus - Smart Connect → <b>Lõi khoáng EZ270T-2RV 1/4 ngang (XL)</b></td><td class="r">—</td><td class="r">—</td><td>Hệ thống</td></tr>'
          '<tr><td>25/12/2026 00:00</td><td><span class="st da">Đồng bộ tên đơn</span></td><td>áp tên mới cho đơn chưa xong</td><td class="r"><b>2</b></td><td class="r">—</td><td>Hệ thống</td></tr>'
          '<tr><td>(minh hoạ) 00:00</td><td><span class="st dang">Đổi giá (gia88)</span></td><td>Giá NY 381.000 → <b>395.000</b></td><td class="r">—</td><td class="r">—</td><td>Hệ thống</td></tr>'
          '<tr><td>(minh hoạ) 00:00</td><td><span class="st da">Đồng bộ giá đơn</span></td><td>áp giá mới cho đơn chưa khoá tiền</td><td class="r"><b>2</b></td><td class="r"><b>1</b></td><td>Hệ thống</td></tr></table>')

MK_B1 = ('<div class="mk">' + RAIL + menu("Tất cả linh kiện") + '<div class="main">'
         + hdr('<span class="chip on">🔍 2003031088 ×</span>')
         + '<div class="fs"><div class="pop" style="max-width:680px;margin:0 auto"><div class="ph"><b>2003031088 · Lõi khoáng EZ270T-2RV 1/4 ngang (XL)</b><span>×</span></div>'
           '<div class="pb"><p class="lu">Lịch sử mã</p>' + LOG_MA
         + '<p class="lu">Đơn đã xong giữ tên + giá cũ. Đơn đã khoá tiền (KTV đã chuyển / Kế toán đã duyệt tiền) giữ giá cũ.</p></div>'
           '<div class="pf"><span class="btn">Đóng</span></div></div></div></div></div>')

PXK_LOG = ('<div class="fs"><div class="pop" style="max-width:520px;margin:0 auto"><div class="ph"><b>Phiếu PXK-minh-hoa · Đang tạo phiếu</b><span>×</span></div><div class="pb">'
           '<div>Tiền cần chuyển: <s>762.000</s> → <b>790.000</b> <span class="st toi">Chờ KTV chuyển</span></div>'
           '<p class="lu">Lịch sử xử lý</p>'
           '<div class="dg"><span><b>Hệ thống</b> · 00:00<br><small>Đã sửa tổng tiền cần chuyển 762.000 → 790.000 — giá danh mục 2003031088 đổi 381.000 → 395.000</small></span></div>'
           '</div><div class="pf"><span class="btn">Đóng</span></div></div></div>')

# ---------- Bước 2: màn "Đơn lệch danh mục" + nút đồng bộ ----------
BANG_LECH = ('<table class="lon"><tr><th>☐</th><th>Mã LK</th><th>Lệch</th><th>Danh mục (mới)</th><th>Đang lưu trên đơn (cũ)</th><th class="r">Đơn được đổi</th><th class="r">Phiếu đổi tiền</th><th class="r">Đơn giữ nguyên</th></tr>'
             '<tr><td>☑</td><td>2003031088</td><td><span class="st dang">Tên</span></td><td><b>Lõi khoáng EZ270T-2RV 1/4 ngang (XL)</b></td><td>Lõi KAROFI Mineral Plus - Smart Connect</td><td class="r"><b>2</b></td><td class="r">0</td><td class="r">19</td></tr>'
             '<tr><td>☑</td><td>LK-minh-hoa-A</td><td><span class="st toi">Giá</span></td><td><b>Giá NY 1.250.000</b></td><td>Giá NY 1.180.000</td><td class="r"><b>3</b></td><td class="r"><b>1</b></td><td class="r">40</td></tr>'
             '<tr><td>☐</td><td>LK-minh-hoa-B</td><td><span class="st dang">Tên</span> <span class="st toi">Giá</span></td><td><b>Van điện từ 1/4 - 24V · 95.000</b></td><td>Van từ 24V · 90.000</td><td class="r"><b>2</b></td><td class="r">0</td><td class="r">97</td></tr>'
             '<tr><td colspan="8" class="lu">… toàn hệ thống (số thật 25/12/2026): tên lệch 246 đơn + 13 ticket THB; giá lệch 5 đơn chưa vào phiếu, 0 phiếu Đang tạo phiếu</td></tr></table>')

BAR = '<div class="bar"><span class="lu">Đã chọn 2 mã · 5 đơn · 1 phiếu đổi tiền</span><span class="btn p">Đồng bộ 5 đơn</span></div>'

MK_B2 = ('<div class="mk">' + RAIL + menu("Đơn lệch danh mục") + '<div class="main">'
         + hdr('<span class="chip on">Lệch: Tên, Giá ×</span><span class="chip">Đổi từ: 01/12/2026 ▾</span><span class="lu">3 / 41 mã</span><span class="btn">Excel</span>')
         + BANG_LECH + BAR + '</div></div>')

POP_XAC_NHAN = ('<div class="fs"><div class="pop" style="max-width:460px;margin:0 auto"><div class="ph"><b>Đồng bộ tên · giá linh kiện</b><span>×</span></div><div class="pb">'
                '<div>Áp tên / giá mới trên danh mục cho <b>5 đơn</b> của 2 mã đã chọn.</div>'
                '<div style="margin-top:6px"><span class="st toi">Tiền đổi</span> 1 phiếu Đang tạo phiếu: tiền cần chuyển 2.360.000 → 2.500.000 ⇒ phiếu về <b>Chờ KTV chuyển</b> phần thiếu 140.000, app báo KTV.</div>'
                '<div class="lu" style="margin-top:6px">Giữ nguyên: 59 đơn đã xong; đơn đã khoá tiền (KTV đã chuyển / Kế toán đã duyệt tiền) giữ giá cũ; '
                'đơn có giá chốt tay; đơn đồng bộ từ app Sửa chữa. Không đổi số lượng, trạng thái.</div></div>'
                '<div class="pf"><span class="btn">Huỷ</span><span class="btn p">Đồng bộ 5 đơn</span></div></div></div>')

MB_B2 = ('<div class="mb"><div class="top"><span>Đơn lệch danh mục</span><span class="chip">3 mã</span></div>'
         '<div style="padding:8px"><div class="dg"><span><b>2003031088</b> · Tên<br><small>Mới: Lõi khoáng EZ270T-2RV 1/4 ngang (XL)<br>Cũ: Lõi KAROFI Mineral Plus…</small></span><span class="st dang">2 đơn</span></div>'
         '<div class="dg"><span><b>LK-minh-hoa-A</b> · Giá<br><small>1.180.000 → 1.250.000 · 1 phiếu đổi tiền</small></span><span class="st toi">3 đơn</span></div></div>'
         '<div class="ft"><span class="btn p" style="width:100%;text-align:center">Đồng bộ 5 đơn</span></div></div>')

# ---------- Mục thêm ----------
PHAM_VI = ('<div class="bang"><table><tr><th>Đơn đang ở</th><th>Ý nghĩa</th><th class="r">Lệch tên</th><th>Đổi tên?</th><th class="r">Lệch giá</th><th>Đổi giá?</th></tr>'
           '<tr><td>Chưa vào phiếu: Chờ hàng · Chờ kho xác nhận (trả hàng) · Chờ thanh toán · TN đã duyệt chờ gom phiếu</td><td>Chưa có phiếu xuất</td>'
           '<td class="r">71</td><td><span class="st da">Đổi</span></td><td class="r">5</td><td><span class="st da">Đổi</span></td></tr>'
           '<tr><td>Phiếu <b>Đang tạo phiếu</b> — KTV <b>chưa chuyển</b> tiền</td><td>Chưa có tiền thật</td>'
           '<td class="r" rowspan="3">169</td><td rowspan="3"><span class="st da">Đổi</span></td><td class="r" rowspan="3">0</td><td><span class="st da">Đổi + tính lại tiền</span></td></tr>'
           '<tr><td>Phiếu <b>Đang tạo phiếu</b> — <b>KTV đã chuyển</b>, Kế toán chưa duyệt</td><td>Có tiền thật, chưa duyệt</td><td><span class="st toi">Không đổi (câu 8 — đề xuất)</span></td></tr>'
           '<tr><td>Phiếu <b>Đang tạo phiếu</b> — <b>Kế toán đã duyệt tiền</b></td><td>Đã khoá tiền (luật 28/09/2026)</td><td><span class="st chua">Không đổi</span></td></tr>'
           '<tr><td>Phiếu <b>Chờ Kế toán</b> · <b>Chờ Kế toán duyệt mềm</b></td><td>Kế toán chưa chốt MISA</td><td class="r">0</td><td><span class="st da">Đổi</span></td><td class="r">0</td><td><span class="st chua">Không đổi (đã khoá tiền)</span></td></tr>'
           '<tr><td>Phiếu <b>Đã chốt xong đơn xuất</b></td><td>Kế toán đã chốt, Kho chưa xuất</td><td class="r">6</td><td><span class="st toi">Đổi (câu 1)</span></td><td class="r">0</td><td><span class="st chua">Không đổi</span></td></tr>'
           '<tr><td>Phiếu <b>Đang gửi KTV</b> trở đi; đơn Đã huỷ / Từ chối</td><td>Kho đã xuất / đã xong</td><td class="r">6.566</td><td><span class="st chua">Không đổi</span></td><td class="r">186</td><td><span class="st chua">Không đổi (câu 9)</span></td></tr>'
           '<tr><td>Đơn có <b>giá chốt tay</b> (TN / Kế toán nhập)</td><td>Giá đã được người chốt</td><td class="r">—</td><td>theo dòng trên</td><td class="r">—</td><td><span class="st chua">Không đổi</span></td></tr>'
           '<tr><td>Đơn đồng bộ từ app Sửa chữa (khoá)</td><td>Bản gốc ở app Sửa chữa</td><td class="r">7</td><td><span class="st chua">Không đổi</span></td><td class="r">—</td><td><span class="st chua">Không đổi</span></td></tr>'
           '<tr><td>Ticket <b>thiếu hàng bảo hành (THB)</b> đang mở</td><td>Chưa đóng</td><td class="r">13</td><td><span class="st da">Đổi (câu 4)</span></td><td class="r">—</td><td>THB không có tiền</td></tr>'
           '</table></div><p class="phu">Lệch giá = giá chụp trên đơn (<code>gia_de_xuat</code>) khác giá NY danh mục hiện tại; 186 đơn lệch giá ở phiếu đã xong / đang gửi (tính cả '
           '17 đơn phiếu đã khoá tiền). Giá đổi ít hơn tên nhiều: hôm nay chỉ <b>5 đơn chưa xong</b> lệch giá, chưa phiếu mở nào bị ảnh hưởng.</p>')

GIA_O_DAU = ('<div class="bang"><table><tr><th>Giá</th><th>Đang lấy ở đâu (hiện nay)</th><th>Sau khi làm</th></tr>'
             '<tr><td>Giá NY · giá KTV · giá dự phòng dùng để tính <b>tiền cần chuyển</b> của phiếu</td><td>Lấy <b>giá danh mục hiện tại</b> mỗi lần tính; giá chụp trên đơn chỉ dùng khi mã không còn trong danh mục</td>'
             '<td>Đơn trong phạm vi: như cũ (giá mới). Đơn đã khoá tiền / đã xong: dùng <b>giá đã chốt lúc khoá</b> (câu 9)</td></tr>'
             '<tr><td><b>Tiền cần chuyển</b> đã lưu trên phiếu</td><td>Chỉ tính lại khi có thao tác (thêm / bớt đơn, đổi SL, đơn khác của KTV đổi…) ⇒ giá danh mục đổi đêm qua mà phiếu chưa ai đụng vẫn hiện tiền cũ, '
             'rồi đột ngột đổi khi có thao tác khác</td><td>Tính lại <b>ngay lúc giá đổi</b>, ghi log phiếu “Đã sửa tổng tiền cần chuyển … — giá danh mục đổi”, báo KTV</td></tr>'
             '<tr><td>Giá chụp trên đơn (<code>gia_de_xuat</code>) — hiện ở chi tiết đơn, file MISA mẫu chuyển kho</td><td>Giá lúc tạo đơn, không bao giờ cập nhật</td><td>Đơn trong phạm vi: cập nhật theo giá mới</td></tr>'
             '<tr><td>File MISA mẫu Bán hàng</td><td>Tính lại theo giá danh mục <b>lúc tải file</b> — kể cả phiếu đã chốt</td><td>Phiếu đã khoá tiền: theo giá đã chốt, khớp tiền KTV đã chuyển (câu 9)</td></tr>'
             '<tr><td>Mốc chiết khấu theo tổng đơn trong ngày (200k / 500k)</td><td>Tính theo giá danh mục</td><td>Giá đổi làm tổng ngày đổi ⇒ tính lại các phiếu mở của KTV theo đúng luật hiện có (phiếu đã khoá tiền không đổi)</td></tr>'
             '</table></div>')

HIEN_THI = ('<div class="bang"><table><tr><th>Nơi hiện tên</th><th>Hiện đang lấy</th><th>Sau khi làm</th></tr>'
            '<tr><td>Danh sách đơn, chi tiết đơn, phiếu xuất kho, việc cần làm, tin báo KTV</td><td>Tên lưu trên đơn (cũ)</td><td>Đơn chưa xong: tên mới</td></tr>'
            '<tr><td>File MISA Kế toán tải ở phiếu</td><td>Tên trên đơn, trống mới lấy danh mục</td><td>Phiếu chưa xuất: tên mới</td></tr>'
            '<tr><td>Đẩy ticket thiếu hàng sang EO Mua hàng</td><td>Tên trên đơn</td><td>Ticket lên EO sau khi đồng bộ: tên mới; EO đã tạo trước giữ nguyên bên EO</td></tr>'
            '<tr><td>API đối tác (DVBH, Sửa chữa: theo ca, lịch sử LK)</td><td>Đã ưu tiên tên danh mục</td><td>Không đổi</td></tr>'
            '</table></div>')

BRD = {
    "ten": "Đồng bộ tên và giá linh kiện cho đơn chưa xử lý xong",
    "ban": 2, "ngay": "25/12/2026", "lan": "đầy đủ",
    "thay": "Thay bản 1 (chỉ tên)", "trang_thai": "Chờ chốt",
    "phu": "App Đặt mua linh kiện › Bảng giá + đơn hàng + phiếu xuất kho. Khi tên hoặc giá linh kiện trên danh mục đổi (gia88 đồng bộ đêm, hoặc Mua hàng xác nhận mã), "
           "đơn <b>chưa xử lý xong</b> lấy tên mới; đơn <b>chưa khoá tiền</b> lấy giá mới và phiếu tính lại tiền ngay. Đơn đã xong giữ tên, giá đúng chứng từ. "
           "Số liệu thật lấy ngày 25/12/2026 (chỉ đọc). <b>Làn đầy đủ</b> — đụng tiền cần chuyển của KTV, quỹ KTV và file MISA của Kế toán.",
    "hien_trang": [
        "<b>Tên:</b> đơn lưu bản sao tên lúc đặt (<code>dat_don_hang.ten_lk_snapshot</code>), ticket THB lưu <code>thieu_hang_bh.ten_lk</code>. "
        "Danh sách / chi tiết đơn, phiếu xuất kho, file MISA, tin báo, đẩy EO Mua hàng đều <b>ưu tiên tên trên đơn</b>. "
        "Đồng bộ gia88 đêm 0h đổi tên danh mục nhưng <b>không sửa đơn</b>; riêng 3 nhánh mã “Chờ xét duyệt” lại sửa <b>mọi đơn</b> kể cả đơn đã chốt MISA.",
        "Ví dụ mã <b>2003031088</b>: danh mục đổi tên lúc 00:00 25/12/2026 thành “Lõi khoáng EZ270T-2RV 1/4 ngang (XL)”; <b>21 đơn</b> vẫn ghi “Lõi KAROFI Mineral Plus - Smart Connect” "
        "— 2 đơn chưa xong, 19 đơn đã xong / huỷ. Giá mã này không đổi (381.000).",
        "Toàn hệ thống: <b>6.819 / 13.099 đơn</b> lưu tên khác danh mục; chưa xong <b>246 đơn</b> + <b>13 ticket THB đang mở</b>.",
        "<b>Giá:</b> tiền cần chuyển tính theo <b>giá danh mục hiện tại</b>, nhưng tiền đã lưu trên phiếu <b>chỉ tính lại khi có thao tác</b> — giá đổi đêm qua mà phiếu chưa ai đụng "
        "vẫn hiện tiền cũ, rồi tự nhảy khi có thao tác khác (kiểu phản ánh “sao tiền lại cứ tự động sửa” tháng 10/2026). Giá chụp trên đơn (<code>gia_de_xuat</code>) không bao giờ cập nhật.",
        "Ngược lại, file MISA mẫu Bán hàng tính theo giá danh mục <b>lúc tải file</b> — phiếu đã chốt mà giá đổi sau đó thì tải lại ra giá khác tiền KTV đã chuyển. "
        "Hôm nay <b>186 đơn</b> ở phiếu đã xong / đang gửi có giá chụp khác giá danh mục; chỉ <b>5 đơn chưa xong</b> lệch giá, chưa có phiếu mở nào bị ảnh hưởng.",
    ],
    "khung_chung": "<b>Khung chung:</b> nguồn tên, giá duy nhất = <b>danh mục linh kiện</b> (Bảng giá, theo gia88).<br>"
                   "<b>Tên</b> đổi cho đơn <b>chưa xử lý xong</b> = chưa huỷ / từ chối <b>và</b> (chưa vào phiếu, hoặc phiếu Đang tạo phiếu · Chờ Kế toán · Chờ Kế toán duyệt mềm · "
                   "Đã chốt xong đơn xuất) — tức Kế toán chưa chốt hoặc Kho chưa xuất.<br>"
                   "<b>Giá</b> đổi trong phạm vi <b>hẹp hơn</b>: chỉ đơn <b>chưa có tiền thật</b> = chưa vào phiếu, hoặc phiếu Đang tạo phiếu mà KTV chưa chuyển tiền; "
                   "giữ luật đã chốt 28/09/2026 “đơn đã duyệt chuyển tiền bị khoá”. Đơn có <b>giá chốt tay</b> giữ giá chốt. Phiếu bị đổi giá ⇒ tính lại tiền cần chuyển + mốc chiết khấu "
                   "ngay, theo đúng hàm tính tiền hiện có, ghi log phiếu, báo KTV.<br>"
                   "Không đổi mã, số lượng, trạng thái đơn. Đơn đồng bộ từ app Sửa chữa bị khoá, không đổi. Danh sách dài xử lý theo lô. "
                   "Mỗi lần đồng bộ ghi 1 dòng <b>Lịch sử mã</b> (cũ → mới, số đơn, số phiếu đổi tiền).",
    "cot_buoc": ["#", "Bước", "Ai", "Ở đâu", "Khi nào", "Kết quả"],
    "buoc": [
        {"so": 1, "ten": "Tự đồng bộ khi tên / giá danh mục đổi", "mo_ta": "cùng lượt đổi danh mục, đơn trong phạm vi lấy tên, giá mới",
         "ai": "<b>Hệ thống</b> (gia88 đêm 0h · Mua hàng xác nhận mã)", "o_dau_ngan": "Chạy nền", "han": "ngay lúc danh mục đổi",
         "o_dau": "Chạy nền — kết quả xem ở <kbd>Bảng giá</kbd> › bấm mã › <kbd>Lịch sử mã</kbd>; tiền đổi xem ở <kbd>Phiếu xuất</kbd> › Lịch sử xử lý",
         "khi_nao": "Mỗi khi tên hoặc giá NY / giá KTV / giá dự phòng trên danh mục đổi",
         "trang_thai": "Đơn trong phạm vi khớp danh mục", "app_ghi": "Tên, giá trên đơn; tiền phiếu mở; 1 dòng Lịch sử mã; log phiếu khi tiền đổi",
         "thao_tac": ["Không ai bấm. Đêm 0h gia88 đổi tên mã 2003031088 ⇒ cùng lượt app sửa tên trên <b>2 đơn chưa xong</b>; 19 đơn đã xong giữ tên cũ.",
                      "Gia88 đổi <b>giá</b> 1 mã ⇒ app cập nhật giá chụp trên đơn chưa vào phiếu + phiếu Đang tạo phiếu KTV chưa chuyển tiền, rồi tính lại tiền cần chuyển các phiếu đó "
                      "(và mốc chiết khấu theo tổng ngày của KTV).",
                      "Phiếu có tiền đổi: ghi log “Đã sửa tổng tiền cần chuyển 762.000 → 790.000 — giá danh mục … đổi”, báo KTV trên app.",
                      "Mua hàng xác nhận / cập nhật tên mã “Chờ xét duyệt” ⇒ cũng chỉ sửa tên đơn chưa xong (thu hẹp từ “mọi đơn” — câu 5)."],
         "ghi_lai": ["<code>dat_don_hang.ten_lk_snapshot</code> = tên mới (phạm vi tên); <code>thieu_hang_bh.ten_lk</code> = tên mới (ticket mở).",
                     "<code>dat_don_hang.gia_de_xuat</code> = giá NY mới (phạm vi giá); <code>phieu_xuat_kho.so_tien_can_chuyen</code> tính lại bằng hàm tính tiền hiện có.",
                     "<code>linh_kien_log</code>: “Dong bo ten don” / “Dong bo gia don” — cũ, mới, số đơn, số phiếu đổi tiền, người = Hệ thống / người xác nhận mã.",
                     "Log phiếu khi tiền đổi (người = Hệ thống). Không ghi nhật ký từng đơn — câu 3."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 1 — máy tính (Lịch sử mã)", "html": MK_B1,
              "chu_thich": "2 dòng đầu là thật (mã 2003031088 đêm 25/12/2026); 2 dòng giá là minh hoạ — giá mã này hôm nay không đổi."},
             {"tieu_de": "Phiếu bị đổi tiền — máy tính (minh hoạ)", "html": PXK_LOG,
              "chu_thich": "Phiếu Đang tạo phiếu, KTV chưa chuyển: tiền tính lại ngay, có log và lý do để KTV / Kế toán hiểu vì sao tiền đổi."},
         ]},
        {"so": 2, "ten": "Màn “Đơn lệch danh mục” + đồng bộ tay", "mo_ta": "xem mã nào còn đơn mang tên / giá cũ, bấm đồng bộ",
         "ai": "<b>Mua hàng · Admin</b> (Kế toán, Kho xem)", "o_dau_ngan": "Bảng giá › Đơn lệch danh mục", "han": "khi cần / sau sự cố",
         "o_dau": "<kbd>Bảng giá</kbd> › menu <kbd>Đơn lệch danh mục</kbd>",
         "khi_nao": "Kiểm tra định kỳ; khi người dùng báo tên / giá đơn khác danh mục; chạy bù lần đầu (bước 3)",
         "trang_thai": "Đã đồng bộ mã đã chọn", "app_ghi": "Như bước 1, người = tài khoản bấm",
         "thao_tac": ["Mở <kbd>Bảng giá</kbd> › <kbd>Đơn lệch danh mục</kbd>: mỗi dòng 1 mã — loại lệch (Tên / Giá), giá trị mới · cũ, số đơn được đổi, số phiếu đổi tiền, số đơn giữ nguyên.",
                      "Lọc chọn nhiều <kbd>Lệch: Tên, Giá</kbd>; lọc / sắp xếp trên tiêu đề cột kiểu Excel; mặc định chỉ hiện mã còn đơn được đổi.",
                      "Tick 1 hoặc nhiều mã (hoặc Chọn tất cả) ⇒ thanh đáy <kbd>Đồng bộ N đơn</kbd>.",
                      "Popup xác nhận nêu rõ số đơn đổi / giữ, <b>phiếu nào đổi tiền bao nhiêu</b> ⇒ <kbd>Đồng bộ N đơn</kbd> ⇒ báo kết quả."],
         "ghi_lai": ["Mỗi mã 1 dòng <code>linh_kien_log</code> (người bấm, số đơn, số phiếu đổi tiền); log phiếu khi tiền đổi.",
                     "Chạy lại lần 2 không đổi gì (0 đơn) — an toàn khi bấm nhầm."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 2 — máy tính", "html": MK_B2,
              "chu_thich": "Dòng đầu số thật mã 2003031088, 2 dòng sau minh hoạ. Cột “Phiếu đổi tiền” cảnh báo trước khi bấm."},
             {"tieu_de": "Popup xác nhận — máy tính", "html": POP_XAC_NHAN,
              "chu_thich": "Nêu rõ tiền phiếu nào đổi và KTV có phải chuyển thêm không trước khi bấm."},
             {"tieu_de": "Màn hình bước 2 — điện thoại", "html": MB_B2,
              "chu_thich": "Điện thoại: mỗi mã 1 thẻ, nút đồng bộ ghim đáy."},
         ]},
        {"so": 3, "ten": "Chạy bù dữ liệu hiện có", "mo_ta": "1 lần sau khi triển khai: 246 đơn + 13 ticket (tên), 5 đơn (giá)",
         "ai": "<b>Admin</b> (Chuyên gia AI chạy cùng)", "o_dau_ngan": "Bảng giá › Đơn lệch danh mục", "han": "ngay sau khi triển khai",
         "o_dau": "<kbd>Bảng giá</kbd> › <kbd>Đơn lệch danh mục</kbd> › <kbd>Chọn tất cả</kbd>",
         "khi_nao": "1 lần, ngay sau bản triển khai",
         "trang_thai": "0 đơn trong phạm vi còn lệch", "app_ghi": "Lịch sử mã từng mã + báo cáo số đơn, số phiếu đổi tiền",
         "thao_tac": ["Trước khi chạy: tải <kbd>Excel</kbd> danh sách lệch (bằng chứng trước / sau).",
                      "<kbd>Chọn tất cả</kbd> ⇒ <kbd>Đồng bộ</kbd> ⇒ xác nhận. Hôm nay dự kiến 0 phiếu đổi tiền (5 đơn lệch giá đều chưa vào phiếu).",
                      "Kiểm: màn không còn đơn được đổi; 2 đơn của mã 2003031088 ra tên mới; file MISA phiếu chờ Kế toán ra tên mới.",
                      "Báo chủ hệ thống: số đơn, số ticket THB, số mã, số phiếu đổi tiền."],
         "ghi_lai": ["Như bước 2. Không đụng đơn đã xong, đơn đã khoá tiền (giá), đơn Đang gửi KTV, đơn Sửa chữa."]},
    ],
    "muc_them": [
        {"tieu_de": "Phạm vi trạng thái — tên / giá đổi hay không (số thật 25/12/2026)", "html": PHAM_VI},
        {"tieu_de": "Giá lấy từ đâu — hiện nay và sau khi làm", "html": GIA_O_DAU},
        {"tieu_de": "Tên mới hiện ở đâu", "html": HIEN_THI},
    ],
    "phan_quyen": {"tieu_de": "Phân quyền", "cot": ["Vai", "Làm gì", "Quyền đặc biệt", "Cài thế nào"],
                   "dong": [["<b>Mua hàng · Admin</b>", "Xem màn lệch, bấm đồng bộ", "Đồng bộ nhiều mã cùng lúc (kể cả đổi tiền phiếu mở)", "Theo quyền quản lý danh mục hiện có"],
                            ["<b>Kế toán · Kho · TN</b>", "Xem màn lệch", "—", "Không đổi"],
                            ["<b>KTV</b>", "Nhận thông báo khi tiền phiếu của mình đổi; thấy tên, giá mới", "—", "Không đổi"],
                            ["Giám sát · View", "Thấy tên, giá mới trên đơn được xem", "—", "Không đổi"],
                            ["Hệ thống", "Tự đồng bộ khi danh mục đổi (bước 1)", "—", "Chạy cùng lượt đồng bộ gia88 / xác nhận mã"]]},
    "anh_huong": [
        ("Không thay đổi", "Mã, số lượng, trạng thái đơn; công thức chiết khấu / tiền cần chuyển (chỉ đổi lúc chạy và dữ liệu đầu vào); "
                           "tên, giá đơn đã xong; giá đơn đã khoá tiền; giá chốt tay; đơn đồng bộ từ app Sửa chữa; cách gia88 đổi danh mục."),
        ("Tiền · quỹ KTV", "Phiếu Đang tạo phiếu (KTV chưa chuyển) có thể tăng / giảm tiền cần chuyển ngay khi giá đổi — KTV được báo. "
                           "Phiếu đã có tiền thật không bị đổi giá ⇒ không phát sinh chuyển bổ sung / hoàn quỹ do giá."),
        ("Hệ thống liên quan", "File MISA (tên mới cho phiếu chưa xuất; giá theo giá đã chốt cho phiếu đã khoá — câu 9). EO Mua hàng / khovan: bản tin sau đồng bộ mang tên mới, "
                               "bản đã gửi không sửa bên kia. Câu 9 chọn B cần thêm 1 cột lưu giá đã chốt (migration)."),
        ("Chi phí", "Không phát sinh chi phí dịch vụ ngoài; 1 người làm (Chuyên gia AI)."),
        ("Thời gian", "~2 ngày làm việc sau khi duyệt: 0,5 tên · 0,75 giá + tính lại tiền · 0,25 khoá giá đã chốt (câu 9) · 0,25 màn lệch · 0,25 kiểm thử, triển khai, tài liệu."),
        ("Cách kiểm", "Mã 2003031088: 2 đơn chưa xong ra tên mới, 19 đơn đã xong giữ tên cũ · đổi giá thử ở máy local: phiếu KTV chưa chuyển tính lại tiền + log + báo KTV; "
                      "phiếu KTV đã chuyển / Kế toán đã duyệt giữ tiền; đơn giá chốt tay giữ giá · file MISA phiếu đã chốt không đổi khi giá danh mục đổi (câu 9) · "
                      "chạy lại lần 2 = 0 đơn · màn lệch trên điện thoại 375px không tràn ngang."),
    ],
    "xin_chot": [
        "<b>Phạm vi đổi TÊN</b> tới đâu?"
        + ab("A · Chỉ trước khi Kế toán chốt MISA", "Đổi 240 đơn. Phiếu <b>Đã chốt xong đơn xuất</b> giữ tên cũ.",
             "Kho soạn 6 đơn đã chốt vẫn theo tên cũ, lệch danh mục.",
             "B · Tới khi Kho xuất hàng", "Đổi thêm 6 đơn phiếu Đã chốt xong đơn xuất ⇒ <b>246 đơn</b>. Từ Đang gửi KTV trở đi giữ tên cũ.",
             "Đúng ý “Kế toán hoặc Kho chưa kết thúc”; chỉ đổi chữ, không đổi tiền.")
        + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
        "<b>Cách chạy:</b>"
        + ab("A · Chỉ có nút đồng bộ tay", "Mua hàng phải vào màn lệch bấm sau mỗi lần gia88 đổi.",
             "Dễ quên; tiền phiếu vẫn nhảy bất ngờ như hiện nay.",
             "B · Tự động + nút tay", "Danh mục đổi ⇒ tự sửa đơn trong phạm vi (bước 1); màn lệch để kiểm tra và chạy bù.",
             "Không cần ai nhớ; tiền đổi đúng lúc giá đổi, có log lý do.")
        + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
        "<b>Ghi lịch sử ở đâu:</b>"
        + ab("A · Ghi nhật ký từng đơn", "Hàng trăm dòng “Đổi tên / giá LK” trong Lịch sử xử lý của từng đơn.",
             "Nhật ký đơn rối, đơn Sửa chữa không ghi được.",
             "B · 1 dòng Lịch sử mã + log phiếu khi tiền đổi", "“Đồng bộ giá đơn: 381.000 → 395.000 · 2 đơn · 1 phiếu đổi tiền”; phiếu đổi tiền có log riêng.",
             "Gọn; chỗ nào đụng tiền vẫn có vết ngay trên phiếu.")
        + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
        "<b>Ticket thiếu hàng bảo hành (THB) đang mở</b> (13 ticket) đổi tên luôn? Em đề xuất <b>có</b> — chưa đóng thì theo danh mục; ticket đã đóng giữ nguyên.",
        "<b>3 chỗ đang đổi tên mọi đơn</b> (gia88 gặp mã “Chờ xét duyệt”, Mua hàng xác nhận / cập nhật tên mã chờ duyệt) — hiện sửa cả đơn đã chốt MISA, đã giao KTV. "
        "Em đề xuất <b>thu hẹp về cùng phạm vi</b> để cả hệ một luật. Anh đồng ý không?",
        "<b>Đơn Đang gửi KTV</b> (298 đơn lệch tên): em đề xuất <b>không đổi</b> — thùng hàng đã gửi theo phiếu in tên cũ, KTV đối chiếu theo phiếu.",
        "<b>Phạm vi đổi GIÁ</b> tới đâu?"
        + ab("A · Như tên — tới khi Kho xuất", "Phiếu Kế toán đã duyệt tiền / đã chốt MISA cũng đổi giá ⇒ mở lại tiền: KTV chuyển thêm hoặc hoàn quỹ, Kế toán duyệt lại.",
             "Phá luật khoá 28/09/2026, lệch chứng từ MISA đã chốt.",
             "B · Chỉ đơn chưa khoá tiền", "Chưa vào phiếu + phiếu Đang tạo phiếu <b>chưa Kế toán duyệt tiền</b>. Đơn có giá chốt tay giữ giá.",
             "Giữ luật khoá tiền đã chốt; tiền thật đã duyệt không bao giờ tự đổi.")
        + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
        "<b>Giá tăng khi KTV đã chuyển tiền nhưng Kế toán chưa duyệt:</b>"
        + ab("A · Vẫn tính lại", "Phiếu 2.360.000 KTV đã chuyển đủ ⇒ giá tăng ⇒ 2.500.000, phiếu về Chờ KTV chuyển 140.000 (giảm thì hoàn quỹ).",
             "KTV đã chuyển xong lại phải chuyển thêm vì giá đổi sau khi đặt.",
             "B · Giữ giá từ lúc KTV chuyển tiền", "KTV đã chuyển ⇒ phiếu giữ giá cũ; chỉ phiếu KTV <b>chưa chuyển</b> mới đổi giá.",
             "Giá chốt tại lúc KTV trả tiền; không bắt chuyển bổ sung vì gia88 đổi giá.")
        + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
        "<b>Giá của đơn đã khoá / đã xong</b> (hiện vẫn tính theo giá danh mục lúc tải file MISA / mở phiếu):"
        + ab("A · Giữ như hiện nay", "Gia88 đổi giá ⇒ tải lại file MISA phiếu đã chốt ra đơn giá mới, khác tiền KTV đã chuyển (186 đơn đang ở tình trạng này nếu tải lại).",
             "Chứng từ tải lại không khớp tiền thật.",
             "B · Lưu giá đã chốt lúc khoá tiền", "Khi phiếu khoá tiền, app lưu đơn giá đã tính cho từng đơn; phiếu đã khoá luôn tính theo giá này. Cần thêm 1 cột (migration).",
             "Tiền, file MISA của phiếu đã chốt không bao giờ đổi theo giá mới.")
        + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
    ],
    "ban_cu": ['<a href="dong-bo-ten-lk-v1.html">bản 1 (chỉ đồng bộ tên, 25/12/2026)</a>'],
}
