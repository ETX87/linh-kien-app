# BRD "Đồng bộ tên linh kiện cho đơn chưa xử lý xong" — dựng: python ~/.claude/mau-BRD/dung_brd.py thiet-ke/dong-bo-ten-lk.spec.py thiet-ke/dong-bo-ten-lk.html
# Số liệu thật lấy CHỈ ĐỌC từ D1 production ngày 25/12/2026 (không có thông tin cá nhân).

RAIL = ('<div class="rail" style="background:linear-gradient(#0a84ff,#0050b3)"><div class="lg"></div>'
        '<div class="it">Đơn hàng</div><div class="it">Phiếu xuất</div><div class="it on">Bảng giá</div><div class="it">Cài đặt</div></div>')


def menu(on):
    m = lambda t: f'<div class="m sub{" on" if t == on else ""}">{t}</div>'
    return ('<div class="menu2"><h4>Bảng giá</h4><div class="mo-ta">Danh mục linh kiện (tên, giá theo gia88)</div><div class="nh">Danh mục</div>'
            + m("Tất cả linh kiện") + m("Chờ xét duyệt mã") + m("Nhóm thay thế") + '<div class="nh">Đồng bộ</div>' + m("Tên đơn lệch danh mục") + '</div>')


def hdr(loc):
    return f'<div class="hdr"><h2>Bảng giá</h2><div>{loc}</div></div>'


# ---------- Bước 1: lịch sử mã ghi lần tự đồng bộ ----------
LOG_MA = ('<table class="lon"><tr><th>Thời gian</th><th>Hành động</th><th>Tên cũ → tên mới</th><th class="r">Số đơn</th><th>Người</th></tr>'
          '<tr><td>25/12/2026 00:00</td><td><span class="st dang">Đổi tên (gia88)</span></td><td>Lõi KAROFI Mineral Plus - Smart Connect → <b>Lõi khoáng EZ270T-2RV 1/4 ngang (XL)</b></td><td class="r">—</td><td>Hệ thống</td></tr>'
          '<tr><td>25/12/2026 00:00</td><td><span class="st da">Đồng bộ tên đơn</span></td><td>áp tên mới cho đơn chưa xong</td><td class="r"><b>2</b></td><td>Hệ thống</td></tr></table>')

MK_B1 = ('<div class="mk">' + RAIL + menu("Tất cả linh kiện") + '<div class="main">'
         + hdr('<span class="chip on">🔍 2003031088 ×</span>')
         + '<div class="fs"><div class="pop" style="max-width:640px;margin:0 auto"><div class="ph"><b>2003031088 · Lõi khoáng EZ270T-2RV 1/4 ngang (XL)</b><span>×</span></div>'
           '<div class="pb"><p class="lu">Lịch sử mã</p>' + LOG_MA
         + '<p class="lu">19 đơn đã xong (KTV đã nhận, Kho đã nhận hàng trả, đã huỷ / từ chối…) giữ tên cũ — đúng chứng từ đã chốt.</p></div>'
           '<div class="pf"><span class="btn">Đóng</span></div></div></div></div></div>')

# ---------- Bước 2: màn "Tên đơn lệch danh mục" + nút đồng bộ ----------
BANG_LECH = ('<table class="lon"><tr><th>☐</th><th>Mã LK</th><th>Tên trên danh mục (mới)</th><th>Tên đang lưu trên đơn (cũ)</th><th class="r">Đơn chưa xong</th><th class="r">Đơn đã xong</th><th>Đổi tên lúc</th></tr>'
             '<tr><td>☑</td><td>2003031088</td><td><b>Lõi khoáng EZ270T-2RV 1/4 ngang (XL)</b></td><td>Lõi KAROFI Mineral Plus - Smart Connect</td><td class="r"><b>2</b></td><td class="r">19</td><td>25/12 00:00</td></tr>'
             '<tr><td>☑</td><td>LK-minh-hoa-A</td><td><b>Bo mạch nguồn 24V (bản 2026)</b></td><td>Bo mạch nguồn 24V</td><td class="r"><b>14</b></td><td class="r">212</td><td>18/12 00:00</td></tr>'
             '<tr><td>☐</td><td>LK-minh-hoa-B</td><td><b>Van điện từ 1/4 - 24V</b></td><td>Van từ 24V</td><td class="r"><b>3</b></td><td class="r">97</td><td>02/12 00:00</td></tr>'
             '<tr><td colspan="7" class="lu">… toàn hệ thống: 246 đơn chưa xong + 13 ticket thiếu hàng BH đang mở còn tên cũ (số thật 25/12/2026)</td></tr></table>')

BAR = '<div class="bar"><span class="lu">Đã chọn 2 mã · 16 đơn chưa xong</span><span class="btn p">Đồng bộ tên cho 16 đơn</span></div>'

MK_B2 = ('<div class="mk">' + RAIL + menu("Tên đơn lệch danh mục") + '<div class="main">'
         + hdr('<span class="chip">Phạm vi: đơn chưa xong ▾</span><span class="chip">Đổi tên từ: 01/12/2026 ▾</span><span class="lu">3 / 41 mã</span><span class="btn">Excel</span>')
         + BANG_LECH + BAR + '</div></div>')

POP_XAC_NHAN = ('<div class="fs"><div class="pop" style="max-width:420px;margin:0 auto"><div class="ph"><b>Đồng bộ tên linh kiện</b><span>×</span></div><div class="pb">'
                '<div>Áp <b>tên mới trên danh mục</b> cho <b>16 đơn chưa xong</b> của 2 mã đã chọn.</div>'
                '<div class="lu">Không đổi: 231 đơn đã xong (KTV đã nhận, Kho đã nhận hàng trả, huỷ / từ chối), đơn đồng bộ từ app Sửa chữa, '
                'đơn / ticket đã lên EO Mua hàng bên kia. Không đổi giá, số lượng, trạng thái.</div></div>'
                '<div class="pf"><span class="btn">Huỷ</span><span class="btn p">Đồng bộ 16 đơn</span></div></div></div>')

MB_B2 = ('<div class="mb"><div class="top"><span>Tên đơn lệch danh mục</span><span class="chip">3 mã</span></div>'
         '<div style="padding:8px"><div class="dg"><span><b>2003031088</b><br><small>Mới: Lõi khoáng EZ270T-2RV 1/4 ngang (XL)<br>Cũ: Lõi KAROFI Mineral Plus…</small></span><span class="st dang">2 đơn</span></div>'
         '<div class="dg"><span><b>LK-minh-hoa-A</b><br><small>Mới: Bo mạch nguồn 24V (bản 2026)<br>Cũ: Bo mạch nguồn 24V</small></span><span class="st dang">14 đơn</span></div></div>'
         '<div class="ft"><span class="btn p" style="width:100%;text-align:center">Đồng bộ tên cho 16 đơn</span></div></div>')

# ---------- Mục thêm: phạm vi trạng thái ----------
PHAM_VI = ('<div class="bang"><table><tr><th>Đơn đang ở</th><th>Ý nghĩa</th><th class="r">Đơn lệch tên (25/12)</th><th>Đổi tên?</th></tr>'
           '<tr><td>Chưa vào phiếu: Chờ hàng · Chờ kho xác nhận (trả hàng) · Chờ thanh toán · TN đã duyệt chờ gom phiếu</td><td>Chưa có phiếu xuất</td><td class="r">71</td><td><span class="st da">Đổi</span></td></tr>'
           '<tr><td>Phiếu <b>Đang tạo phiếu</b> (chờ tiền / mã HĐ)</td><td>Chưa sang Kế toán</td><td class="r">169</td><td><span class="st da">Đổi</span></td></tr>'
           '<tr><td>Phiếu <b>Chờ Kế toán</b> · <b>Chờ Kế toán duyệt mềm</b></td><td>Kế toán chưa chốt MISA</td><td class="r">0</td><td><span class="st da">Đổi</span></td></tr>'
           '<tr><td>Phiếu <b>Đã chốt xong đơn xuất</b></td><td>Kế toán đã chốt, <b>Kho chưa xuất</b></td><td class="r">6</td><td><span class="st toi">Đổi (câu 1 — đề xuất B)</span></td></tr>'
           '<tr><td>Phiếu <b>Đang gửi KTV</b></td><td>Kho đã xuất, KTV chưa nhận</td><td class="r">298</td><td><span class="st chua">Không đổi</span></td></tr>'
           '<tr><td>Phiếu KTV đã nhận · Hàng trừ kho · Kho đã kết thúc · Kho đã nhận hàng trả · Kế toán huỷ; đơn Đã huỷ / Từ chối / TN từ chối</td><td>Đã xong</td><td class="r">6.270</td><td><span class="st chua">Không đổi</span></td></tr>'
           '<tr><td>Đơn đồng bộ từ app Sửa chữa (khoá)</td><td>Bản gốc ở app Sửa chữa</td><td class="r">7 (đều đã xuất)</td><td><span class="st chua">Không đổi</span></td></tr>'
           '<tr><td>Ticket <b>thiếu hàng bảo hành (THB)</b> đang mở: Kho đã tiếp nhận · Mua hàng đã đặt</td><td>Chưa đóng</td><td class="r">13</td><td><span class="st da">Đổi (câu 4)</span></td></tr>'
           '</table></div><p class="phu">Tổng 13.099 đơn, 6.819 đơn đang lưu tên khác danh mục (đa số đơn đã xong — giữ nguyên). '
           'Phạm vi đề xuất (B) = <b>246 đơn + 13 ticket THB</b>. Ticket thiếu LK (TLK) lấy tên từ đơn nên tự đúng theo đơn.</p>')

HIEN_THI = ('<div class="bang"><table><tr><th>Nơi hiện tên</th><th>Hiện đang lấy</th><th>Sau khi làm</th></tr>'
            '<tr><td>Danh sách đơn, chi tiết đơn, phiếu xuất kho, việc cần làm, tin báo KTV</td><td>Tên lưu trên đơn (cũ)</td><td>Đơn chưa xong: tên mới</td></tr>'
            '<tr><td>File MISA Kế toán tải ở phiếu</td><td>Tên trên đơn, trống mới lấy danh mục</td><td>Phiếu chưa chốt: tên mới (khớp danh mục MISA)</td></tr>'
            '<tr><td>Đẩy ticket thiếu hàng sang EO Mua hàng</td><td>Tên trên đơn</td><td>Ticket lên EO sau khi đồng bộ: tên mới; EO đã tạo trước đó giữ nguyên bên EO</td></tr>'
            '<tr><td>API đối tác (DVBH, Sửa chữa: theo ca, lịch sử LK)</td><td>Đã ưu tiên tên danh mục</td><td>Không đổi</td></tr>'
            '</table></div>')

BRD = {
    "ten": "Đồng bộ tên linh kiện cho đơn chưa xử lý xong",
    "ban": 1, "ngay": "25/12/2026", "lan": "đầy đủ",
    "thay": "Bản đầu", "trang_thai": "Chờ chốt",
    "phu": "App Đặt mua linh kiện › Bảng giá + đơn hàng. Khi tên linh kiện trên danh mục đổi (gia88 đồng bộ đêm, hoặc Mua hàng xác nhận mã), "
           "các đơn <b>chưa xử lý xong</b> lấy tên mới; đơn đã xong giữ tên đúng chứng từ. Số liệu thật lấy ngày 25/12/2026 (chỉ đọc). "
           "<b>Làn đầy đủ</b> — sửa dữ liệu hàng loạt trên đơn đang chạy và tên trên file MISA của Kế toán; phân vân thường / đầy đủ nên chọn làn cao hơn.",
    "hien_trang": [
        "Đơn lưu <b>bản sao tên lúc đặt</b> (<code>dat_don_hang.ten_lk_snapshot</code>); ticket thiếu hàng BH lưu <code>thieu_hang_bh.ten_lk</code>. "
        "Danh sách / chi tiết đơn, phiếu xuất kho, file MISA, tin báo, đẩy EO Mua hàng đều <b>ưu tiên tên trên đơn</b>.",
        "Tên danh mục đổi mỗi đêm 0h theo bảng giá gia88 (Bảng giá chỉ xem tên từ 12/09/2026). Lần đổi này <b>chỉ sửa danh mục, không sửa đơn</b>. "
        "Chỉ 3 trường hợp mã “Chờ xét duyệt” (gia88 có mã, Mua hàng xác nhận / cập nhật tên) mới sửa tên đơn — mà lại sửa <b>mọi đơn</b> kể cả đơn đã chốt MISA.",
        "Ví dụ mã <b>2003031088</b>: danh mục đổi lúc 00:00 25/12/2026 thành “Lõi khoáng EZ270T-2RV 1/4 ngang (XL)”; "
        "<b>21 đơn</b> vẫn ghi “Lõi KAROFI Mineral Plus - Smart Connect” — 2 đơn chưa xong (1 Chờ hàng, 1 Chờ kho xác nhận), 19 đơn đã xong / huỷ.",
        "Toàn hệ thống: <b>6.819 / 13.099 đơn</b> lưu tên khác danh mục; trong đó <b>246 đơn chưa xong</b> và <b>13 ticket THB đang mở</b> — "
        "người dùng thấy 2 tên cho 1 mã, Kế toán tải file MISA ra tên cũ, Kho soạn hàng theo tên cũ dễ nhầm.",
    ],
    "khung_chung": "<b>Khung chung:</b> nguồn tên duy nhất = <b>danh mục linh kiện</b> (Bảng giá). "
                   "<b>“Chưa xử lý xong”</b> = đơn chưa huỷ / từ chối <b>và</b> (chưa vào phiếu, hoặc phiếu đang ở Đang tạo phiếu · Chờ Kế toán · Chờ Kế toán duyệt mềm · "
                   "Đã chốt xong đơn xuất) — tức <b>Kế toán chưa chốt hoặc Kho chưa xuất hàng</b>. Từ lúc Kho xuất (Đang gửi KTV / Hàng trừ kho / Kho đã kết thúc…) "
                   "đơn giữ tên cũ như chứng từ.<br>Chỉ đổi <b>tên</b> — không đổi mã, giá, số lượng, trạng thái, tiền quỹ. Đơn đồng bộ từ app Sửa chữa bị khoá, không đổi. "
                   "Danh sách dài xử lý theo lô, không giới hạn số đơn. Mỗi lần đồng bộ ghi 1 dòng vào <b>Lịch sử mã</b> của linh kiện (tên cũ → mới, số đơn).",
    "cot_buoc": ["#", "Bước", "Ai", "Ở đâu", "Khi nào", "Kết quả"],
    "buoc": [
        {"so": 1, "ten": "Tự đồng bộ khi tên danh mục đổi", "mo_ta": "cùng lượt đổi tên, đơn chưa xong lấy tên mới",
         "ai": "<b>Hệ thống</b> (gia88 đêm 0h · Mua hàng xác nhận mã)", "o_dau_ngan": "Chạy nền", "han": "ngay lúc tên đổi",
         "o_dau": "Chạy nền — kết quả xem ở <kbd>Bảng giá</kbd> › bấm mã › <kbd>Lịch sử mã</kbd>",
         "khi_nao": "Mỗi khi tên danh mục đổi: đồng bộ gia88 0h, Mua hàng xác nhận / cập nhật mã “Chờ xét duyệt”",
         "trang_thai": "Đơn chưa xong mang tên mới", "app_ghi": "Tên trên đơn / ticket THB mở + 1 dòng Lịch sử mã “Đồng bộ tên đơn”",
         "thao_tac": ["Không ai bấm. Đêm 0h gia88 đổi tên mã 2003031088 ⇒ trong cùng lượt app sửa tên trên <b>2 đơn chưa xong</b> của mã đó.",
                      "Đơn đã xong (19 đơn) giữ nguyên tên cũ.",
                      "Mua hàng xác nhận / cập nhật tên mã “Chờ xét duyệt” ⇒ cũng chỉ sửa đơn chưa xong (thu hẹp từ “mọi đơn” như hiện nay — câu 5).",
                      "Ai cần kiểm tra: <kbd>Bảng giá</kbd> › tìm mã › <kbd>Lịch sử mã</kbd> thấy dòng “Đồng bộ tên đơn · 2 đơn”."],
         "ghi_lai": ["<code>dat_don_hang.ten_lk_snapshot</code> = tên mới (chỉ đơn trong phạm vi); <code>thieu_hang_bh.ten_lk</code> = tên mới (ticket đang mở).",
                     "<code>linh_kien_log</code>: hành động “Dong bo ten don”, tên cũ, tên mới, số đơn, người = Hệ thống / người xác nhận mã.",
                     "Không ghi nhật ký từng đơn (tránh hàng trăm dòng; đơn Sửa chữa không ghi được) — câu 3."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 1 — máy tính (Lịch sử mã)", "html": MK_B1,
              "chu_thich": "Ví dụ thật mã 2003031088 đêm 25/12/2026: dòng đổi tên gia88 kèm dòng “Đồng bộ tên đơn · 2 đơn”."},
         ]},
        {"so": 2, "ten": "Màn “Tên đơn lệch danh mục” + đồng bộ tay", "mo_ta": "xem mã nào còn đơn mang tên cũ, bấm đồng bộ",
         "ai": "<b>Mua hàng · Admin</b> (Kế toán, Kho xem)", "o_dau_ngan": "Bảng giá › Tên đơn lệch danh mục", "han": "khi cần / sau sự cố",
         "o_dau": "<kbd>Bảng giá</kbd> › menu <kbd>Tên đơn lệch danh mục</kbd>",
         "khi_nao": "Kiểm tra định kỳ; khi người dùng báo tên đơn khác danh mục; chạy bù lần đầu (bước 3)",
         "trang_thai": "Đã đồng bộ mã đã chọn", "app_ghi": "Như bước 1, người = tài khoản bấm",
         "thao_tac": ["Mở <kbd>Bảng giá</kbd> › <kbd>Tên đơn lệch danh mục</kbd>: mỗi dòng 1 mã có đơn lưu tên khác danh mục — tên mới · tên cũ · số đơn chưa xong · số đơn đã xong.",
                      "Lọc / sắp xếp trên tiêu đề cột kiểu Excel (vd “Đơn chưa xong” giảm dần); mặc định chỉ hiện mã còn đơn chưa xong.",
                      "Tick 1 hoặc nhiều mã (hoặc Chọn tất cả) ⇒ thanh đáy hiện <kbd>Đồng bộ tên cho N đơn</kbd>.",
                      "Popup xác nhận nêu rõ số đơn đổi / không đổi ⇒ <kbd>Đồng bộ N đơn</kbd> ⇒ báo “Đã đồng bộ N đơn, bỏ qua M đơn đã xong”."],
         "ghi_lai": ["Mỗi mã 1 dòng <code>linh_kien_log</code> “Dong bo ten don” (người bấm, số đơn).",
                     "Chạy lại lần 2 không đổi gì (0 đơn) — an toàn khi bấm nhầm."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 2 — máy tính", "html": MK_B2,
              "chu_thich": "Bảng kiểu Excel; dòng đầu là số thật mã 2003031088, 2 dòng sau minh hoạ. Nút xác nhận ở thanh hành động đáy."},
             {"tieu_de": "Popup xác nhận — máy tính", "html": POP_XAC_NHAN,
              "chu_thich": "Nêu rõ cái gì đổi và cái gì giữ nguyên trước khi bấm."},
             {"tieu_de": "Màn hình bước 2 — điện thoại", "html": MB_B2,
              "chu_thich": "Điện thoại: mỗi mã 1 thẻ (tên mới / cũ, số đơn), nút đồng bộ ghim đáy."},
         ]},
        {"so": 3, "ten": "Chạy bù dữ liệu hiện có", "mo_ta": "1 lần sau khi triển khai, đưa 246 đơn + 13 ticket về tên mới",
         "ai": "<b>Admin</b> (Chuyên gia AI chạy cùng)", "o_dau_ngan": "Bảng giá › Tên đơn lệch danh mục", "han": "ngay sau khi triển khai",
         "o_dau": "<kbd>Bảng giá</kbd> › <kbd>Tên đơn lệch danh mục</kbd> › <kbd>Chọn tất cả</kbd>",
         "khi_nao": "1 lần, ngay sau bản triển khai",
         "trang_thai": "0 đơn chưa xong lệch tên", "app_ghi": "Lịch sử mã từng mã + báo cáo số đơn đã đổi",
         "thao_tac": ["Trước khi chạy: tải <kbd>Excel</kbd> danh sách lệch (lưu bằng chứng trước / sau).",
                      "<kbd>Chọn tất cả</kbd> ⇒ <kbd>Đồng bộ tên cho 246 đơn</kbd> ⇒ xác nhận.",
                      "Kiểm: màn trống phần “Đơn chưa xong”; mở 2 đơn của mã 2003031088 thấy tên mới; file MISA phiếu đang chờ Kế toán ra tên mới.",
                      "Báo chủ hệ thống: số đơn, số ticket THB, số mã đã đổi."],
         "ghi_lai": ["Như bước 2. Không đụng 6.270 đơn đã xong, 298 đơn Đang gửi KTV, đơn Sửa chữa."]},
    ],
    "muc_them": [
        {"tieu_de": "Phạm vi trạng thái — đổi / không đổi (số thật 25/12/2026)", "html": PHAM_VI},
        {"tieu_de": "Tên mới hiện ở đâu", "html": HIEN_THI},
    ],
    "phan_quyen": {"tieu_de": "Phân quyền", "cot": ["Vai", "Làm gì", "Quyền đặc biệt", "Cài thế nào"],
                   "dong": [["<b>Mua hàng · Admin</b>", "Xem màn lệch tên, bấm đồng bộ", "Đồng bộ nhiều mã cùng lúc", "Theo quyền quản lý danh mục hiện có"],
                            ["<b>Kế toán · Kho · TN</b>", "Xem màn lệch tên", "—", "Không đổi"],
                            ["KTV · Giám sát · View", "Chỉ thấy tên mới trên đơn của mình", "—", "Không đổi"],
                            ["Hệ thống", "Tự đồng bộ khi tên danh mục đổi (bước 1)", "—", "Chạy cùng lượt đồng bộ gia88 / xác nhận mã"]]},
    "anh_huong": [
        ("Không thay đổi", "Mã, giá, chiết khấu, số lượng, trạng thái, tiền quỹ, công nợ của đơn. Tên trên đơn đã xong (KTV đã nhận, Kho đã nhận hàng trả, huỷ / từ chối…). "
                           "Đơn đồng bộ từ app Sửa chữa. Cách đổi tên danh mục (gia88)."),
        ("Hệ thống liên quan", "File MISA (phiếu chưa chốt ra tên mới). EO Mua hàng / khovan: bản tin gửi sau đồng bộ mang tên mới, bản đã gửi trước không sửa bên kia. "
                               "Không thêm bảng mới; chỉ thêm hành động mới trong Lịch sử mã."),
        ("Chi phí", "Không phát sinh chi phí dịch vụ ngoài; 1 người làm (Chuyên gia AI)."),
        ("Thời gian", "~1 ngày làm việc sau khi duyệt: 0,5 đồng bộ tự động + chạy bù · 0,3 màn lệch tên · 0,2 kiểm thử, triển khai, tài liệu."),
        ("Cách kiểm", "Mã 2003031088: 2 đơn chưa xong ra tên mới, 19 đơn đã xong giữ tên cũ · đơn phiếu Đang gửi KTV không đổi · đơn Sửa chữa không đổi · "
                      "chạy lại lần 2 = 0 đơn · Lịch sử mã có dòng đồng bộ · file MISA phiếu chờ Kế toán ra tên mới · màn lệch tên điện thoại 375px không tràn ngang."),
    ],
    "xin_chot": [
        "<b>Phạm vi “chưa xử lý xong”</b> tới đâu?"
        + ab("A · Chỉ trước khi Kế toán chốt MISA", "Đổi 240 đơn (chưa vào phiếu + Đang tạo phiếu + Chờ Kế toán). Phiếu <b>Đã chốt xong đơn xuất</b> giữ tên cũ.",
             "Kho soạn 6 đơn đã chốt vẫn theo tên cũ, lệch danh mục.",
             "B · Tới khi Kho xuất hàng", "Đổi thêm 6 đơn phiếu Đã chốt xong đơn xuất ⇒ <b>246 đơn</b>. Từ Đang gửi KTV trở đi giữ tên cũ.",
             "Đúng ý “Kế toán hoặc Kho chưa kết thúc”; MISA quản lý theo mã nên tên đổi không lệch chứng từ.")
        + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
        "<b>Cách chạy:</b>"
        + ab("A · Chỉ có nút đồng bộ tay", "Mua hàng phải vào màn lệch tên bấm sau mỗi lần gia88 đổi tên.",
             "Dễ quên, lệch tên lại phát sinh mỗi đêm.",
             "B · Tự động + nút tay", "Tên danh mục đổi ⇒ tự sửa đơn chưa xong (bước 1); màn lệch tên để kiểm tra và chạy bù.",
             "Không cần ai nhớ; vẫn có chỗ xem và sửa tay.")
        + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
        "<b>Ghi lịch sử ở đâu:</b>"
        + ab("A · Ghi nhật ký từng đơn", "246 dòng “Đổi tên LK” trong Lịch sử xử lý của từng đơn.",
             "Nhật ký đơn rối, đơn Sửa chữa không ghi được.",
             "B · 1 dòng ở Lịch sử mã linh kiện", "“Đồng bộ tên đơn: tên cũ → mới · 2 đơn · Hệ thống · 25/12 00:00”.",
             "Gọn, tra theo mã là thấy; dữ liệu trước / sau lưu ở file Excel lúc chạy bù.")
        + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
        "<b>Ticket thiếu hàng bảo hành (THB) đang mở</b> (13 ticket) có đổi tên luôn không? Em đề xuất <b>có</b> — cùng luật “chưa đóng thì theo danh mục”; ticket đã đóng giữ nguyên.",
        "<b>3 chỗ đang đổi tên mọi đơn</b> (gia88 gặp mã “Chờ xét duyệt”, Mua hàng xác nhận / cập nhật tên mã chờ duyệt) — hiện sửa cả đơn đã chốt MISA, đã giao KTV. "
        "Em đề xuất <b>thu hẹp về cùng phạm vi “chưa xử lý xong”</b> để cả hệ một luật. Anh đồng ý không?",
        "<b>Đơn Đang gửi KTV</b> (298 đơn, Kho đã xuất, KTV chưa nhận): em đề xuất <b>không đổi</b> — thùng hàng đã gửi theo phiếu in tên cũ, KTV đối chiếu theo phiếu.",
    ],
}
