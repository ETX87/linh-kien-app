# BRD "Tự động lên PO phát sinh 100% cho đơn thiếu linh kiện" — dựng: python ~/.claude/mau-BRD/dung_brd.py thiet-ke/tu-dong-po-phat-sinh.spec.py thiet-ke/tu-dong-po-phat-sinh.html
# Bản 1 (31/12/2026). Số liệu CHỈ ĐỌC từ D1 production của app Đặt linh kiện và app EO Mua hàng, tối 31/12/2026. Mã ticket, mã PO, tên trong hình là minh hoạ.


def khung(mau, muc, on, tieu, nhom, menu, menu_on, hdr, trong):
    r = "".join(f'<div class="it{" on" if x == on else ""}">{x}</div>' for x in muc)
    m = "".join(f'<div class="m sub{" on" if x == menu_on else ""}">{x}</div>' for x in menu)
    return (f'<div class="mk"><div class="rail" style="background:linear-gradient({mau})"><div class="lg"></div>{r}</div>'
            f'<div class="menu2"><h4>{tieu}</h4><div class="nh">{nhom}</div>{m}</div><div class="main">{hdr}{trong}</div></div>')


def lk(menu_on, hdr, trong):
    return khung("#0a84ff,#0050b3", ["Đơn hàng", "Phiếu xuất", "Thiếu hàng", "Cài đặt"], "Thiếu hàng", "Thiếu hàng", "Theo trạng thái",
                 ["Chờ Kho xử lý", "Chờ hàng về kế hoạch", "Đã lên PO phát sinh", "Mua hàng đã đặt", "Cần Mua hàng xử lý"], menu_on, hdr, trong)


def eo(on, menu_on, hdr, trong):
    if on == "Cài đặt":
        return khung("#ff9f0a,#b25e00", ["Việc của tôi", "Lỗi PO", "Đơn PO", "Cài đặt"], on, "Cài đặt", "Chỉ Admin",
                     ["Người dùng", "Danh mục", "Mail đối tác", "Cấu hình hệ thống"], menu_on, hdr, trong)
    return khung("#ff9f0a,#b25e00", ["Việc của tôi", "Lỗi PO", "Đơn PO", "Cài đặt"], on, "Đơn PO", "Theo dõi",
                 ["PO tồn", "PO phát sinh tự động", "LK tồn", "Tất cả"], menu_on, hdr, trong)


def hdr(t, phai):
    return f'<div class="hdr"><h2>{t}</h2><div>{phai}</div></div>'


def bang(cot, dong):
    return ('<table class="lon"><tr>' + "".join(f"<th>{c}</th>" for c in cot) + "</tr>"
            + "".join("<tr>" + "".join(f"<td>{o}</td>" for o in d) + "</tr>" for d in dong) + "</table>")


def st(k, t):
    return f'<span class="st {k}">{t}</span>'


MK1 = eo("Cài đặt", "Mail đối tác", hdr("Mail đối tác", '<span class="btn">Xem thử mail</span> <span class="btn p">Lưu</span>'),
         bang(["Đối tác", "Kênh đặt", "To", "CC", "Mẫu nội dung", "Tự gửi 19h"],
              [["<b>Karofi</b>", "Mail", "2 địa chỉ", "3 địa chỉ", "Mẫu Karofi", st("da", "Bật")],
               ["<b>Mishio</b>", "Zalo", "—", "—", "Mẫu Zalo", st("chua", "Người gửi")],
               ["<b>Cuckoo</b>", "Zalo", "—", "—", "Mẫu Zalo", st("chua", "Người gửi")],
               ["<b>Sanaky</b>", "Zalo", "—", "—", "Mẫu Zalo", st("chua", "Người gửi")]])
         + '<div class="b" style="margin-top:10px"><h5>Mẫu nội dung · Karofi</h5><div style="font-size:10.5px">Kính gửi {doi_tac},<br>3T gửi đơn đặt linh kiện phát sinh '
           'ngày {ngay}, mã PO {ma_po}, {so_dong} dòng.<br>{bang_linh_kien}<br>Nhờ quý công ty phản hồi ngày đáp ứng từng dòng.</div></div>')

MK2 = ('<div class="fs"><div class="pop" style="max-width:620px;margin:0 auto"><div class="ph"><b>Chuyển Mua hàng · TLK-minh-hoa</b><span>×</span></div>'
       '<div class="pb" style="padding:12px 16px"><b>Bình lạnh nhựa 1L</b> × 1 · Kho Miền Bắc · Case CA-minh-hoa'
       '<table class="lon" style="margin-top:8px"><tr><th>App kiểm tra</th><th>Kết quả</th></tr>'
       f'<tr><td>1. Case / đơn này đã có PO cho mã này chưa?</td><td>{st("chua", "Chưa có")}</td></tr>'
       f'<tr><td>2. Mã này có kế hoạch đặt hàng còn dư ở kho này không?</td><td>{st("da", "Có · còn dư 6")}</td></tr>'
       '<tr><td><b>Kết quả</b></td><td><b>Chờ hàng về kế hoạch</b> · dự kiến 07/01</td></tr></table></div>'
       '<div class="pf"><span class="btn">Huỷ</span><span class="btn p">Chuyển Mua hàng</span></div></div></div>')

MK3 = lk("Chờ hàng về kế hoạch", hdr("Chờ hàng về kế hoạch", '<span class="chip">Kho ▾</span><span class="chip">Đối tác ▾</span><span class="btn">Excel</span>'),
         bang(["Ticket", "Linh kiện", "SL", "Kho", "PO kế hoạch", "Dự kiến về", "Trạng thái"],
              [["<b>TLK-A</b>", "Bình lạnh nhựa 1L", "1", "Miền Bắc", "3TDO-minh-hoa", "07/01", st("dang", "Chờ hàng về kế hoạch")],
               ["<b>TLK-B</b>", "Bơm hút RO", "2", "Miền Nam", "3TDO-minh-hoa", "09/01", st("dang", "Chờ hàng về kế hoạch")],
               ["<b>THB-C</b>", "Bo mạch", "1", "Miền Bắc", "3TDO-minh-hoa", '<span style="color:#c4161c">lùi 05/01 → 12/01</span>', st("dang", "Chờ hàng về kế hoạch")]]))

MK4 = eo("Đơn PO", "PO phát sinh tự động", hdr("PO phát sinh tự động · hôm nay", '<span class="chip on">Gom tới 19:00</span><span class="btn">Excel</span>'),
         bang(["Đối tác", "PO", "Số dòng", "Tổng SL", "Dòng chờ duyệt", "Gửi đơn"],
              [["<b>Karofi</b>", "MH-minh-hoa-1", "12", "15", "1", st("toi", "Mail lúc 19:00")],
               ["<b>Mishio</b>", "MH-minh-hoa-2", "2", "2", "0", st("dang", "Zalo · chờ người gửi")],
               ["<b>Cuckoo</b>", "MH-minh-hoa-3", "1", "1", "0", st("da", "Đã gửi Zalo")]])
         + '<p style="font-size:10px;color:#6e6e73">Không còn nút “+ Tạo EO mới”, “Thêm dòng”, “Import Excel” cho nhân viên mua hàng.</p>')

MAIL = ('<div class="b" style="max-width:720px;margin:0 auto;padding:14px 16px;font-size:12px"><div><b>To:</b> theo cài đặt đối tác &nbsp; <b>CC:</b> theo cài đặt đối tác + hộp thư theo dõi mua hàng</div>'
        '<div style="margin:4px 0 10px"><b>Tiêu đề:</b> 3TDO-minh-hoa · 3T đặt linh kiện phát sinh · Karofi · 05/01/2027</div>'
        '<div>Kính gửi Karofi,<br>3T gửi đơn đặt linh kiện phát sinh ngày 05/01/2027, mã PO <b>3TDO-minh-hoa</b>, 2 dòng.</div>'
        + bang(["Mã LK", "Tên", "SL", "Kho nhận", "Mã đơn 3T", "Ngày đáp ứng (đối tác điền)"],
               [["2013xxxxxx", "Bình lạnh nhựa 1L", "1", "Kho Miền Bắc", "DDH-minh-hoa", ""], ["3004xxxxxx", "Bơm hút RO", "2", "Kho Miền Nam", "DDH-minh-hoa", ""]])
        + '<div style="margin-top:8px">Nhờ quý công ty phản hồi ngày đáp ứng từng dòng.<br>📎 File Excel cùng nội dung</div></div>')

MK6 = lk("Cần Mua hàng xử lý", hdr("Cần Mua hàng xử lý", '<span class="chip">Lý do ▾</span><span class="btn">Excel</span>'),
         bang(["Việc", "Đối tượng", "App báo", "Bấm gì"],
              [["Chưa rõ đối tác", "TLK-D · mã mới", "Nhãn hàng chưa khai, chưa từng mua", '<span class="btn p">Chọn đối tác</span>'],
               ["<b>Gửi đơn qua Zalo</b>", "Mishio · 1 PO, 2 dòng", "PO đã chốt, tin nhắn soạn sẵn", '<span class="btn">Chép tin</span> <span class="btn p">Đã gửi Zalo</span>'],
               ["<b>Chưa có mã linh kiện</b>", "TLK-H · B2B", "Mã đang chờ xét duyệt, chưa lên PO", '<span class="btn p">Tạo / gộp mã</span>'],
               ["Mail gửi lỗi", "Karofi · 1 PO", "Đã thử lại 3 lần", '<span class="btn">Gửi lại</span>'],
               ["Đối tác không cung cấp", "TLK-E", "Ngừng sản xuất", '<span class="btn d">Không mua được</span>']]))

MB = ('<div class="mb"><div class="top"><span>Thiếu hàng</span><span class="chip on">Của tôi</span></div><div style="padding:8px">'
      f'<div class="dg"><span><b>TLK-A · Bình lạnh nhựa 1L</b><br><small>Theo kế hoạch, dự kiến 07/01</small></span>{st("dang", "Chờ kế hoạch")}</div>'
      f'<div class="dg"><span><b>TLK-F · Van điện từ</b><br><small>Gửi đối tác 19:00 hôm nay</small></span>{st("toi", "Đã lên PO")}</div>'
      f'<div class="dg"><span><b>TLK-G · Bo nguồn</b><br><small>Đã gửi đối tác 04/01, chờ ngày về</small></span>{st("da", "Đã đặt")}</div>'
      '</div><div class="ft"><span>Trang chủ</span><span class="on">Thiếu hàng</span><span>Đơn hàng</span></div></div>')

SO = ('<div class="bang"><table><tr><th>Kết quả kiểm tra</th><th>Số ticket</th><th>Tỷ lệ</th><th>App sẽ làm</th></tr>'
      '<tr><td>Case / đơn đã có PO cho mã đó, hàng chưa về đủ</td><td>101</td><td>12%</td><td>Gắn vào PO đang có, không đặt thêm</td></tr>'
      '<tr><td>Có kế hoạch, còn dư đủ số lượng</td><td>113</td><td>13%</td><td>Chờ hàng về kế hoạch</td></tr>'
      '<tr><td>Chưa có, hoặc kế hoạch không đủ số lượng (3 ticket)</td><td>648</td><td>75%</td><td>Tự vào PO phát sinh</td></tr>'
      '<tr><td><b>Tổng 01/11 – 31/12/2026</b></td><td><b>862</b></td><td>100%</td><td>787 ticket đặt mua + 75 ticket bảo hành</td></tr></table></div>'
      '<p class="phu">Tính thử bằng ngày ban hành PO, số lượng đặt và phiếu nhập kho. Theo nhóm: Karofi 587 ticket, B2B 272, chưa khai nhóm 3. Cả 113 ticket chờ kế hoạch đều là Karofi. Mỗi ngày trung bình khoảng 2 đối tác có PO mới. '
      'Số chạy thật có thể lệch, vì mới khoảng 57% ticket dò được dòng PO tương ứng qua mã ghi trên PO.</p>')

DB = ('<div class="bang"><table><tr><th>Trường hợp</th><th>App xử lý</th></tr>'
      '<tr><td>Đơn bị huỷ <b>trước</b> 19h</td><td>Tự rút dòng khỏi PO trong ngày. PO hết dòng thì huỷ, không gửi mail.</td></tr>'
      '<tr><td>Đơn bị huỷ <b>sau</b> khi đã gửi mail</td><td>Không tự rút. Dòng PO đi theo phiếu yêu cầu huỷ như hiện nay; người mua báo đối tác.</td></tr>'
      '<tr><td>Ticket chuyển sang <b>sau 19h</b> (hai tháng qua: 140 / 862)</td><td>Vào PO của ngày hôm sau.</td></tr>'
      '<tr><td>PO kế hoạch bị huỷ dòng, kết thúc sớm hoặc giảm số lượng</td><td>Mỗi giờ kiểm lại; ticket không còn chỗ thì tự chuyển sang PO phát sinh.</td></tr>'
      '<tr><td>Hai app mất kết nối</td><td>Ticket giữ “Chờ mua hàng”, mỗi giờ thử lại. Có mã chống trùng nên không tạo 2 dòng.</td></tr>'
      '<tr><td>Cùng case nhưng <b>khác mã</b> linh kiện</td><td>Vẫn đặt bình thường: app xét theo cặp case + mã linh kiện.</td></tr>'
      '<tr><td>Case cũ đã nhận đủ hàng, nay hỏng lại cùng mã</td><td>Coi là nhu cầu mới, đặt tiếp.</td></tr></table></div>')

def dc(a, b, k, c):
    return f'<tr><td>{a}</td><td>{b}</td><td>{k}</td><td>{c}</td></tr>'


DU, THEM = st("da", "Đã bao quát"), st("toi", "Vừa bổ sung")
DOI_CHIEU = ('<div class="bang"><table><tr><th>Luồng nhân viên đang làm</th><th>Kết quả hiện nay</th><th>Hệ thống mới</th><th>Cách xử lý</th></tr>'
      + dc("<b>Karofi</b> · còn nợ đơn, trong kế hoạch", "Chờ hàng theo kế hoạch", DU, "Câu kiểm 2 ⇒ Chờ hàng về kế hoạch. Tính thử: 99 ca")
      + dc("<b>Karofi</b> · còn nợ đơn, lý do hết hàng (PO treo)", "Chờ hàng, không đặt thêm", DU, "Câu kiểm 2, vì PO “Hết hàng” tính là kế hoạch. Tính thử: 12 ca. Khi PO treo không đủ số lượng: xem câu 2 mục Còn cần chốt")
      + dc("<b>Karofi</b> · còn nợ đơn, lý do phát sinh (của ca khác)", "Tự tạo EO", DU, "PO phát sinh là hàng của ca khác nên không tính là kế hoạch ⇒ bước 4. Cùng ca, cùng mã thì không đặt thêm")
      + dc("<b>Karofi</b> · không nợ đơn", "Tự tạo EO", DU, "Bước 4, gửi mail 19:00")
      + dc("<b>B2B</b> · có mã, còn tồn", "Ra phiếu xuất", DU, "App đang chạy sẵn: đủ tồn thì đơn tự duyệt vào phiếu, không thành ticket")
      + dc("<b>B2B</b> · có mã, hết tồn", "Tự tạo EO, đặt qua Zalo, không gửi mail", THEM, "Bước 4 lên PO; thêm <b>kênh Zalo</b>: app soạn tin, người gửi, bấm Đã gửi")
      + dc("<b>B2B</b> · chưa có mã", "Tạo mã, cần người phụ trách", THEM, "Không lên PO bằng mã tạm. Vào hàng chờ <b>Chưa có mã linh kiện</b>; có mã chuẩn thì app tự chạy tiếp")
      + '</table></div><p class="phu">Nguồn: sơ đồ “Luồng đặt hàng linh kiện” do chủ hệ thống gửi 31/12/2026. Hai tháng qua phần B2B là 272 ticket: 203 cần đặt mới, 69 đã có PO.</p>')

BRD = {
    "ten": "Tự động lên PO phát sinh cho đơn thiếu linh kiện",
    "ban": 1, "ngay": "31/12/2026", "lan": "đầy đủ", "ma_may": "Chưa có mã TDH / 3TNV",
    "thay": "Bản đầu", "trang_thai": "Chờ chốt",
    "phu": "App Đặt mua linh kiện và app EO Mua hàng. Số liệu thật lấy tối 31/12/2026; mã ticket, mã PO và tên trong hình là minh hoạ.",
    "hien_trang": [
        "Từ 01/11 đến 31/12/2026, Kho chuyển sang Mua hàng <b>862 ticket</b> thiếu linh kiện, trung bình 16 ticket mỗi ngày, ngày cao nhất 40.",
        "Nút “Tạo luôn PO” có từ 16/12 nhưng <b>mới dùng cho 2 ticket</b>. Còn lại nhân viên tự lập PO bên app EO rồi quay về gõ mã PO vào từng ticket.",
        "Từ lúc Kho chuyển đến lúc PO được ban hành: một nửa số ca mất <b>hơn 24 giờ</b> (đo trên 414 ticket dò được PO).",
        "<b>App chưa tự kiểm trước khi đặt.</b> Tính thử: 101 ticket đã có PO đang chờ hàng, 113 ticket có thể lấy từ hàng kế hoạch đang về. Đặt thêm là dễ trùng.",
        "Mail đặt hàng do nhân viên tự soạn. App EO chưa có chỗ lưu To, CC, nội dung mail của từng đối tác.",
    ],
    "khung_chung": "<b>Ba câu app tự kiểm, theo thứ tự, ngay khi ticket sang Mua hàng:</b>"
                   "<br>1. Case (hoặc đơn, ticket nếu không có case) <b>đã có PO cho mã này</b> mà hàng chưa về đủ? ⇒ gắn vào PO đó, không đặt thêm."
                   "<br>2. Mã này <b>đang có kế hoạch đặt hàng</b> về đúng kho đó? ⇒ <b>Chờ hàng về kế hoạch</b>."
                   "<br>3. Không có cả hai ⇒ <b>tự vào PO phát sinh</b> trong ngày của đối tác."
                   "<br><br><b>Kế hoạch đặt hàng</b> = dòng PO đã ban hành, chưa về đủ, lý do khác “Phát sinh” (kế hoạch tháng, hết hàng, ký gửi, đặt lần đầu)."
                   "<br><b>Một đối tác, một ngày, một PO.</b> Karofi: 19:00 mỗi ngày app chốt và gửi mail, kể cả Chủ nhật; ngày không có dòng nào thì không gửi."
                   "<br><b>Đối tác B2B</b> (Mishio, Cuckoo, Sanaky…): vẫn tự lên PO nhưng <b>đặt qua Zalo, không gửi mail</b>. App soạn sẵn tin, nhân viên gửi rồi bấm Đã gửi Zalo."
                   "<br><b>Chưa có mã chuẩn</b> thì chưa lên PO, chờ người phụ trách tạo mã."
                   "<br><b>Chỉ gửi mail</b> cho PO phát sinh sinh ra từ app linh kiện. PO loại khác không bao giờ tự gửi."
                   "<br>Áp dụng cho cả ticket đặt mua (TLK) và ticket bảo hành (THB).",
    "cot_buoc": ["#", "Bước", "Ai", "Ở đâu", "Khi nào", "Trạng thái khi xong"],
    "buoc": [
        {"so": 1, "ten": "Cài kênh đặt hàng và mail đối tác", "mo_ta": "làm một lần cho mỗi đối tác",
         "ai": "<b>Admin app EO</b>", "o_dau_ngan": "EO › Cài đặt › Mail đối tác", "han": "trước khi bật tự động",
         "o_dau": "App EO Mua hàng › Cài đặt › <b>Mail đối tác</b> (màn mới)", "khi_nao": "Trước ngày bật; sửa khi đối tác đổi người nhận",
         "trang_thai": "Đã cài kênh đặt", "app_ghi": "To, CC, mẫu nội dung, bật / tắt, người sửa, giờ sửa",
         "thao_tac": ["Mở <kbd>Mail đối tác</kbd>, chọn đối tác, chọn kênh <b>Mail</b> hoặc <b>Zalo</b>.", "Nhập To, CC, tiêu đề, nội dung. Các ô như {ma_po}, {bang_linh_kien} app tự điền.",
                      "Bấm <kbd>Xem thử mail</kbd> ⇒ app gửi mail mẫu về chính người đang cài.", "Bật <b>Tự gửi 19h</b> ⇒ <kbd>Lưu</kbd>."],
         "ghi_lai": ["Thiếu To hoặc nội dung thì không bật được.", "Đối tác kênh Zalo hoặc chưa cài mail vẫn được lên PO, chỉ không gửi mail."],
         "man_hinh": [{"tieu_de": "Màn hình bước 1 — máy tính", "html": MK1, "chu_thich": "Địa chỉ mail thật chỉ hiện trong app, không ghi vào tài liệu này."}]},
        {"so": 2, "ten": "Kho chuyển Mua hàng", "mo_ta": "với Karofi, đây là thao tác tay duy nhất trước khi hàng về",
         "ai": "<b>Kho</b>, sau đó app tự kiểm", "o_dau_ngan": "Linh kiện › Thiếu hàng", "han": "như hiện nay",
         "o_dau": "App Đặt linh kiện › <b>Thiếu hàng</b> › chi tiết ticket", "khi_nao": "Kho xác định không có hàng",
         "trang_thai": "Đã kiểm tra", "app_ghi": "Kết quả từng câu kiểm, PO tìm thấy, giờ kiểm",
         "thao_tac": ["Bấm <kbd>Chuyển Mua hàng</kbd> như hiện nay (một hoặc nhiều ticket).", "App hiện kết quả kiểm và nơi ticket sẽ đi tới.",
                      "Xác nhận ⇒ ticket tự sang bước 3 hoặc bước 4."],
         "ghi_lai": ["Dòng Log: “App kiểm: chưa có PO cho case; có kế hoạch 3TDO-…, còn dư 6 ⇒ Chờ hàng về kế hoạch”.",
                     "Lấy ID case từ ô chính của đơn. Luồng hiện tại đọc nhầm sang bảng case phụ, nên PO không mang ID case; sẽ sửa cùng."],
         "man_hinh": [{"tieu_de": "Màn hình bước 2 — máy tính", "html": MK2, "chu_thich": "Kho thấy ngay lý do; không phải hỏi Mua hàng."}]},
        {"so": 3, "ten": "Chờ hàng về kế hoạch", "mo_ta": "không đặt thêm, theo ngày của PO kế hoạch",
         "ai": "<b>App tự làm</b>", "o_dau_ngan": "Linh kiện › Thiếu hàng", "han": "tới khi hàng về",
         "o_dau": "Thiếu hàng › <b>Chờ hàng về kế hoạch</b> (trạng thái mới)", "khi_nao": "Câu 2 trả lời “có”",
         "trang_thai": "Chờ hàng về kế hoạch", "app_ghi": "PO kế hoạch, số lượng giữ chỗ, ngày dự kiến",
         "thao_tac": ["Không phải bấm gì. KTV và Kho xem ngày dự kiến ngay trên ticket.", "Hàng về ⇒ Kho xác nhận <kbd>Hàng đã về</kbd> như hiện nay."],
         "ghi_lai": ["Mỗi ticket <b>giữ chỗ</b> số lượng của mình, để 10 ticket không cùng trông vào 1 linh kiện.",
                     "Ngày dự kiến cập nhật mỗi giờ theo app EO."],
         "man_hinh": [{"tieu_de": "Màn hình bước 3 — máy tính", "html": MK3, "chu_thich": "Kế hoạch lùi ngày thì ticket đổi theo và tô đỏ."},
                      {"tieu_de": "Màn hình bước 3–5 — điện thoại (KTV)", "html": MB, "chu_thich": "KTV biết hàng đang ở đâu mà không phải hỏi."}]},
        {"so": 4, "ten": "Tự vào PO phát sinh trong ngày", "mo_ta": "gom theo đối tác, tắt lập PO tay",
         "ai": "<b>App tự làm</b>", "o_dau_ngan": "EO › PO phát sinh tự động", "han": "ngay lập tức, tới 19:00",
         "o_dau": "App EO Mua hàng › Đơn PO › <b>PO phát sinh tự động</b> (màn mới)", "khi_nao": "Câu 1 và câu 2 đều “không”",
         "trang_thai": "Đã lên PO phát sinh", "app_ghi": "Mã LK, SL, kho, đối tác, ID case, mã đơn, mã ticket",
         "thao_tac": ["Không phải bấm gì. Mua hàng mở màn này để xem trước những gì sẽ gửi lúc 19:00.",
                      "Dòng cần người duyệt (câu 1 mục Còn cần chốt) nằm riêng ở cột <b>Dòng chờ duyệt</b>."],
         "ghi_lai": ["Tìm đối tác theo nhãn hàng, rồi nhóm linh kiện, rồi đối tác đã mua mã đó gần nhất. Vẫn không ra ⇒ bước 6.",
                     "<b>Tắt</b> với nhân viên mua hàng: Tạo EO mới, Sao chép PO, Thêm dòng, Import Excel; tắt cả ở máy chủ, không chỉ ẩn nút.",
                     "Bên app linh kiện bỏ 2 nút “Tạo luôn PO” và “Chỉ ghi nhận”."],
         "man_hinh": [{"tieu_de": "Màn hình bước 4 — máy tính", "html": MK4, "chu_thich": "Hiện nay Mishio, Cuckoo, Sanaky chung một PO; bản mới tách riêng để mỗi mail đúng một mã PO."}]},
        {"so": 5, "ten": "Chốt PO và gửi mail lúc 19:00", "mo_ta": "đối tác kênh Mail; kênh Zalo thì soạn tin chờ người gửi",
         "ai": "<b>App tự làm</b>", "o_dau_ngan": "Mail đối tác", "han": "19:00 mỗi ngày",
         "o_dau": "Chạy nền; kết quả ở <b>PO phát sinh tự động</b>", "khi_nao": "19:00 mỗi ngày, giờ Việt Nam",
         "trang_thai": "Mua hàng đã đặt", "app_ghi": "Mã 3TDO, giờ gửi, người nhận, nội dung đã gửi, lỗi nếu có",
         "thao_tac": ["19:00 app khoá PO trong ngày của từng đối tác, cấp mã 3TDO.", "Đối tác đã bật mail ⇒ gửi 1 mail kèm bảng và file Excel.",
                      "Đối tác kênh Zalo ⇒ app soạn tin và file Excel, đưa vào việc của Mua hàng ở bước 6.",
                      "Gửi xong (mail hoặc Zalo) ⇒ ticket sang <b>Mua hàng đã đặt</b> kèm mã 3TDO; người đặt đơn nhận thông báo."],
         "ghi_lai": ["Ghi sổ trước rồi mới gửi, để một PO không bị gửi 2 lần. Gửi lỗi thì thử lại 20h, 21h, 22h.",
                     "Tiêu đề có mã 3TDO nên app Thư ký mua hàng đọc được ngày đáp ứng đối tác trả lời, như hiện nay.",
                     "Mail không có tên, số điện thoại, địa chỉ khách."],
         "man_hinh": [{"tieu_de": "Mẫu mail gửi đối tác", "html": MAIL, "chu_thich": "Lời thư theo mẫu từng đối tác đã cài ở bước 1."}]},
        {"so": 6, "ten": "Mua hàng xử lý phần app không tự quyết được", "mo_ta": "việc còn lại của nhân viên",
         "ai": "<b>Mua hàng</b>", "o_dau_ngan": "Linh kiện › Cần Mua hàng xử lý", "han": "trong ngày làm việc",
         "o_dau": "App Đặt linh kiện › Thiếu hàng › <b>Cần Mua hàng xử lý</b>", "khi_nao": "App báo có việc",
         "trang_thai": "Đã xử lý", "app_ghi": "Người xử lý, cách xử lý, giờ",
         "thao_tac": ["Đơn B2B ⇒ <kbd>Chép tin</kbd>, gửi Zalo cho đối tác, bấm <kbd>Đã gửi Zalo</kbd>.",
                      "Chưa có mã ⇒ <kbd>Tạo / gộp mã</kbd>; mã được xác nhận thì app tự kiểm và lên PO.", "Chưa rõ đối tác ⇒ <kbd>Chọn đối tác</kbd>; app nhớ cho lần sau.", "Mail lỗi ⇒ <kbd>Gửi lại</kbd>.",
                      "Đối tác không cung cấp ⇒ <kbd>Không mua được</kbd> như hiện nay.", "Theo dõi ngày về, nhắc đối tác, giải trình: giữ nguyên."],
         "ghi_lai": ["Hai tháng qua có 18 ticket chưa xác định được đối tác theo cấu hình; 14 trong số đó tìm ra nhờ lịch sử mua."],
         "man_hinh": [{"tieu_de": "Màn hình bước 6 — máy tính", "html": MK6, "chu_thich": "Trống nghĩa là hôm nay mọi thứ đã tự chạy xong."}]},
    ],
    "muc_them": [{"tieu_de": "Đối chiếu với luồng nhân viên đang làm", "html": DOI_CHIEU}, {"tieu_de": "Tính thử luật mới trên ticket thật hai tháng", "html": SO}, {"tieu_de": "Trường hợp đặc biệt", "html": DB}],
    "phan_quyen": {"tieu_de": "Phân quyền", "cot": ["Vai", "Làm gì", "Thay đổi"],
                   "dong": [["<b>Kho</b>", "Chuyển Mua hàng, xác nhận hàng về", "Không đổi"],
                            ["<b>Mua hàng</b>", "Xử lý ngoại lệ, theo dõi ngày về, nhắc đối tác", "Mất quyền tạo PO và thêm dòng bằng tay"],
                            ["<b>Người duyệt mua</b>", "Duyệt PO", "Theo câu 1 mục Còn cần chốt"],
                            ["<b>Admin app EO</b>", "Cài mail đối tác, bật / tắt tự động", "Quyền mới"],
                            ["KTV · Giám sát", "Xem trạng thái, ngày dự kiến", "Thấy thêm trạng thái “Chờ hàng về kế hoạch”"]]},
    "anh_huong": [
        ("Không thay đổi", "Luồng đặt đơn, duyệt tiền, phiếu xuất · nhập ngày dự kiến, lỗi PO, giải trình · đối chiếu phiếu nhập kho · trạng thái ticket bảo hành gửi sang app Đổi trả."),
        ("Hệ thống liên quan", "Sửa 2 app: <b>Đặt linh kiện</b> và <b>EO Mua hàng</b>, mỗi app một phiên làm riêng. App Thư ký mua hàng không sửa, chỉ kiểm lại việc đọc mail tự động."),
        ("Rủi ro chính", "Đặt nhầm thì mail đã tới đối tác. Vì vậy chạy thử <b>3 tối chỉ soạn, không gửi</b>, Mua hàng đối chiếu, rồi mới bật từng đối tác, bắt đầu từ Karofi. Admin tắt được bất cứ lúc nào."),
        ("Chi phí", "Dự kiến không phát sinh: gửi qua Gmail, hiện chỉ Karofi dùng mail nên khoảng 1 mail mỗi tối. Zalo do người gửi, không dùng dịch vụ Zalo trả phí. Admin phải cấp quyền gửi mail một lần."),
        ("Thời gian", "Chia 5 phần: kiểm tra kế hoạch · trạng thái chờ kế hoạch · tự lên PO theo đối tác và tắt lập tay · cài và gửi mail · chạy thử. "
                      "Phần máy viết mã ước vài giờ; chưa gồm thời gian duyệt, thu thập mail đối tác và 3 tối chạy thử."),
        ("Cách kiểm", "Ticket có mã đang có kế hoạch ⇒ sang Chờ hàng về kế hoạch, không có dòng PO mới · 2 ticket tranh 1 linh kiện kế hoạch ⇒ 1 chờ, 1 lên PO · "
                      "chuyển lại ticket cùng case, cùng mã ⇒ không thêm dòng · nhân viên mua hàng không còn nút tạo PO, gọi thẳng máy chủ cũng bị từ chối · "
                      "19:00 ⇒ Karofi đúng 1 mail, số dòng khớp PO · đơn Mishio ⇒ có PO, có tin Zalo soạn sẵn, không có mail · mã chờ xét duyệt ⇒ không lên PO; xác nhận mã xong ⇒ tự lên · PO kế hoạch tháng ⇒ không gửi mail."),
    ],
    "xin_chot": [
        "<b>PO phát sinh có cần người duyệt trước 19h không?</b> Hiện nhóm D101–D103 phải qua Kế toán kho thẩm định và một người duyệt mua."
        + ab("A · Vẫn duyệt tay như nay", "18:50 còn 1 PO chưa ai duyệt ⇒ 19:00 không có mã 3TDO ⇒ <b>không gửi được mail</b>, lùi sang hôm sau.", "Kiểm soát chặt, nhưng không tự động 100%.",
             "B · App tự ban hành, có ngưỡng", "Dòng SL ≤ 20 ⇒ tự ban hành. Dòng SL &gt; 20 ⇒ chờ người duyệt, duyệt xong đi chuyến kế tiếp.", "Hai tháng qua chỉ 17 dòng vượt 20; có dòng ghi tới 4.200 cái, nên cần ngưỡng để chặn gõ nhầm.")
        + "Em đề xuất <b>B</b>. Câu này đổi bảng phân quyền duyệt mua, nếu anh/chị không tự chốt được thì em chuyển sang mục xin Giám đốc. Anh/chị chọn A hay B?",
        "<b>Thế nào là “đã có kế hoạch”?</b>"
        + ab("A · Có mã trong kế hoạch là chờ", "Kế hoạch còn về 5 cái, đã có 5 ticket chờ. Ticket thứ 6 <b>vẫn chờ</b>.", "Ticket thứ 6 không bao giờ có hàng.",
             "B · Kế hoạch phải còn dư đủ", "Ticket thứ 6 ⇒ tự vào PO phát sinh.", "Mỗi ticket có đúng phần hàng của mình.")
        + "Sơ đồ nhân viên ghi “không đặt thêm” khi có PO treo, tức là cách A; tính thử chỉ 3 ca kế hoạch không đủ. Em đề xuất <b>B</b>. Anh/chị chọn A hay B?",
        "<b>Kế hoạch về quá xa, hoặc chưa có ngày, thì có chờ không?</b>"
        + ab("A · Quá 15 ngày thì đặt thêm", "Kế hoạch 30 ngày nữa mới về ⇒ app đặt thêm 1 cái phát sinh.", "Có thể thừa hàng, và khác cách nhân viên đang làm.",
             "B · Vẫn chờ, app báo đỏ", "App không đặt thêm; quá 15 ngày hoặc chưa có ngày ⇒ báo Mua hàng thúc đối tác.", "Đúng yêu cầu ban đầu và đúng sơ đồ. Tính thử: 78 trên 113 ca có hàng về trong 15 ngày.")
        + "Em đề xuất <b>B</b>. Anh/chị chọn A hay B?",
        "<b>PO không phải phát sinh thì ai lập khi đã tắt tạo tay?</b> Tháng 12 vẫn có 12 PO hết hàng, 2 PO kế hoạch tháng, 2 PO ký gửi, 1 PO đặt lần đầu (một PO có thể lẫn nhiều lý do)."
        + ab("A · Tắt với tất cả mọi người", "Đầu tháng không ai lập được PO kế hoạch tháng.", "Không có kế hoạch mới thì câu kiểm số 2 cũng mất tác dụng.",
             "B · Tắt với nhân viên, Admin còn quyền", "Nhân viên không tạo được. Kế hoạch tháng do Admin lập hoặc nhận từ eOffice.", "Đúng yêu cầu tắt cho nhân viên mà không đứt hàng kế hoạch.")
        + "Em đề xuất <b>B</b>. Anh/chị chọn A hay B?",
        "<b>Mail gửi từ hộp thư nào?</b>"
        + ab("A · Hộp thư của một nhân viên", "Đối tác trả lời về hộp thư riêng của người đó.", "Người nghỉ việc hoặc đổi mật khẩu thì ngừng gửi.",
             "B · Hộp thư theo dõi mua hàng", "Đối tác trả lời ⇒ app đọc ngày đáp ứng luôn; nhân viên nhận bản CC.", "Không phụ thuộc một người.")
        + "Em đề xuất <b>B</b>. Anh/chị chọn A hay B?",
        "<b>Đơn B2B đặt qua Zalo chốt lúc mấy giờ?</b>"
        + ab("A · 19:00 như mail", "Tin soạn xong lúc 19:00, nhân viên đã về ⇒ sáng hôm sau mới gửi.", "Chậm hơn hiện nay.",
             "B · 16:00, ngày làm việc", "Tin soạn xong lúc 16:00 ⇒ gửi ngay trong giờ. Ticket sau 16:00 sang ngày làm việc kế tiếp.", "Có người gửi được ngay.")
        + "Em đề xuất <b>B</b>. Anh/chị chọn A hay B?",
        "<b>Ai phụ trách tạo mã khi đơn B2B chưa có mã?</b> Sơ đồ ghi “cần người phụ trách” nhưng chưa có tên. Hiện Mua hàng, Kho và Admin đều xác nhận mã được."
        + ab("A · Ai cũng làm được như nay", "Mã chờ 3 ngày, không ai nghĩ là việc của mình.", "Đơn kẹt mà không rõ ở ai.",
             "B · Một người Mua hàng, có hạn", "App giao việc cho người đó, hạn 8 giờ làm việc.", "Rõ người, rõ hạn. Anh/chị cho em tên người phụ trách.")
        + "Em đề xuất <b>B</b>. Anh/chị chọn A hay B?",
    ],
}
