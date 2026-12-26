# BRD "Chặn nhập tay giá dự phòng khi KTV vượt hạn mức" — dựng: python ~/.claude/mau-BRD/dung_brd.py thiet-ke/chan-gia-du-phong.spec.py thiet-ke/chan-gia-du-phong.html
# Bản 1 (26/12/2026). Số liệu thật lấy CHỈ ĐỌC từ D1 production ngày 26/12/2026; tên người, mã phiếu trong hình là minh hoạ.


def rail(on):
    it = lambda t: f'<div class="it{" on" if t == on else ""}">{t}</div>'
    return ('<div class="rail" style="background:linear-gradient(#0a84ff,#0050b3)"><div class="lg"></div>'
            + it("Đơn hàng") + it("Phiếu xuất") + it("Bảng giá") + it("Cài đặt") + '</div>')


def menu(on):
    m = lambda t, n="": f'<div class="m sub{" on" if t == on else ""}">{t}{f" <span class=n>{n}</span>" if n else ""}</div>'
    return ('<div class="menu2"><h4>Phiếu xuất kho</h4><div class="mo-ta">Theo bước xử lý</div><div class="nh">Phiếu</div>'
            + m("Đang tạo phiếu", "12") + m("Chờ Kế toán", "5") + m("Đã chốt xong đơn xuất")
            + '<div class="nh">Cần duyệt</div>' + m("Ngoại lệ hạn mức", "2") + '</div>')


def khung(on, tieu_de, loc, trong):
    return ('<div class="mk">' + rail("Phiếu xuất") + menu(on) + f'<div class="main"><div class="hdr"><h2>{tieu_de}</h2><div>{loc}</div></div>' + trong + '</div></div>')


def pop(tieu_de, trong, nut, rong=600):
    return (f'<div class="fs"><div class="pop" style="max-width:{rong}px;margin:0 auto"><div class="ph"><b>{tieu_de}</b><span>×</span></div>'
            f'<div class="pb">{trong}</div><div class="pf">{nut}</div></div></div>')


HAN_MUC = ('<table class="lon"><tr><th>Hạn mức</th><th class="r">Đã dùng</th><th class="r">Còn lại</th><th class="r">Phiếu này</th><th class="r">Vượt</th></tr>'
           '<tr><td>10.000.000đ</td><td class="r">8.783.100đ</td><td class="r"><b>1.216.900đ</b></td><td class="r">1.590.000đ</td><td class="r"><span class="st toi">373.100đ</span></td></tr></table>')

CHAN = ('<div class="the hoi" style="margin:0 0 8px"><b>⛔ KTV đã vượt hạn mức dự phòng — không lưu được giá này</b><br>'
        '<small>Bộ lõi Smax HP 6.2 × 3: giá hệ thống tính 1.221.000đ, giá vừa nhập 530.000đ (thấp hơn 691.000đ / bộ, cả đơn 2.073.000đ).</small></div>')

MK1 = khung("Đang tạo phiếu", "Phiếu xuất kho", '<span class="chip">KTV ▾</span><span class="chip">Khu vực ▾</span>',
            pop("Sửa giá chốt · DDH-minh-hoa", CHAN + HAN_MUC
                + '<p class="lu">Lý do xin ngoại lệ (bắt buộc)</p><div class="in">Trưởng bộ phận đồng ý bán giá dự phòng cho đợt lắp tháng 12…</div>',
                '<span class="btn">Giữ giá hệ thống</span><span class="btn p">Gửi xin ngoại lệ</span>', 640))

MB1 = ('<div class="mb"><div class="top"><span>Sửa giá chốt</span><span>×</span></div><div style="padding:8px">' + CHAN
       + '<div class="dg"><span><b>Còn lại 1.216.900đ</b><br><small>Hạn mức 10.000.000đ · đã dùng 8.783.100đ</small></span><span class="st toi">Vượt 373.100đ</span></div>'
         '<div class="in">Lý do xin ngoại lệ (bắt buộc)…</div></div>'
         '<div class="ft"><span>Giữ giá hệ thống</span><span class="on">Gửi xin ngoại lệ</span></div></div>')

BANG2 = ('<table class="lon"><tr><th>Phiếu / đơn</th><th>KTV</th><th class="r">Giá hệ thống</th><th class="r">Giá xin</th><th class="r">Giảm</th><th class="r">Vượt hạn mức</th><th>Lý do</th><th>Người xin</th></tr>'
         '<tr><td>PMH-minh-hoa<br><small>DDH-minh-hoa</small></td><td>Trần B</td><td class="r">3.663.000đ</td><td class="r">1.590.000đ</td><td class="r"><b>2.073.000đ</b></td><td class="r">373.100đ</td><td>TBP đồng ý đợt tháng 12</td><td>Nguyễn A (Kế toán)</td></tr>'
         '<tr><td>PMH-minh-hoa-2<br><small>DDH-minh-hoa-2</small></td><td>Lê C</td><td class="r">388.200đ</td><td class="r">210.000đ</td><td class="r"><b>178.200đ</b></td><td class="r">95.000đ</td><td>Đơn cũ đặt trước khi hết hạn mức</td><td>Nguyễn A (Kế toán)</td></tr></table>')

MK2 = khung("Ngoại lệ hạn mức", "Ngoại lệ hạn mức dự phòng", '<span class="chip">🔍 Tìm</span><span class="chip">KTV ▾</span><span class="chip">Người xin ▾</span><span class="btn">Excel</span>',
            '<p class="lu">2 yêu cầu chờ duyệt</p>' + BANG2 + '<div class="bar"><span class="btn">Từ chối (ghi lý do)</span><span class="btn p">Duyệt giá này</span></div>')

MB2 = ('<div class="mb"><div class="top"><span>Ngoại lệ hạn mức</span><span class="chip on">2</span></div><div style="padding:8px">'
       '<div class="dg"><span><b>Trần B · giảm 2.073.000đ</b><br><small>3.663.000đ → 1.590.000đ · vượt 373.100đ<br>“TBP đồng ý đợt tháng 12” — Nguyễn A</small></span><span class="st toi">Chờ duyệt</span></div></div>'
       '<div class="ft"><span>Từ chối</span><span class="on">Duyệt giá này</span></div></div>')

BRD = {
    "ten": "Chặn nhập tay giá dự phòng khi KTV vượt hạn mức",
    "ban": 1, "ngay": "26/12/2026", "lan": "đầy đủ", "ma_may": "",
    "thay": "Bản đầu", "trang_thai": "Chờ chốt",
    "phu": "App Đặt hàng linh kiện 3T › Phiếu xuất kho và chi tiết đơn. Số tiền trong hình lấy từ trường hợp thật ngày 23/12/2026; tên người và mã phiếu là minh hoạ.",
    "hien_trang": [
        "Khi KTV vượt hạn mức dự phòng, app tự tính theo giá thường. Nhưng ô <b>Giá chốt</b> cho nhập tay giá thấp hơn, <b>không kiểm hạn mức, không hỏi lý do</b>.",
        "Trường hợp thật 23/12/2026: KTV còn 1.216.900đ hạn mức, đặt 3 bộ lõi. App tính 3.663.000đ; giá chốt nhập tay kéo xuống 1.590.000đ (giảm 2.073.000đ).",
        "Từ 04/11 đến 24/12/2026: <b>162 đơn MUA DỰ TRỮ của 11 KTV</b> có giá chốt nhập tay đúng bằng giá dự phòng trong khi app không tự áp giá đó. "
        "Không có lý do lưu lại nên không biết đơn nào được đồng ý, đơn nào nhập nhầm.",
    ],
    "khung_chung": "<b>Khung chung:</b> chỉ chặn khi đủ 3 điều kiện: đơn <b>MUA DỰ TRỮ</b> (đơn MUA HÀNG: chờ chốt câu 2) · KTV <b>không còn đủ hạn mức</b> cho cả phiếu · giá nhập <b>thấp hơn giá hệ thống tính</b>. "
                   "Còn đủ hạn mức hoặc nhập giá bằng / cao hơn ⇒ làm như hiện nay.<br>Áp cho <b>mọi chỗ nhập được giá</b>: sửa giá chốt ở đơn, sửa tiền từng dòng ở phiếu, "
                   "đổi loại chiết khấu kèm giá, đổi hàng loạt. Kiểm ở máy chủ nên không lách được bằng màn khác.",
    "cot_buoc": ["#", "Bước", "Ai", "Ở đâu", "Khi nào", "Trạng thái khi xong"],
    "buoc": [
        {"so": 1, "ten": "Nhập giá, bị chặn, ghi lý do", "mo_ta": "app cho thấy vượt bao nhiêu và hỏi lý do",
         "ai": "<b>Kế toán · Tác nghiệp</b>", "o_dau_ngan": "Phiếu xuất kho · chi tiết đơn", "han": "lúc sửa giá",
         "o_dau": "Phiếu đang tạo › dòng đơn › <kbd>Sửa giá chốt</kbd>", "khi_nao": "Khi nhập giá thấp hơn giá hệ thống cho KTV đã vượt hạn mức",
         "trang_thai": "Chờ duyệt ngoại lệ", "app_ghi": "Giá xin, lý do, người xin, giờ",
         "thao_tac": ["Mở phiếu ⇒ <kbd>Sửa giá chốt</kbd> ⇒ nhập giá ⇒ <kbd>Lưu</kbd>.",
                      "App chặn, hiện bảng: hạn mức · đã dùng · còn lại · phiếu này · vượt.",
                      "Không cần ngoại lệ ⇒ <kbd>Giữ giá hệ thống</kbd>, xong.",
                      "Cần ngoại lệ ⇒ ghi lý do ⇒ <kbd>Gửi xin ngoại lệ</kbd>. Để trống lý do thì không gửi được."],
         "ghi_lai": ["Đơn <b>vẫn giữ giá hệ thống</b> cho tới khi được duyệt; KTV chưa bị báo số tiền thấp.",
                     "Mẫu nhật ký: “Xin ngoại lệ hạn mức: 1.221.000đ → 530.000đ / bộ, vượt 373.100đ. Lý do: …”."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 1 — máy tính", "html": MK1, "chu_thich": "Bảng cho thấy ngay vì sao bị chặn; nút an toàn là “Giữ giá hệ thống”."},
             {"tieu_de": "Màn hình bước 1 — điện thoại", "html": MB1, "chu_thich": "Cùng nội dung, dạng tấm trượt; 2 nút ở thanh đáy."}]},
        {"so": 2, "ten": "Duyệt hoặc từ chối ngoại lệ", "mo_ta": "người duyệt khác người xin",
         "ai": "<b>Admin</b> (chờ chốt câu 1)", "o_dau_ngan": "Phiếu xuất kho › Ngoại lệ hạn mức", "han": "trong ngày",
         "o_dau": "Menu Phiếu xuất kho › <b>Ngoại lệ hạn mức</b>, hoặc bấm từ chuông thông báo", "khi_nao": "Khi có yêu cầu mới",
         "trang_thai": "Đã duyệt / Từ chối", "app_ghi": "Người duyệt, giờ, giá cũ và mới",
         "thao_tac": ["Mở <kbd>Ngoại lệ hạn mức</kbd>, xem tiền giảm, mức vượt và lý do.",
                      "<kbd>Duyệt giá này</kbd> ⇒ app áp giá, tính lại tiền phiếu, báo người xin.",
                      "<kbd>Từ chối</kbd> ⇒ ghi lý do ⇒ đơn giữ giá hệ thống, báo người xin."],
         "ghi_lai": ["Duyệt chỉ có hiệu lực cho <b>đúng đơn, đúng giá</b> đó. Đổi giá hoặc tăng số lượng thì phải xin lại.",
                     "Kế toán đã xác nhận tiền phiếu ⇒ không duyệt được nữa (giống luật sửa giá hiện nay)."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 2 — máy tính", "html": MK2, "chu_thich": "Bảng lọc và sắp xếp trên tiêu đề như các bảng khác; tải được Excel để rà soát."},
             {"tieu_de": "Màn hình bước 2 — điện thoại", "html": MB2, "chu_thich": "Mỗi yêu cầu 1 thẻ, tiền giảm hiện đầu tiên."}]},
    ],
    "phan_quyen": {"tieu_de": "Phân quyền", "cot": ["Vai", "Làm gì", "Quyền đặc biệt", "Cài thế nào"],
                   "dong": [["<b>Kế toán · Tác nghiệp</b>", "Sửa giá như hiện nay; vượt hạn mức thì gửi xin ngoại lệ", "Không tự duyệt yêu cầu của mình", "Theo quyền hiện có"],
                            ["<b>Admin</b>", "Duyệt / từ chối", "Người duyệt phải khác người xin", "Theo quyền Admin (chờ chốt câu 1)"],
                            ["KTV", "Không thấy yêu cầu ngoại lệ, chỉ thấy tiền cần chuyển", "—", "Không đổi"]]},
    "anh_huong": [
        ("Không thay đổi", "Cách tính hạn mức, giá dự phòng, chiết khấu. KTV vượt hạn mức <b>vẫn đặt được</b> theo giá thường. Đơn cũ đã có giá chốt giữ nguyên, không tính lại."),
        ("Hệ thống liên quan", "Chỉ app Đặt hàng linh kiện. Thêm 1 bảng lưu yêu cầu ngoại lệ. Không đổi file MISA hay phần nối app khác."),
        ("Chi phí", "Không phát sinh dịch vụ ngoài."),
        ("Thời gian", "Chưa ước; chốt sau khi xong mục “Còn cần chốt”."),
        ("Cách kiểm", "Còn đủ hạn mức ⇒ sửa giá như cũ · vượt + giá thấp hơn ⇒ bị chặn ở cả 4 chỗ nhập giá · thiếu lý do ⇒ không gửi được · tự duyệt ⇒ bị chặn · "
                      "duyệt ⇒ tiền phiếu đúng giá xin · từ chối ⇒ giữ giá hệ thống · Kế toán đã xác nhận tiền ⇒ không duyệt được."),
    ],
    "da_chot": {"ngay": "26/12/2026", "y": ["Khi KTV vượt hạn mức: <b>chặn</b> nhập tay giá dự phòng, muốn qua <b>phải có lý do</b>."]},
    "xin_chot": [
        "<b>Có lý do rồi thì ai cho qua?</b>"
        + ab("A · Người nhập tự ghi lý do là qua", "Kế toán ghi “TBP đồng ý” ⇒ giá 530.000đ áp ngay.",
             "Nhanh, nhưng một người vừa hạ giá vừa xác nhận tiền; chỉ rà lại được sau.",
             "B · Admin duyệt", "Kế toán ghi lý do ⇒ Admin bấm Duyệt ⇒ giá mới áp.",
             "Có người thứ hai kiểm trước khi KTV chuyển tiền. Chọn A thì bỏ bước 2.")
        + "Em đề xuất <b>B</b>. Anh/chị chọn A hay B?",
        "<b>Đơn MUA HÀNG nhập đúng giá dự phòng có chặn không?</b> Từ 01/11 có 40 đơn MUA HÀNG mang giá chốt bằng giá dự phòng. "
        + ab("A · Chỉ chặn đơn MUA DỰ TRỮ", "Đơn MUA HÀNG nhập 530.000đ ⇒ vẫn lưu được.",
             "Còn đường vòng: chọn MUA HÀNG rồi nhập giá dự phòng, và không trừ hạn mức.",
             "B · Chặn cả đơn MUA HÀNG", "Đơn MUA HÀNG nhập giá bằng hoặc thấp hơn giá dự phòng ⇒ cũng phải xin ngoại lệ, dù KTV còn hạn mức.",
             "Kín đường vòng; giá chốt khác vẫn nhập như cũ.")
        + "Em đề xuất <b>B</b>. Anh/chị chọn A hay B?",
    ],
}
