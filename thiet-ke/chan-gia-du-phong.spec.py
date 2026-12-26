# BRD "Chặn nhập tay giá dự phòng khi KTV vượt hạn mức" — dựng: python ~/.claude/mau-BRD/dung_brd.py thiet-ke/chan-gia-du-phong.spec.py thiet-ke/chan-gia-du-phong.html
# Bản 3 (26/12/2026): chủ hệ thống chốt chặn cả đơn MUA HÀNG — hết câu cần chốt.
# Bản 2 (26/12/2026): chủ hệ thống chốt câu 1 = A (người nhập tự ghi lý do là qua) — bỏ bước Admin duyệt. Bản cũ: chan-gia-du-phong-v1.html.
# Bản 1 (26/12/2026). Số liệu thật lấy CHỈ ĐỌC từ D1 production ngày 26/12/2026; tên người, mã phiếu trong hình là minh hoạ.


def rail(on):
    it = lambda t: f'<div class="it{" on" if t == on else ""}">{t}</div>'
    return ('<div class="rail" style="background:linear-gradient(#0a84ff,#0050b3)"><div class="lg"></div>'
            + it("Đơn hàng") + it("Phiếu xuất") + it("Bảng giá") + it("Cài đặt") + '</div>')


def menu(on):
    m = lambda t, n="": f'<div class="m sub{" on" if t == on else ""}">{t}{f" <span class=n>{n}</span>" if n else ""}</div>'
    return ('<div class="menu2"><h4>Phiếu xuất kho</h4><div class="mo-ta">Theo bước xử lý</div><div class="nh">Phiếu</div>'
            + m("Đang tạo phiếu", "12") + m("Chờ Kế toán", "5") + m("Đã chốt xong đơn xuất") + '</div>')


def khung(on, tieu_de, loc, trong):
    return ('<div class="mk">' + rail("Phiếu xuất") + menu(on) + f'<div class="main"><div class="hdr"><h2>{tieu_de}</h2><div>{loc}</div></div>' + trong + '</div></div>')


def pop(tieu_de, trong, nut, rong=600):
    return (f'<div class="fs"><div class="pop" style="max-width:{rong}px;margin:0 auto"><div class="ph"><b>{tieu_de}</b><span>×</span></div>'
            f'<div class="pb">{trong}</div><div class="pf">{nut}</div></div></div>')


HAN_MUC = ('<table class="lon"><tr><th>Hạn mức</th><th class="r">Đã dùng</th><th class="r">Còn lại</th><th class="r">Phiếu này</th><th class="r">Vượt</th></tr>'
           '<tr><td>10.000.000đ</td><td class="r">8.783.100đ</td><td class="r"><b>1.216.900đ</b></td><td class="r">1.590.000đ</td><td class="r"><span class="st toi">373.100đ</span></td></tr></table>')

CHAN = ('<div class="the hoi" style="margin:0 0 8px"><b>⛔ KTV đã vượt hạn mức dự phòng — cần ghi lý do mới lưu được</b><br>'
        '<small>Bộ lõi Smax HP 6.2 × 3: giá hệ thống tính 1.221.000đ, giá vừa nhập 530.000đ (thấp hơn 691.000đ / bộ, cả đơn 2.073.000đ).</small></div>')

MK1 = khung("Đang tạo phiếu", "Phiếu xuất kho", '<span class="chip">KTV ▾</span><span class="chip">Khu vực ▾</span>',
            pop("Sửa giá chốt · DDH-minh-hoa", CHAN + HAN_MUC
                + '<p class="lu">Lý do dùng giá này (bắt buộc)</p><div class="in">Trưởng bộ phận đồng ý bán giá dự phòng cho đợt lắp tháng 12…</div>',
                '<span class="btn">Giữ giá hệ thống</span><span class="btn p">Lưu giá này</span>', 640))

MB1 = ('<div class="mb"><div class="top"><span>Sửa giá chốt</span><span>×</span></div><div style="padding:8px">' + CHAN
       + '<div class="dg"><span><b>Còn lại 1.216.900đ</b><br><small>Hạn mức 10.000.000đ · đã dùng 8.783.100đ</small></span><span class="st toi">Vượt 373.100đ</span></div>'
         '<div class="in">Lý do dùng giá này (bắt buộc)…</div></div>'
         '<div class="ft"><span>Giữ giá hệ thống</span><span class="on">Lưu giá này</span></div></div>')

NHAT_KY = ('<div class="dg"><span><b>Nguyễn A (Kế toán)</b> · 23/12/2026 15:10<br><small>⚠ Giá ngoại lệ hạn mức: 1.221.000đ → 530.000đ / bộ (cả đơn giảm 2.073.000đ), KTV vượt 373.100đ. '
           'Lý do: Trưởng bộ phận đồng ý bán giá dự phòng cho đợt lắp tháng 12.</small></span></div>')

MK2 = khung("Đang tạo phiếu", "Phiếu xuất kho", '<span class="chip">KTV ▾</span><span class="chip">Khu vực ▾</span>',
            pop("PMH-minh-hoa · Đang tạo phiếu", '<div>Tiền cần chuyển: <b>1.590.000đ</b> <span class="st toi">⚠ Giá ngoại lệ hạn mức</span></div><p class="lu">Lịch sử xử lý</p>' + NHAT_KY,
                '<span class="btn">Đóng</span>'))


BRD = {
    "ten": "Chặn nhập tay giá dự phòng khi KTV vượt hạn mức",
    "ban": 3, "ngay": "26/12/2026", "lan": "đầy đủ", "ma_may": "TDH-071 · 3TNV-2601368",
    "thay": "Thay bản 2", "trang_thai": "Đã duyệt 26/12/2026 · đã làm v1.643",
    "phu": "App Đặt hàng linh kiện 3T › Phiếu xuất kho và chi tiết đơn. Số tiền trong hình lấy từ trường hợp thật ngày 23/12/2026; tên người và mã phiếu là minh hoạ.",
    "hien_trang": [
        "Khi KTV vượt hạn mức dự phòng, app tự tính theo giá thường. Nhưng ô <b>Giá chốt</b> cho nhập tay giá thấp hơn, <b>không kiểm hạn mức, không hỏi lý do</b>.",
        "Trường hợp thật 23/12/2026: KTV còn 1.216.900đ hạn mức, đặt 3 bộ lõi. App tính 3.663.000đ; giá chốt nhập tay kéo xuống 1.590.000đ (giảm 2.073.000đ).",
        "Từ 04/11 đến 24/12/2026: <b>162 đơn MUA DỰ TRỮ của 11 KTV</b> có giá chốt nhập tay đúng bằng giá dự phòng trong khi app không tự áp giá đó. "
        "Không có lý do lưu lại nên không biết đơn nào được đồng ý, đơn nào nhập nhầm.",
    ],
    "khung_chung": "<b>Khung chung:</b> app chặn và hỏi lý do ở 2 trường hợp:<br>1. Đơn <b>MUA DỰ TRỮ</b>: KTV <b>không còn đủ hạn mức</b> cho cả phiếu và giá nhập <b>thấp hơn giá hệ thống tính</b>."
                   "<br>2. Đơn <b>MUA HÀNG</b>: giá nhập <b>bằng hoặc thấp hơn giá dự phòng</b> của linh kiện và thấp hơn giá hệ thống tính, dù KTV còn hạn mức."
                   "<br>Ngoài 2 trường hợp này ⇒ nhập giá như hiện nay; linh kiện chưa có giá dự phòng thì không xét trường hợp 2.<br>Áp cho <b>mọi chỗ nhập được giá</b>: sửa giá chốt ở đơn, sửa tiền từng dòng ở phiếu, "
                   "đổi loại chiết khấu kèm giá, đổi hàng loạt. Kiểm ở máy chủ nên không lách được bằng màn khác.",
    "cot_buoc": ["#", "Bước", "Ai", "Ở đâu", "Khi nào", "Trạng thái khi xong"],
    "buoc": [
        {"so": 1, "ten": "Nhập giá, bị chặn, ghi lý do", "mo_ta": "app cho thấy vượt bao nhiêu và hỏi lý do",
         "ai": "<b>Kế toán · Tác nghiệp</b>", "o_dau_ngan": "Phiếu xuất kho · chi tiết đơn", "han": "lúc sửa giá",
         "o_dau": "Phiếu đang tạo › dòng đơn › <kbd>Sửa giá chốt</kbd>", "khi_nao": "Khi giá nhập rơi vào 1 trong 2 trường hợp ở khung chung",
         "trang_thai": "Đã lưu giá, có lý do", "app_ghi": "Giá cũ và mới, mức vượt, lý do, người, giờ",
         "thao_tac": ["Mở phiếu ⇒ <kbd>Sửa giá chốt</kbd> ⇒ nhập giá ⇒ <kbd>Lưu</kbd>.",
                      "App chặn. Đơn MUA DỰ TRỮ hiện bảng hạn mức · đã dùng · còn lại · phiếu này · vượt; đơn MUA HÀNG hiện giá hệ thống · giá dự phòng · giá vừa nhập.",
                      "Không có lý do ⇒ <kbd>Giữ giá hệ thống</kbd>, xong.",
                      "Có lý do ⇒ ghi vào ô ⇒ <kbd>Lưu giá này</kbd>. Để trống thì không lưu được. Đổi hàng loạt: ghi 1 lý do chung cho các đơn bị chặn."],
         "ghi_lai": ["Giá mới áp ngay, tiền phiếu tính lại. Chưa bấm lưu thì đơn giữ giá hệ thống.",
                     "Nhật ký của đơn và của phiếu ghi: giá cũ → mới, mức vượt, lý do, người nhập.",
                     "Phiếu có nhãn <b>⚠ Giá ngoại lệ hạn mức</b> (MUA DỰ TRỮ) hoặc <b>⚠ Giá dự phòng nhập tay</b> (MUA HÀNG) để người xem sau biết ngay. Đổi giá hoặc tăng số lượng lần nữa thì phải ghi lý do lại."],
         "man_hinh": [
             {"tieu_de": "Màn hình bước 1 — máy tính", "html": MK1, "chu_thich": "Bảng cho thấy ngay vì sao bị chặn; nút an toàn là “Giữ giá hệ thống”."},
             {"tieu_de": "Màn hình bước 1 — điện thoại", "html": MB1, "chu_thich": "Cùng nội dung, dạng tấm trượt; 2 nút ở thanh đáy."},
             {"tieu_de": "Sau khi lưu — nhãn và nhật ký trên phiếu", "html": MK2, "chu_thich": "Nhãn cảnh báo cạnh tiền phiếu; lý do nằm trong lịch sử xử lý."}]},
    ],
    "phan_quyen": {"tieu_de": "Phân quyền", "cot": ["Vai", "Làm gì", "Quyền đặc biệt", "Cài thế nào"],
                   "dong": [["<b>Kế toán · Tác nghiệp · Admin</b>", "Sửa giá như hiện nay; rơi vào 2 trường hợp trên thì phải ghi lý do mới lưu được", "Không cần người khác duyệt", "Theo quyền hiện có"],
                            ["KTV", "Chỉ thấy tiền cần chuyển, không thấy lý do nội bộ", "—", "Không đổi"]]},
    "anh_huong": [
        ("Không thay đổi", "Cách tính hạn mức, giá dự phòng, chiết khấu. KTV vượt hạn mức <b>vẫn đặt được</b> theo giá thường. Đơn cũ đã có giá chốt giữ nguyên, không tính lại."),
        ("Hệ thống liên quan", "Chỉ app Đặt hàng linh kiện. Thêm 1 bảng lưu lý do, tách khỏi nhật ký để KTV không xem được. Không đổi file MISA hay phần nối app khác."),
        ("Chi phí", "Không phát sinh dịch vụ ngoài."),
        ("Thời gian", "1 phần việc, làm ngay sau khi có mã MAY đã duyệt."),
        ("Cách kiểm", "MUA DỰ TRỮ còn đủ hạn mức ⇒ sửa giá như cũ · MUA HÀNG nhập giá cao hơn giá dự phòng ⇒ như cũ · MUA HÀNG nhập ≤ giá dự phòng ⇒ bị chặn · MUA DỰ TRỮ vượt + giá thấp hơn ⇒ bị chặn ở cả 4 chỗ nhập giá · thiếu lý do ⇒ không lưu được · "
                      "có lý do ⇒ tiền phiếu đúng giá nhập, nhật ký + nhãn đủ · Giữ giá hệ thống ⇒ tiền không đổi · KTV không thấy lý do."),
    ],
    "da_chot": {"ngay": "26/12/2026", "y": ["Khi KTV vượt hạn mức: <b>chặn</b> nhập tay giá dự phòng, muốn qua <b>phải có lý do</b>.",
        "Người nhập <b>tự ghi lý do là qua</b>, không cần Admin duyệt (câu 1 bản 1 = A).",
        "Chặn <b>cả đơn MUA HÀNG</b> nhập bằng hoặc thấp hơn giá dự phòng (câu 2 bản 1 = B). Từ 01/11 đã có 40 đơn như vậy."]},
    "ban_cu": ['<a href="chan-gia-du-phong-v1.html">bản 1 (26/12/2026, có bước Admin duyệt)</a>', '<a href="chan-gia-du-phong-v2.html">bản 2 (26/12/2026, chưa chốt đơn MUA HÀNG)</a>'],
}
