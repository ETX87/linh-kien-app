# BRD "Đơn chưa thanh toán không giữ hàng" — dựng: python ~/.claude/mau-BRD/dung_brd.py thiet-ke/don-chua-tra-tien-khong-giu-hang.spec.py thiet-ke/don-chua-tra-tien-khong-giu-hang.html
# Bản 1 (28/12/2026). Số liệu thật lấy CHỈ ĐỌC từ D1 production ngày 28/12/2026; tên người trong hình là minh hoạ.


def rail(on):
    it = lambda t: f'<div class="it{" on" if t == on else ""}">{t}</div>'
    return ('<div class="rail" style="background:linear-gradient(#0a84ff,#0050b3)"><div class="lg"></div>'
            + it("Đơn hàng") + it("Phiếu xuất") + it("Bảng giá") + it("Cài đặt") + '</div>')


def menu(on):
    m = lambda t: f'<div class="m sub{" on" if t == on else ""}">{t}</div>'
    return ('<div class="menu2"><h4>Đơn hàng</h4><div class="mo-ta">Theo bước xử lý</div><div class="nh">Đơn</div>'
            + m("Chờ thanh toán") + m("Chờ hàng") + m("Chờ tạo phiếu") + '</div>')


def khung(on, loc, trong):
    return ('<div class="mk">' + rail("Đơn hàng") + menu(on)
            + f'<div class="main"><div class="hdr"><h2>Đơn hàng</h2><div>{loc}</div></div>' + trong + '</div></div>')


LOC = '<span class="chip">Mã LK: 2010020187 ×</span><span class="chip">Khu vực: MN3 ×</span>'
COT = '<tr><th>Đơn</th><th>Người nhận</th><th>Đặt lúc</th><th class="r">SL</th><th>Trạng thái</th><th>Hệ thống ghi</th></tr>'

BANG1 = ('<table class="lon">' + COT
         + '<tr><td>DDH-012862</td><td>KTV A</td><td>24/12 09:04</td><td class="r">50</td><td><span class="st toi">Chờ thanh toán</span></td><td>Kho còn 9, đặt 50. Chưa trả tiền: không giữ hàng</td></tr>'
         '<tr><td>DDH-013293</td><td>KTV B</td><td>28/12 11:06</td><td class="r">5</td><td><span class="st da">Đã duyệt</span></td><td>Kho còn 9, đặt 5: đủ hàng, vào phiếu xuất</td></tr>'
         '<tr><td>DDH-013304</td><td>KTV C</td><td>28/12 12:23</td><td class="r">1</td><td><span class="st da">Đã duyệt</span></td><td>Kho còn 4, đặt 1: đủ hàng, vào phiếu xuất</td></tr></table>')

BANG2 = ('<table class="lon">' + COT
         + '<tr><td>DDH-012862</td><td>KTV A</td><td>24/12 09:04</td><td class="r">50</td><td><span class="st dang">Chờ hàng</span></td><td>Đã trả tiền. Kho còn 3 (9 trừ 6 đã cấp), đặt 50: chờ hàng, giữ tiền đã trả</td></tr></table>')

MK1 = khung("Chờ thanh toán", LOC, BANG1 + '<p class="lu">Tồn kho 6803: 9 · đã cấp: 6 · còn lại: 3</p>')
MK2 = khung("Chờ hàng", LOC, BANG2)
MB1 = ('<div class="mb"><div class="top"><span>Đặt linh kiện</span><span>×</span></div><div style="padding:8px">'
       '<div class="dg"><span><b>2010020187</b><br><small>Cốc 10" 2G-IQP trắng · số lượng 1</small></span><span class="st da">Đủ hàng</span></div>'
       '<p class="lu">Khu vực MN3 còn 4. Đơn được duyệt ngay khi gửi.</p></div>'
       '<div class="ft"><span>Huỷ</span><span class="on">Gửi đơn</span></div></div>')

BRD = {
    "ten": "Đơn chưa thanh toán không giữ hàng",
    "ban": 1, "ngay": "28/12/2026", "lan": "đầy đủ", "ma_may": "TDH-074",
    "thay": "Bản đầu", "trang_thai": "Đã chốt nội dung · chờ Giám đốc duyệt",
    "phu": "App Đặt linh kiện 3T › tạo đơn, duyệt tiền, hàng về. Số tồn và mã đơn lấy từ trường hợp thật ngày 28/12/2026; hình thể hiện kết quả theo quy tắc mới, tên người là minh hoạ.",
    "hien_trang": [
        "Đơn đặt trước giữ hàng trước, <b>kể cả đơn thiếu hàng và chưa trả tiền</b>.",
        "Trường hợp thật: mã <b>2010020187</b>, khu vực MN3, kho còn <b>9 cái</b>. Đơn DDH-012862 đặt <b>50 cái</b> từ 24/12, chưa trả tiền, vẫn giữ chỗ cả 50.",
        "Sáng 28/12, đơn đặt <b>5 cái</b> (DDH-013293) và <b>1 cái</b> (DDH-013304) đều bị báo “kho còn 0”, dù kho có hàng. Kho phải xác nhận tay đơn 1 cái; đơn 5 cái đã bị huỷ.",
        "Đến chiều 28/12 toàn hệ thống có 17 đơn “Chờ thanh toán”; đơn cũ nhất từ 17/10/2026.",
    ],
    "khung_chung": "<b>Khung chung:</b> đơn nào được giữ hàng?"
                   "<br>1. <b>Chờ thanh toán</b> (thiếu hàng, chưa trả tiền): <b>không giữ</b> — đây là chỗ thay đổi."
                   "<br>2. Đủ hàng, đã duyệt, đang chờ KTV chuyển tiền: vẫn giữ."
                   "<br>3. Đã trả tiền nhưng thiếu hàng (Chờ hàng): vẫn giữ, đơn đặt trước được xếp trước."
                   "<br>Áp dụng ở mọi nơi tính tồn: tạo đơn, xác nhận tiền, hàng về, số tồn gửi sang app khác. Không thêm màn hình hay nút mới.",
    "cot_buoc": ["#", "Bước", "Ai", "Ở đâu", "Khi nào", "Trạng thái khi xong"],
    "buoc": [
        {"so": 1, "ten": "KTV đặt đơn, hệ thống xét tồn", "mo_ta": "không trừ đơn chưa trả tiền",
         "ai": "<b>KTV</b> hoặc người đặt hộ", "o_dau_ngan": "Đơn hàng · Tạo đơn", "han": "lúc đặt đơn",
         "o_dau": "App Đặt linh kiện › <kbd>＋ Tạo đơn</kbd>", "khi_nao": "Mỗi lần đặt đơn mua hoặc công nợ",
         "trang_thai": "Đủ hàng: Đã duyệt", "app_ghi": "Số tồn đã xét và kết quả",
         "thao_tac": ["Chọn linh kiện, số lượng như hiện nay ⇒ <kbd>Gửi đơn</kbd>.",
                      "Hệ thống lấy tồn kho, trừ các đơn đang giữ hàng, <b>bỏ qua đơn Chờ thanh toán</b>.",
                      "Đủ ⇒ duyệt ngay, vào phiếu xuất. Thiếu ⇒ Chờ thanh toán hoặc Chờ hàng như hiện nay."],
         "ghi_lai": ["Nhật ký đơn: “kho công ty khu vực MN3 còn 9, đặt 5 — đủ hàng”.",
                     "Đơn 50 cái vẫn ở Chờ thanh toán, không bị huỷ hay đổi gì."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 1 — máy tính", "html": MK1, "chu_thich": "Cùng tình huống sáng 28/12 theo quy tắc mới: hai đơn nhỏ được duyệt ngay."},
             {"tieu_de": "Màn hình bước 1 — điện thoại", "html": MB1, "chu_thich": "KTV đặt hàng như cũ, chỉ khác kết quả xét tồn."}]},
        {"so": 2, "ten": "Đơn cũ trả tiền, hệ thống xét lại", "mo_ta": "không cấp trùng hàng đã giao cho đơn khác",
         "ai": "<b>Kế toán</b>", "o_dau_ngan": "Phiếu xuất · xác nhận tiền", "han": "khi nhận tiền",
         "o_dau": "Phiếu xuất › xác nhận tiền KTV chuyển", "khi_nao": "KTV của đơn Chờ thanh toán đã chuyển đủ tiền",
         "trang_thai": "Đã duyệt hoặc Chờ hàng", "app_ghi": "Số tồn lúc xét lại và kết quả",
         "thao_tac": ["Kế toán xác nhận tiền như hiện nay.",
                      "Hệ thống xét lại tồn, <b>trừ cả hàng đã cấp cho đơn đặt sau</b>.",
                      "Đủ ⇒ duyệt. Thiếu ⇒ Chờ hàng, mở việc cho Kho, đơn giữ số tiền đã trả."],
         "ghi_lai": ["Nhật ký đơn: “kho còn 3, đặt 50 — chuyển chờ hàng”.",
                     "Từ lúc này đơn <b>được giữ chỗ</b>, hàng về thì xếp theo thứ tự đặt."],
         "man_hinh": [{"tieu_de": "Màn hình bước 2 — máy tính", "html": MK2, "chu_thich": "Đơn 50 cái trả tiền xong chuyển sang Chờ hàng, không lấy lại 6 cái đã cấp."}]},
    ],
    "phan_quyen": {"tieu_de": "Phân quyền (giữ như hiện nay)", "cot": ["Vai", "Làm gì", "Thay đổi", "Cài thế nào"],
                   "dong": [["<b>KTV</b>", "Đặt đơn", "Không đổi quyền", "—"], ["<b>Kế toán</b>", "Xác nhận tiền", "Không đổi quyền", "—"],
                            ["<b>Kho</b>", "Xác nhận hàng về, tách đơn", "Không đổi quyền; bớt việc xác nhận tay", "—"]]},
    "anh_huong": [
        ("Không thay đổi", "Giá, công nợ, chiết khấu, các bước duyệt, phân quyền. Đơn cũ không bị sửa hay huỷ."),
        ("Cần lưu ý", "Đơn lớn chưa trả tiền có thể mất phần hàng đang có và chờ lâu hơn. Đơn <b>đã trả tiền</b> mà thiếu hàng vẫn giữ chỗ, nên vẫn có thể chặn đơn nhỏ; muốn tránh thì tách đơn."),
        ("Hệ thống liên quan", "Chỉ sửa app Đặt linh kiện. Số tồn khả dụng gửi sang app khác qua API tính theo quy tắc mới. Không đổi cơ sở dữ liệu."),
        ("Chi phí", "Không phát sinh dịch vụ ngoài."),
        ("Thời gian", "Code đã viết và thử ở máy (11 tình huống đạt); chưa đưa lên bản thật. Có mã duyệt thì đưa lên được ngay."),
        ("Cách kiểm", "Tồn 9, có đơn 50 chưa trả tiền ⇒ đặt 1 cái được duyệt · đơn 50 trả tiền mà thiếu ⇒ Chờ hàng · hàng đã cấp cho đơn sau ⇒ không cấp lại cho đơn trước · "
                      "đơn đủ hàng đang chờ chuyển tiền ⇒ vẫn giữ chỗ · hàng về ⇒ đơn Chờ hàng được duyệt, không bị đơn chưa trả tiền chặn."),
    ],
    "da_chot": {"ngay": "28/12/2026", "y": ["Đơn chưa thanh toán thì <b>không giữ chỗ</b> nữa (chủ hệ thống)."]},
}
