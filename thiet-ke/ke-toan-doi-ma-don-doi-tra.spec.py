# BRD "Kế toán đổi mã linh kiện trên đơn từ app đổi trả" — dựng: python ~/.claude/mau-BRD/dung_brd.py thiet-ke/ke-toan-doi-ma-don-doi-tra.spec.py thiet-ke/ke-toan-doi-ma-don-doi-tra.html
# Bản 3 (28/12/2026): thêm vai Kho được đổi mã ("cho phép cả kho"). Bản cũ: -v2.
# Bản 2 (28/12/2026): chủ hệ thống chốt B cả 2 câu (cảnh báo tồn, chỉ sửa app Đặt linh kiện). Bản cũ: ke-toan-doi-ma-don-doi-tra-v1.html.
# Bản 1 (28/12/2026). Số liệu thật lấy CHỈ ĐỌC từ D1 production trưa 28/12/2026; tên người và mã đơn trong hình là minh hoạ.


def rail(on):
    it = lambda t: f'<div class="it{" on" if t == on else ""}">{t}</div>'
    return ('<div class="rail" style="background:linear-gradient(#0a84ff,#0050b3)"><div class="lg"></div>'
            + it("Đơn hàng") + it("Phiếu xuất") + it("Bảng giá") + it("Cài đặt") + '</div>')


def menu(on):
    m = lambda t: f'<div class="m sub{" on" if t == on else ""}">{t}</div>'
    return ('<div class="menu2"><h4>Phiếu xuất kho</h4><div class="mo-ta">Theo bước xử lý</div><div class="nh">Phiếu</div>'
            + m("Đang tạo phiếu") + m("Chờ Kế toán") + m("Đã chốt xong đơn xuất") + '</div>')


def khung(trong):
    return ('<div class="mk">' + rail("Phiếu xuất") + menu("Đang tạo phiếu")
            + '<div class="main"><div class="hdr"><h2>Phiếu xuất kho</h2><div><span class="chip">Người nhận ▾</span><span class="chip">Khu vực ▾</span></div></div>'
            + trong + '</div></div>')


def pop(tieu_de, trong, nut, rong=600):
    return (f'<div class="fs"><div class="pop" style="max-width:{rong}px;margin:0 auto"><div class="ph"><b>{tieu_de}</b><span>×</span></div>'
            f'<div class="pb">{trong}</div><div class="pf">{nut}</div></div></div>')


FORM = ('<p class="lu">Tạo từ: App Bảo hành đổi trả · DX-minh-hoa</p>'
        '<div class="dg"><span><small>Mã đang đặt</small><br><b>2013100243</b> · Bình lạnh nhựa BN1L V2</span><span>× 1</span></div>'
        '<p class="lu">Mã linh kiện mới (bắt buộc)</p><div class="in">2013100504 · Bình lạnh nhựa 1L KAD-X59 R600a</div>'
        '<p class="lu">Tồn kho công ty khu vực của đơn: <b>đủ hàng</b></p>'
        '<p class="lu">Lý do đổi (bắt buộc)</p><div class="in">Kho giao mã thay thế, mã cũ hết hàng…</div>')

MK1 = khung(pop("Đổi mã linh kiện · DDH-minh-hoa", '<div style="padding:10px 16px">' + FORM.replace('</span><span>× 1', '</span> <span>× 1') + '</div>', '<span class="btn">Huỷ</span><span class="btn p">Lưu mã mới</span>', 560))

MB1 = ('<div class="mb"><div class="top"><span>Đổi mã linh kiện</span><span>×</span></div><div style="padding:8px">' + FORM
       + '</div><div class="ft"><span>Huỷ</span><span class="on">Lưu mã mới</span></div></div>')

CANH_BAO = ('<div style="padding:10px 16px"><div class="the hoi" style="margin:0"><b>⚠ Mã mới không đủ hàng</b><br>'
            '<small>Kho công ty khu vực của đơn còn 0, đơn cần 1. Vẫn lưu được; kiểm lại với Kho trước khi chốt xuất.</small></div></div>')
MK_CB = pop("Đổi mã linh kiện · DDH-minh-hoa", CANH_BAO, '<span class="btn">Chọn mã khác</span><span class="btn p">Vẫn lưu mã mới</span>', 560)

MK2 = pop("Chi tiết đơn bảo hành · Cấp linh kiện (app Bảo hành đổi trả)",
          '<table class="lon"><tr><th>Đề xuất</th><th>Mã linh kiện</th><th class="r">SL</th><th>Đơn đặt linh kiện</th><th>Trạng thái</th></tr>'
          '<tr><td>DX-minh-hoa</td><td><b>2013100504</b></td><td class="r">1</td><td>DDH-minh-hoa</td><td><span class="st dang">Đang tạo phiếu</span></td></tr></table>',
          '<span class="btn">Đóng</span>', 680)

BRD = {
    "ten": "Kế toán, Kho đổi mã linh kiện trên đơn từ app đổi trả",
    "ban": 3, "ngay": "28/12/2026", "lan": "đầy đủ", "ma_may": "TDH-073 · 3TNV-2601392",
    "thay": "Thay bản 2", "trang_thai": "Đã chốt 28/12/2026 · chủ hệ thống cho làm trước · v1.648",
    "phu": "App Đặt linh kiện 3T › Phiếu xuất kho và chi tiết đơn; app Bảo hành đổi trả nhận mã mới. Số liệu lấy trưa 28/12/2026; tên và mã đơn trong hình là minh hoạ.",
    "hien_trang": [
        "Kế toán đã đổi được mã linh kiện trên đơn thường khi phiếu còn <b>Đang tạo phiếu</b>. Từ 01/12/2026 Kế toán đã đổi mã trên <b>77 đơn</b>.",
        "Riêng đơn <b>tạo từ app Bảo hành đổi trả</b> thì bị khoá, vì luật cũ là tạo ở app nào chỉ sửa ở app đó. Hiện có 29 đơn loại này, 9 đơn còn đang xử lý.",
        "Trường hợp thật: phiếu <b>PCN-005121</b>. Kế toán trả phiếu về ngày 28/12 với lý do “đổi mã”. 3 đơn thường đổi được và đã chốt xuất; <b>8 đơn từ app đổi trả vẫn kẹt</b>.",
        "App đổi trả cũng không sửa được 8 đơn này: phiếu vẫn giữ mã đơn hàng và mã MISA nên hệ thống coi là Kế toán đã xử lý. <b>Đơn bị khoá ở cả hai app.</b>",
        "<b>Kho</b> là nơi biết mã thực giao, nhưng khi đơn đã vào phiếu thì Kho không có chỗ sửa mã, phải báo Kế toán.",
    ],
    "khung_chung": "<b>Khung chung:</b> mở khoá <b>đúng 1 ô: mã linh kiện</b>, khi đơn nằm trong phiếu <b>Đang tạo phiếu</b> (kể cả phiếu Kế toán vừa trả về)."
                   "<br><b>Kế toán và Kho</b> đều đổi được, cùng một nút, cùng phải ghi lý do.<br>Số lượng, loại đề xuất và ghi chú vẫn chỉ sửa ở app đổi trả."
                   "<br>Đơn <b>giữ nguyên số DDH và phiếu</b>, không huỷ rồi tạo lại. Phiếu đang <b>Chờ Kế toán</b> thì Kế toán trả về trước như hiện nay; phiếu đã chốt xuất thì không đổi được.",
    "cot_buoc": ["#", "Bước", "Ai", "Ở đâu", "Khi nào", "Trạng thái khi xong"],
    "buoc": [
        {"so": 1, "ten": "Đổi mã linh kiện", "mo_ta": "chọn mã mới, ghi lý do, lưu",
         "ai": "<b>Kế toán · Kho</b>", "o_dau_ngan": "Đặt linh kiện · chi tiết đơn", "han": "trước khi chốt xuất",
         "o_dau": "App Đặt linh kiện › phiếu › dòng đơn › <kbd>Đổi mã LK</kbd>", "khi_nao": "Mã trên đơn sai, hoặc kho giao mã khác",
         "trang_thai": "Đơn mang mã mới", "app_ghi": "Mã cũ → mã mới, lý do, người, giờ",
         "thao_tac": ["Phiếu đang <b>Chờ Kế toán</b> ⇒ Kế toán trả phiếu về trước (Kho không tự trả được). Phiếu <b>Đang tạo phiếu</b> ⇒ làm luôn.",
                      "Mở dòng đơn ⇒ <kbd>Đổi mã LK</kbd> ⇒ tìm và chọn mã mới.",
                      "Xem dòng tồn kho của mã mới. Không đủ hàng ⇒ app <b>cảnh báo, vẫn cho lưu</b>.",
                      "Ghi lý do ⇒ <kbd>Lưu mã mới</kbd>.",
                      "Phiếu đi tiếp như hiện nay: gửi Kế toán, Kế toán kiểm và chốt xuất. Kho đổi mã thì <b>Kế toán vẫn là người chốt cuối</b>."],
         "ghi_lai": ["Mã, tên và giá theo linh kiện mới; tiền phiếu tính lại theo cách tính hiện có.",
                     "Nhật ký đơn: “Mã LK 2013100243 → 2013100504”, lý do, người đổi, giờ.",
                     "App báo lỗi khi: thiếu lý do · mã không có trong danh mục · phiếu đã qua bước tạo."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 1 — máy tính", "html": MK1, "chu_thich": "Chỉ có ô mã mới và lý do; số lượng hiện để xem, không sửa được."},
             {"tieu_de": "Màn hình bước 1 — điện thoại", "html": MB1, "chu_thich": "Cùng nội dung, dạng tấm trượt."},
             {"tieu_de": "Khi mã mới không đủ tồn kho", "html": MK_CB, "chu_thich": "Chỉ cảnh báo, không chặn, vì số tồn có thể chưa cập nhật."}]},
        {"so": 2, "ten": "App đổi trả nhận mã mới", "mo_ta": "tự động, không ai phải bấm",
         "ai": "<b>Tự động</b>; NV sửa chữa · Admin BH xem", "o_dau_ngan": "Bảo hành đổi trả · chi tiết đơn", "han": "trong khoảng 15 phút",
         "o_dau": "App Bảo hành đổi trả › chi tiết đơn › <b>Cấp linh kiện</b>", "khi_nao": "Lượt đồng bộ 15 phút, hoặc ngay khi có người mở chi tiết đơn",
         "trang_thai": "Hai app cùng một mã", "app_ghi": "Mã linh kiện mới trên đề xuất DX",
         "thao_tac": ["NV sửa chữa mở chi tiết đơn ⇒ khối <b>Cấp linh kiện</b> đã hiện mã mới.",
                      "Khi nhận hàng, xác nhận <b>Đã nhận</b> như hiện nay."],
         "ghi_lai": ["Đề xuất DX vẫn nối với đúng đơn DDH cũ, chỉ đổi mã linh kiện.",
                     "Đường đồng bộ này <b>đang có sẵn</b>, không phải làm mới.",
                     "Người đổi và lý do xem ở nhật ký đơn bên app Đặt linh kiện; lịch sử bên app đổi trả không ghi thêm dòng."],
         "man_hinh": [{"tieu_de": "Màn hình bước 2 — app Bảo hành đổi trả", "html": MK2, "chu_thich": "Mã linh kiện trên đề xuất đã đổi theo đơn; số đơn DDH không đổi."}]},
    ],
    "phan_quyen": {"tieu_de": "Phân quyền", "cot": ["Vai", "Làm gì với đơn từ app đổi trả", "Thay đổi", "Cài thế nào"],
                   "dong": [["<b>Kế toán · Tác nghiệp · Admin</b>", "Đổi mã linh kiện khi phiếu Đang tạo phiếu", "<b>Mới</b>", "Theo quyền sửa đơn hiện có"],
                            ["<b>Kho</b>", "Đổi mã linh kiện khi phiếu Đang tạo phiếu; không sửa giá, số lượng, loại đề xuất", "<b>Mới</b>", "Theo quyền Kho hiện có (6 tài khoản)"],
                            ["NV sửa chữa · Admin BH", "Sửa mã, số lượng, ghi chú trên app đổi trả khi Kế toán chưa xử lý", "Không đổi", "—"],
                            ["KTV · Giám sát", "Xem", "Không đổi", "—"]]},
    "anh_huong": [
        ("Không thay đổi", "Cách tính giá, công nợ, chiết khấu; các bước duyệt; cách đổi mã trên đơn thường. Đơn chỉ xem đồng bộ từ luồng Sửa chữa tại kho vẫn khoá."),
        ("Cần lưu ý", "Đơn CÔNG NỢ SỬA CHỮA và MUA HÀNG SỬA CHỮA: đổi mã thì <b>số tiền đổi theo giá mã mới</b>. Đơn HỖ TRỢ SỬA CHỮA 0 ĐỒNG vẫn 0đ. 8 đơn đang kẹt đều là loại 0 đồng."),
        ("Hệ thống liên quan", "Chỉ sửa app Đặt linh kiện. App Bảo hành đổi trả dùng đường đồng bộ sẵn có. Không đổi cơ sở dữ liệu."),
        ("Chi phí", "Không phát sinh dịch vụ ngoài."),
        ("Thời gian", "1 phần việc: khoảng 15–30 phút Claude sửa và thử ở máy sau khi có mã duyệt; chưa tính thời gian chờ duyệt."),
        ("Cách kiểm", "Đơn đổi trả trong phiếu Đang tạo phiếu ⇒ Kế toán và Kho đều đổi được mã, giữ số DDH, nhật ký đủ · thiếu lý do ⇒ không lưu · mã mới không đủ tồn ⇒ có cảnh báo, vẫn lưu được · sửa số lượng, loại, ghi chú ⇒ vẫn bị chặn · "
                      "phiếu Chờ Kế toán hoặc đã chốt ⇒ bị chặn · đơn 0 đồng ⇒ tiền vẫn 0đ · mở đơn bên app đổi trả ⇒ thấy mã mới · đơn thường ⇒ Kế toán đổi mã như cũ, Kho không thấy nút · KTV, Giám sát ⇒ không thấy nút."),
    ],
    "da_chot": {"ngay": "28/12/2026", "y": [
        "Mã mới không đủ tồn kho: <b>cảnh báo, vẫn cho lưu</b> (câu 1 bản 1 = B).",
        "<b>Chỉ sửa app Đặt linh kiện</b>; chưa ghi việc đổi mã vào lịch sử đơn bên app đổi trả (câu 2 bản 1 = B).",
        "<b>Kho cũng được đổi mã</b>, nhưng <b>chỉ trên đơn từ app đổi trả</b>; đơn thường vẫn do Kế toán đổi."]},
    "ban_cu": ['<a href="ke-toan-doi-ma-don-doi-tra-v2.html">bản 2 (28/12/2026, chỉ Kế toán đổi mã)</a>', '<a href="ke-toan-doi-ma-don-doi-tra-v1.html">bản 1 (28/12/2026, còn 2 câu cần chốt)</a>'],
}
