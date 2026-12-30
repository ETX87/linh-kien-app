# BRD "KPI Kho: tỷ lệ thiếu hàng chốt lùi tới ngày 10 tháng sau" — dựng: python ~/.claude/mau-BRD/dung_brd.py thiet-ke/kpi-ty-le-thieu-hang.spec.py thiet-ke/kpi-ty-le-thieu-hang.html
# Bản 1 (30/12/2026). Số tháng 11/2026 tính thử CHỈ ĐỌC từ D1 production ngày 30/12/2026, chưa sửa code.


def rail():
    return ('<div class="rail" style="background:linear-gradient(#0a84ff,#0050b3)"><div class="lg"></div>'
            '<div class="it">Trang chủ</div><div class="it">Đơn hàng</div><div class="it on">Hệ thống</div></div>')


def menu():
    m = lambda t, on=False: f'<div class="m sub{" on" if on else ""}">{t}</div>'
    return ('<div class="menu2"><h4>Hệ thống</h4><div class="mo-ta">Báo cáo, cài đặt</div><div class="nh">Báo cáo</div>'
            + m("Báo cáo tốc độ xử lý") + m("BC KPIs tháng", True) + m("Quá hạn & vi phạm") + '</div>')


def the(mb, mn, mau_mb, mau_mn):
    o = lambda nhan, so, mau, phu: f'<div><small>{nhan}</small><br><b style="color:{mau};font-size:15px">{so}</b><br><small>{phu}</small></div>'
    return ('<div class="kv4" style="display:grid;grid-template-columns:repeat(2,1fr)">'
            + o("Thiếu hàng Miền Bắc", mb[0], mau_mb, f"{mb[1]} · mục tiêu ≤ 1,5%")
            + o("Thiếu hàng Miền Nam", mn[0], mau_mn, f"{mn[1]} · mục tiêu ≤ 2%") + '</div>')


XANH, DO = "#1f8f3a", "#c4161c"
TAM = the(("2,80%", "84 / 3.001 LK"), ("3,39%", "259 / 7.645 LK"), DO, DO)
CHOT = the(("1,13%", "33 / 2.915 LK"), ("0,71%", "54 / 7.576 LK"), XANH, XANH)


def man(nhan, the_so, them, bang=""):
    return ('<div class="mk">' + rail() + menu() + '<div class="main"><div class="hdr"><h2>BC KPIs tháng</h2><div><span class="chip">Tháng 11/2026 ▾</span>'
            + nhan + '<span class="btn">Tính lại</span><span class="btn p">Tải Excel</span></div></div>' + the_so + f'<p class="lu">{them}</p>' + bang + '</div></div>')


def dong(ten, tuan, b2b, may, le, thieu, bt, ve, tl, dam=False):
    o = lambda x: f"<b>{x}</b>" if dam else x
    return f'<tr><td>{o(ten)}</td><td>{tuan}</td>' + "".join(f'<td class="r">{o(x)}</td>' for x in (b2b, may, le, thieu, bt, ve, tl)) + '</tr>'


BANG = ('<table class="lon"><tr><th>Miền</th><th>Tuần đặt</th><th class="r">B2B</th><th class="r">Máy (mới)</th><th class="r">KH lẻ</th><th class="r">Còn thiếu</th>'
        '<th class="r">Bình thường</th><th class="r">Thiếu, đã về hàng</th><th class="r">Tỷ lệ thiếu</th></tr>'
        + dong("MB", "w45", 24, 3, 1, 21, 201, 54, "7,61%") + dong("MB", "w46", 37, 26, 11, 3, 532, 114, "0,46%")
        + dong("MB", "w47", 63, 2, 2, 1, 521, 51, "0,17%") + dong("MB", "w48", 50, 18, "4.751", 4, 412, 32, "0,89%")
        + dong("MB", "w49", 23, 6, 1, 4, 377, 588, "0,41%") + dong("MB Tổng", "", 197, 55, "4.766", 33, "2.043", 839, "1,13%", True)
        + dong("MN", "w45", 5, 9, 235, 3, 514, 167, "0,44%") + dong("MN", "w46", 27, 5, 628, 6, "2.827", 153, "0,20%")
        + dong("MN", "w47", 10, 7, 220, 4, "1.526", 106, "0,24%") + dong("MN", "w48", 10, 2, "1.437", 23, "1.339", 139, "1,53%")
        + dong("MN", "w49", 5, 3, 1, 18, 654, 97, "2,34%") + dong("MN Tổng", "", 57, 26, "2.521", 54, "6.860", 662, "0,71%", True) + '</table>')

MK1 = man('<span class="st dang">Tạm tính</span>', TAM, "Đơn đặt 01/11 – 30/11 · thiếu xét đến hết 30/11 · <b>chốt chính thức sau hết ngày 10/12/2026</b>")
MK2 = man('<span class="st da">Đã chốt</span>', CHOT, "Đơn đặt 01/11 – 30/11 · thiếu xét đến hết 10/12/2026 · không tính B2B, máy, KH lẻ, nhà máy hết hàng", BANG)
MB2 = ('<div class="mb"><div class="top"><span>BC KPIs · 11/2026</span><span class="st da">Đã chốt</span></div><div style="padding:8px">' + CHOT
       + '<p class="lu">Đơn đặt 01/11 – 30/11<br>Thiếu xét đến hết 10/12/2026</p></div><div class="ft"><span>Tính lại</span><span class="on">Tải Excel</span></div></div>')

VI_DU = ('<div class="bang"><table><tr><th>Đơn ví dụ (tháng 12/2026)</th><th>Tử số (thiếu)</th><th>Mẫu số (đã đặt)</th><th>Vì sao</th></tr>'
         '<tr><td>Đặt 28/12, 5 LK, thiếu hàng, <b>hàng về 06/01</b></td><td>0</td><td>5</td><td>Về trước hết ngày 10/01</td></tr>'
         '<tr><td>Đặt 28/12, 5 LK, <b>đến hết 10/01 vẫn chưa về</b></td><td>5</td><td>5</td><td>Còn thiếu lúc chốt</td></tr>'
         '<tr><td>Đặt <b>02/01</b>, 5 LK, thiếu hàng</td><td>—</td><td>—</td><td>Thuộc KPI tháng 01/2027</td></tr>'
         '<tr><td>Đặt 15/12, <b>1 máy</b> đổi mới, chưa có hàng</td><td>—</td><td>—</td><td>Đơn đặt máy không tính cho Kho</td></tr>'
         '<tr><td>Đặt 15/12, LK <b>B2B</b>, chưa có hàng</td><td>—</td><td>—</td><td>Đối tác không gửi hàng sang, không tính cho Kho</td></tr></table></div>')

SO_SANH = ('<div class="bang"><table><tr><th>Tháng 11/2026</th><th>Mục tiêu</th><th>Báo cáo đang lưu</th><th>Cách mới (hết 10/12)</th></tr>'
           '<tr><td><b>Miền Bắc</b></td><td>≤ 1,5%</td><td style="color:#c4161c">2,97%</td><td style="color:#1f8f3a"><b>1,13%</b> (33 / 2.915 LK, 13 đơn)</td></tr>'
           '<tr><td><b>Miền Nam</b></td><td>≤ 2%</td><td style="color:#c4161c">3,16%</td><td style="color:#1f8f3a"><b>0,71%</b> (54 / 7.576 LK, 43 đơn)</td></tr></table></div>'
           '<p class="phu">Tháng 10/2026 tính thử cùng cách: MB 3,81% (vẫn chưa đạt), MN 1,82% (đạt).</p>')

BRD = {
    "ten": "KPI Kho: tỷ lệ thiếu hàng chốt đến ngày 10 tháng sau",
    "ban": 1, "ngay": "30/12/2026", "lan": "đầy đủ",
    "thay": "Bản đầu", "trang_thai": "Chờ chốt · chưa có mã Mây",
    "phu": "App Đặt mua linh kiện › Hệ thống › BC KPIs tháng. Số trong hình là số thật tháng 11/2026, tính thử ngày 30/12/2026; app chưa thay đổi gì.",
    "hien_trang": [
        "Báo cáo đang chốt lúc hết ngày cuối tháng. KTV hay đặt dồn cuối tháng theo doanh thu, hàng chưa kịp về nên <b>bị tính là thiếu</b> dù vài ngày sau đã có.",
        "Tháng 11/2026: báo cáo đang lưu ghi MB <b>2,97%</b>, MN <b>3,16%</b>, cả hai đều vượt mục tiêu (1,5% và 2%).",
        "Báo cáo đang đếm đơn <b>Kho xuất trong tháng</b> cộng đơn tồn, nên lẫn đơn đặt từ tháng trước; chưa đúng nghĩa “số LK thiếu trên số LK đã đặt”.",
        "<b>Đơn đặt máy</b> (đổi máy mới) đang tính vào KPI Kho. Tháng 11 có 81 máy, trong đó 23 máy từng có phiếu thiếu. LK B2B thì đã loại sẵn.",
    ],
    "khung_chung": "<b>Công thức mới, tháng N:</b><br><b>Tỷ lệ thiếu hàng = SL linh kiện còn thiếu đến hết ngày 10 tháng N+1 ÷ tổng SL linh kiện đặt trong tháng N</b>"
                   "<br><br><b>Đơn được tính:</b> đơn mua và công nợ, đặt từ ngày 1 đến hết ngày cuối tháng N."
                   "<br><b>Bỏ khỏi cả tử số và mẫu số:</b> LK B2B · đơn đặt máy (Phân loại = “Máy”) · khách lẻ · đơn đã huỷ / từ chối · lý do “Do nhà máy hết hàng”."
                   "<br><b>Đã về hàng thì không tính thiếu:</b> Kho đã xuất, Kho đã xác nhận hàng về, hoặc đơn đã vào phiếu xuất, trước lúc chốt.",
    "cot_buoc": ["#", "Bước", "Ai", "Ở đâu", "Khi nào", "Trạng thái"],
    "buoc": [
        {"so": 1, "ten": "Xem số tạm tính", "mo_ta": "theo dõi trước khi chốt",
         "ai": "<b>Kho · Quản lý · văn phòng</b>", "o_dau_ngan": "BC KPIs tháng", "han": "đến hết ngày 10 tháng N+1",
         "o_dau": "Hệ thống › <b>BC KPIs tháng</b> › KPIs Kho", "khi_nao": "Trong tháng N và 10 ngày đầu tháng N+1",
         "trang_thai": "Tạm tính", "app_ghi": "Bản chụp tạm: số liệu đến hết hôm trước, giờ tạo, người tạo",
         "thao_tac": ["Mở <kbd>BC KPIs tháng</kbd>, chọn tháng.",
                      "Nhãn <b>Tạm tính</b> nằm cạnh tháng, kèm ngày sẽ chốt chính thức.",
                      "Muốn số mới nhất ⇒ <kbd>Tính lại</kbd>.",
                      "Tải Excel lúc này ⇒ đầu file cũng ghi “TẠM TÍNH”."],
         "ghi_lai": ["Thiếu hàng xét đến hết ngày hôm trước.", "Sang tháng N+1, đơn mới đặt không bị cộng vào tháng N."],
         "man_hinh": [{"tieu_de": "Màn hình bước 1 — máy tính", "html": MK1,
                       "chu_thich": "Tháng 11 nếu mở ngày 01/12: MB 2,80%, MN 3,39%, chưa phải số chốt."}]},
        {"so": 2, "ten": "Xem số chốt và tải Excel", "mo_ta": "dùng để đánh giá KPI",
         "ai": "<b>Kho · Quản lý · văn phòng</b>", "o_dau_ngan": "BC KPIs tháng", "han": "từ ngày 11 tháng N+1",
         "o_dau": "Hệ thống › <b>BC KPIs tháng</b> › <kbd>Tải Excel</kbd>", "khi_nao": "Từ 00:00 ngày 11 tháng N+1",
         "trang_thai": "Đã chốt", "app_ghi": "Bản chụp chốt: mốc chốt, giờ tạo, người tạo",
         "thao_tac": ["Mở tháng cần đánh giá ⇒ nhãn <b>Đã chốt</b>, thẻ số tô xanh nếu đạt, đỏ nếu không đạt.",
                      "<kbd>Tải Excel</kbd> ⇒ sheet “1. KPIs KHO” có thêm cột <b>Máy</b> và ghi rõ công thức mới.",
                      "Đối chiếu ở sheet “Đơn thiếu LK”: từng đơn còn thiếu, tổng SL bằng đúng tử số."],
         "ghi_lai": ["Thiếu hàng xét đúng tại hết ngày 10; mở lại ngày nào cũng ra cùng số.",
                     "Sheet “Hướng dẫn” sửa theo công thức, mốc chốt và các loại đơn được bỏ ra."],
         "man_hinh": [{"tieu_de": "Màn hình bước 2 — máy tính", "html": MK2,
                       "chu_thich": "Số thật tháng 11/2026. Tuần xếp theo ngày đặt hàng (câu 3). Nhóm đơn khu vực khác: 208 LK, không thiếu, không hiện trong hình."},
                      {"tieu_de": "Màn hình bước 2 — điện thoại", "html": MB2, "chu_thich": "Cùng số, thẻ xếp gọn."}]},
    ],
    "muc_them": [{"tieu_de": "Ví dụ: đơn nào tính, đơn nào không", "html": VI_DU},
                 {"tieu_de": "Kết quả tính thử trên số thật", "html": SO_SANH}],
    "phan_quyen": {"tieu_de": "Phân quyền (giữ như hiện nay)", "cot": ["Vai", "Làm gì", "Thay đổi"],
                   "dong": [["<b>Nhân viên văn phòng · Admin</b>", "Xem, tính lại, tải Excel", "Không đổi"],
                            ["KTV · Vệ tinh", "Không vào báo cáo này", "Không đổi"]]},
    "anh_huong": [
        ("Không thay đổi", "KPI Tốc độ Kho (vẫn chốt hết ngày cuối tháng) · tab Năng suất theo vai trò · mục tiêu 1,5% / 2% · luồng đặt hàng, duyệt, phiếu xuất."),
        ("Cần lưu ý", "Một báo cáo có <b>2 mốc</b>: thiếu hàng chốt ngày 10, tốc độ Kho chốt cuối tháng; app ghi rõ mốc cạnh từng phần. "
                      "Số của cách mới không so ngang được với các tháng tính theo cách cũ. Máy nào khai sai Phân loại thì vẫn bị tính: tháng 11 có 2 đơn tên “Máy…” đang khai loại “Khác”."),
        ("Hệ thống liên quan", "Chỉ app Đặt mua linh kiện. Không đổi cơ sở dữ liệu."),
        ("Chi phí", "Không phát sinh dịch vụ ngoài."),
        ("Thời gian", "Cần lên bản thật trước <b>10/01/2027</b> để kịp chốt tháng 12/2026."),
        ("Cách kiểm", "Tính lại tháng 11 trên bản thử ⇒ MB 1,13%, MN 0,71% · tổng SL sheet “Đơn thiếu LK” = tử số · đơn đặt cuối tháng, hàng về trước hết ngày 10 ⇒ không còn ở sheet thiếu · "
                      "đơn máy và B2B ⇒ chỉ nằm ở cột riêng · mở trước ngày 11 ⇒ ghi Tạm tính · Tốc độ Kho ⇒ giống hệt số cũ."),
    ],
    "da_chot": {"ngay": "30/12/2026", "y": [
        "Tỷ lệ = số LK thiếu ÷ tổng số LK đã đặt; đơn đặt tính đến hết ngày cuối tháng N.",
        "LK thiếu = LK <b>còn thiếu đến ngày 10</b> tháng N+1; hàng về trước đó không tính là thiếu.",
        "LK B2B và đơn đặt máy không tính vào KPI Kho."]},
    "xin_chot": [
        "<b>Ngày 10 có tính trọn ngày không?</b>" + ab(
            "A · Chốt lúc 00:00 ngày 10", "Hàng về trong ngày 10 vẫn bị tính thiếu.", "Tháng 11: MB 1,20%, MN 0,80%.",
            "B · Chốt lúc hết ngày 10", "Hàng về trong ngày 10 không tính thiếu.", "Tháng 11: MB 1,13%, MN 0,71%.") + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
        "<b>Áp dụng từ tháng nào?</b>" + ab(
            "A · Tính lại cả tháng 11/2026", "Báo cáo tháng 11 đổi từ 2,97% / 3,16% thành 1,13% / 0,71%.", "Số đã báo cáo trước đây bị thay đổi.",
            "B · Từ tháng 12/2026", "Tháng 12 chốt hết ngày 10/01/2027; tháng 11 giữ số đã lưu.", "Không đụng số đã báo cáo.") + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
        "<b>Cột Tuần xếp theo ngày nào?</b>" + ab(
            "A · Tuần Kho xuất (như cũ)", "Đơn chưa xuất dồn vào dòng “Tồn”; đơn xuất đầu tháng sau hiện tuần của tháng sau.", "Khó thấy tuần nào KTV đặt dồn.",
            "B · Tuần đặt hàng", "Mỗi đơn nằm ở tuần KTV đặt, không còn dòng “Tồn”.", "Khớp với mẫu số “đã đặt trong tháng”.") + "Không ảnh hưởng tỷ lệ cả tháng. Em đề xuất <b>B</b>. Anh chọn A hay B?",
        "<b>Từ ngày 11, ai chuyển Tạm tính thành Đã chốt?</b>" + ab(
            "A · Người xem tự bấm Tính lại", "Quên bấm thì báo cáo vẫn là số tạm tính.", "Dễ lấy nhầm số để đánh giá.",
            "B · App tự làm", "Người đầu tiên mở báo cáo từ ngày 11 ⇒ app tự tính lại và ghi Đã chốt.", "Không phụ thuộc ai nhớ bấm.") + "Em đề xuất <b>B</b>. Anh chọn A hay B?",
    ],
}
