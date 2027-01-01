# BRD "Tự động lên PO phát sinh 100% cho đơn thiếu linh kiện" — dựng: python ~/.claude/mau-BRD/dung_brd.py thiet-ke/tu-dong-po-phat-sinh.spec.py thiet-ke/tu-dong-po-phat-sinh.html
# Bản 4 (01/01/2027): bỏ tự gửi mail, hệ thống của sếp tự kéo PO về gửi; thêm kết quả họp với Ms Giang, Tuyết và góp ý của sếp. Bản cũ: -v3.
# Bản 3 (31/12/2026): chốt nốt 2 câu, đối tác B2B theo tiền tố mã, trên PO chỉ khoá tạo. Bản cũ: -v2.
# Bản 2 (31/12/2026): chủ hệ thống trả lời 7 câu của bản 1. Bản cũ: -v1.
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
                     ["Người dùng", "Danh mục", "Đối tác PO phát sinh", "Cấu hình hệ thống"], menu_on, hdr, trong)
    return khung("#ff9f0a,#b25e00", ["Việc của tôi", "Lỗi PO", "Đơn PO", "Cài đặt"], on, "Đơn PO", "Theo dõi",
                 ["PO tồn", "PO phát sinh tự động", "LK tồn", "Tất cả"], menu_on, hdr, trong)


def hdr(t, phai):
    return f'<div class="hdr"><h2>{t}</h2><div>{phai}</div></div>'


def bang(cot, dong):
    return ('<table class="lon"><tr>' + "".join(f"<th>{c}</th>" for c in cot) + "</tr>"
            + "".join("<tr>" + "".join(f"<td>{o}</td>" for o in d) + "</tr>" for d in dong) + "</table>")


def st(k, t):
    return f'<span class="st {k}">{t}</span>'


MK1 = eo("Cài đặt", "Đối tác PO phát sinh", hdr("Đối tác PO phát sinh", '<span class="btn p">Lưu</span>'),
         bang(["Đối tác", "Nhận biết theo", "Giờ chốt", "Ai gửi đơn", "Tự lên PO"],
              [["<b>Karofi</b>", "Nhóm linh kiện Karofi", "16:00", "Hệ thống của sếp", st("da", "Bật")],
               ["<b>Mishio</b>", "Tiền tố A041", "16:00", "Admin B2B · Zalo", st("da", "Bật")],
               ["<b>Cuckoo</b>", "Tiền tố A046", "16:00", "Admin B2B · Zalo", st("da", "Bật")],
               ["Chưa khai", "Tiền tố A039", "—", "—", st("toi", "Chưa khai")]]))

MK2 = ('<div class="fs"><div class="pop" style="max-width:620px;margin:0 auto"><div class="ph"><b>Chuyển Mua hàng · TLK-minh-hoa</b><span>×</span></div>'
       '<div class="pb" style="padding:12px 16px"><b>Bình lạnh nhựa 1L</b> × 1 · Kho Miền Bắc · Case CA-minh-hoa'
       '<table class="lon" style="margin-top:8px"><tr><th>App kiểm tra</th><th>Kết quả</th></tr>'
       f'<tr><td>Điều kiện tiền</td><td>{st("da", "Đã chuyển tiền")}</td></tr>'
       f'<tr><td>1. Case / đơn này đã có PO cho mã này chưa?</td><td>{st("chua", "Chưa có")}</td></tr>'
       f'<tr><td>2. Mã này có kế hoạch đặt hàng còn dư ở kho này không?</td><td>{st("da", "Có · còn dư 6")}</td></tr>'
       '<tr><td><b>Kết quả</b></td><td><b>Chờ hàng về kế hoạch</b> · dự kiến 07/01</td></tr></table></div>'
       '<div class="pf"><span class="btn">Huỷ</span><span class="btn p">Chuyển Mua hàng</span></div></div></div>')

MK3 = lk("Chờ hàng về kế hoạch", hdr("Chờ hàng về kế hoạch", '<span class="chip">Kho ▾</span><span class="chip">Đối tác ▾</span><span class="btn">Excel</span>'),
         bang(["Ticket", "Linh kiện", "SL", "Kho", "PO kế hoạch", "Dự kiến về", "Trạng thái"],
              [["<b>TLK-A</b>", "Bình lạnh nhựa 1L", "1", "Miền Bắc", "3TDO-minh-hoa", "07/01", st("dang", "Chờ hàng về kế hoạch")],
               ["<b>TLK-B</b>", "Bơm hút RO", "2", "Miền Nam", "3TDO-minh-hoa", "09/01", st("dang", "Chờ hàng về kế hoạch")],
               ["<b>THB-C</b>", "Bo mạch", "1", "Miền Bắc", "3TDO-minh-hoa", '<span style="color:#c4161c">lùi 05/01 → 12/01</span>', st("dang", "Chờ hàng về kế hoạch")]]))

MK4 = eo("Đơn PO", "PO phát sinh tự động", hdr("PO phát sinh tự động · hôm nay", '<span class="chip on">Gom tới 16:00</span><span class="btn">Excel</span>'),
         bang(["Đối tác", "PO", "Số dòng", "Tổng SL", "Ghi chú", "Gửi đơn"],
              [["<b>Karofi</b>", "MH-minh-hoa-1", "12", "15", "—", st("toi", "Chờ chốt")],
               ["<b>Mishio</b>", "MH-minh-hoa-2", "2", "2", "Mã đối tác: 2 / 2", st("dang", "Đã chốt · chờ Admin gửi")],
               ["<b>Cuckoo</b>", "MH-minh-hoa-3", "1", "1", "Mã đối tác: 1 / 1", st("da", "Đã gửi Zalo")]])
         + '<p style="font-size:10px;color:#6e6e73">Không còn nút “+ Tạo EO mới”, “Thêm dòng”, “Import Excel” ; PO chỉ vào từ app linh kiện và app Giám đốc.</p>')

MK5 = eo("Đơn PO", "PO phát sinh tự động", hdr("PO phát sinh tự động · đã chốt 16:00", '<span class="chip">Đối tác ▾</span><span class="btn">Excel</span>'),
         bang(["Đối tác", "Mã PO", "Mã công ty", "Mã đối tác", "SL", "Kho", "Ca / đơn", "Gửi đơn"],
              [["<b>Karofi</b>", "3TDO-minh-hoa-1", "2013xxxxxx", "—", "1", "Miền Bắc", "CA-minh-hoa", st("dang", "Chờ hệ thống của sếp kéo")],
               ["<b>Karofi</b>", "3TDO-minh-hoa-1", "3004xxxxxx", "—", "2", "Miền Nam", "DDH-minh-hoa", st("dang", "Chờ hệ thống của sếp kéo")],
               ["<b>Mishio</b>", "3TDO-minh-hoa-2", "A041-xxx", "MS-minh-hoa", "1", "Miền Bắc", "DDH-minh-hoa", st("da", "Đã gửi Zalo 16:20 · 1 ảnh")]]))

MK6 = lk("Cần Mua hàng xử lý", hdr("Cần Mua hàng xử lý", '<span class="chip">Lý do ▾</span><span class="btn">Excel</span>'),
         bang(["Việc", "Đối tượng", "App báo", "Bấm gì"],
              [["Chưa rõ đối tác", "TLK-D · mã mới", "Tiền tố mã chưa khai đối tác", '<span class="btn p">Chọn đối tác</span>'],
               ["<b>Gửi đơn qua Zalo</b>", "Mishio · 1 PO, 2 dòng", "PO đã chốt, tin soạn sẵn", '<span class="btn">Chép tin</span> <span class="btn p">Khai đã gửi + ảnh</span>'],
               ["<b>Chưa có mã linh kiện</b>", "TLK-H · B2B", "Cần mã chuẩn và mã đối tác", '<span class="btn p">Tạo mã chuẩn</span>'],
               ["Đối tác không cung cấp", "TLK-E", "Ngừng sản xuất", '<span class="btn d">Không mua được</span>']]))

MB = ('<div class="mb"><div class="top"><span>Thiếu hàng</span><span class="chip on">Của tôi</span></div><div style="padding:8px">'
      f'<div class="dg"><span><b>TLK-A · Bình lạnh nhựa 1L</b><br><small>Theo kế hoạch, dự kiến 07/01</small></span>{st("dang", "Chờ kế hoạch")}</div>'
      f'<div class="dg"><span><b>TLK-F · Van điện từ</b><br><small>Chốt đơn 16:00 hôm nay</small></span>{st("toi", "Đã lên PO")}</div>'
      f'<div class="dg"><span><b>TLK-G · Bo nguồn</b><br><small>Đã chốt đơn 04/01, chờ ngày về</small></span>{st("da", "Đã đặt")}</div>'
      '</div><div class="ft"><span>Trang chủ</span><span class="on">Thiếu hàng</span><span>Đơn hàng</span></div></div>')

SO = ('<div class="bang"><table><tr><th>Kết quả kiểm tra</th><th>Số ticket</th><th>Tỷ lệ</th><th>App sẽ làm</th></tr>'
      '<tr><td>Case / đơn đã có PO cho mã đó, hàng chưa về đủ</td><td>101</td><td>12%</td><td>Gắn vào PO đang có, không đặt thêm</td></tr>'
      '<tr><td>Có kế hoạch, còn dư đủ số lượng</td><td>113</td><td>13%</td><td>Chờ hàng về kế hoạch</td></tr>'
      '<tr><td>Chưa có, hoặc kế hoạch không đủ số lượng (3 ticket)</td><td>648</td><td>75%</td><td>Tự vào PO phát sinh</td></tr>'
      '<tr><td><b>Tổng 01/11 – 31/12/2026</b></td><td><b>862</b></td><td>100%</td><td>787 ticket đặt mua + 75 ticket bảo hành</td></tr></table></div>'
      '<p class="phu">Tính thử bằng ngày ban hành PO, số lượng đặt và phiếu nhập kho. Theo nhóm: Karofi 587 ticket, B2B 272, chưa khai nhóm 3. Cả 113 ticket chờ kế hoạch đều là Karofi. Mỗi ngày trung bình khoảng 2 đối tác có PO mới. '
      'Số chạy thật có thể lệch, vì mới khoảng 57% ticket dò được dòng PO tương ứng qua mã ghi trên PO.</p>')

DB = ('<div class="bang"><table><tr><th>Trường hợp</th><th>App xử lý</th></tr>'
      '<tr><td>Huỷ đơn <b>trước giờ chốt</b></td><td>App huỷ cả dòng bên PO. PO hết dòng thì huỷ PO. Tiền về quỹ như hiện nay.</td></tr>'
      '<tr><td>Huỷ <b>đơn linh kiện</b> <b>sau giờ chốt</b></td><td><b>Không cho huỷ</b>, với mọi vai. Riêng đối tác báo không cung cấp được thì Mua hàng bấm “Không mua được”, tiền về quỹ. Hai tháng qua có 91 ticket bị huỷ sau khi Mua hàng đã đặt; theo luật mới sẽ không huỷ được nữa.</td></tr>'
      '<tr><td>Ticket chuyển sang <b>sau giờ chốt</b></td><td>Vào PO của lần chốt kế tiếp. </td></tr>'
      '<tr><td>Hệ thống của sếp kéo lại cùng một PO</td><td>Mỗi PO có một mã 3TDO không đổi và không thêm dòng sau khi chốt, nên bên kéo nhận ra đơn đã gửi.</td></tr>'
      '<tr><td>Mua hàng huỷ dòng <b>trên PO</b> sau giờ chốt</td><td>Vẫn làm được như hiện nay. Đơn của KTV không bị huỷ theo; ticket chuyển vào <b>Cần Mua hàng xử lý</b> và app <b>không tự đặt lại</b>, để tránh vừa huỷ xong lại gửi đơn mới.</td></tr>'
      '<tr><td>PO kế hoạch bị huỷ dòng, kết thúc sớm hoặc giảm số lượng</td><td>Mỗi giờ kiểm lại; ticket không còn chỗ thì tự chuyển sang PO phát sinh.</td></tr>'
      '<tr><td>Hai app mất kết nối</td><td>Ticket giữ “Chờ mua hàng”, mỗi giờ thử lại. Có mã chống trùng nên không tạo 2 dòng.</td></tr>'
      '<tr><td>Cùng case nhưng <b>khác mã</b> linh kiện</td><td>Vẫn đặt bình thường: app xét theo cặp case + mã linh kiện.</td></tr>'
      '<tr><td>Case cũ đã nhận đủ hàng, nay hỏng lại cùng mã</td><td>Coi là nhu cầu mới, đặt tiếp.</td></tr></table></div>')

def dc(a, b, k, c):
    return f'<tr><td>{a}</td><td>{b}</td><td>{k}</td><td>{c}</td></tr>'


DU, THEM = st("da", "Đã bao quát"), st("toi", "Vừa bổ sung")
DOI_CHIEU = ('<div class="bang"><table><tr><th>Luồng nhân viên đang làm</th><th>Kết quả hiện nay</th><th>Hệ thống mới</th><th>Cách xử lý</th></tr>'
      + dc("<b>Karofi</b> · còn nợ đơn, trong kế hoạch", "Chờ hàng theo kế hoạch", DU, "Câu kiểm 2 ⇒ Chờ hàng về kế hoạch. Tính thử: 99 ca")
      + dc("<b>Karofi</b> · còn nợ đơn, lý do hết hàng (PO treo)", "Chờ hàng, không đặt thêm", DU, "Câu kiểm 2, vì PO “Hết hàng” tính là kế hoạch. Tính thử: 12 ca. PO treo không còn dư đủ thì lên PO phát sinh")
      + dc("<b>Karofi</b> · còn nợ đơn, lý do phát sinh (của ca khác)", "Tự tạo EO", DU, "PO phát sinh là hàng của ca khác nên không tính là kế hoạch ⇒ bước 4. Cùng ca, cùng mã thì không đặt thêm")
      + dc("<b>Karofi</b> · không nợ đơn", "Tự tạo EO", DU, "Bước 4 lên PO; hệ thống của sếp kéo về gửi Karofi")
      + dc("<b>B2B</b> · có mã, còn tồn", "Ra phiếu xuất", DU, "App đang chạy sẵn: đủ tồn thì đơn tự duyệt vào phiếu, không thành ticket")
      + dc("<b>B2B</b> · có mã, hết tồn", "Tự tạo EO, đặt qua Zalo, không gửi mail", THEM, "Bước 4 lên PO; thêm <b>kênh Zalo</b>: app soạn tin, Admin gửi, khai giờ và ảnh chụp")
      + dc("<b>B2B</b> · chưa có mã", "Tạo mã, cần người phụ trách", THEM, "Không lên PO bằng mã tạm. Admin B2B tạo mã chuẩn kèm mã đối tác, app tự chạy tiếp; PO có cả hai mã")
      + '</table></div><p class="phu">Nguồn: sơ đồ “Luồng đặt hàng linh kiện” do chủ hệ thống gửi 31/12/2026. Hai tháng qua phần B2B là 272 ticket: 203 cần đặt mới, 69 đã có PO.</p>')

TIEN_TO = ('<div class="bang"><table><tr><th>Tiền tố</th><th>Đối tác</th><th>Số mã đang dùng</th><th>Ticket sang Mua hàng 01/11 – 31/12</th></tr>'
           '<tr><td><b>A041</b></td><td>Mishio</td><td>401</td><td>149</td></tr><tr><td><b>A046</b></td><td>Cuckoo</td><td>334</td><td>71</td></tr>'
           '<tr><td><b>BH004</b></td><td>Sanaky</td><td>160</td><td>43</td></tr><tr><td><b>BH047</b></td><td>MASUTO</td><td>183</td><td>5</td></tr>'
           '<tr><td><b>BH024</b></td><td>Media Mart</td><td>39</td><td>3</td></tr>'
           '<tr><td>A039, BH019, A040, BH034, BH086, BH033, A051, BH002, A068, BH026, BH025, BH011, KR33, BH043, BH007</td><td>Admin khai một lần ở bước 1</td><td>5 mã trở lên mỗi tiền tố</td><td>0</td></tr></table></div>'
           '<p class="phu">Đối chiếu PO từ tháng 8/2026: mỗi tiền tố trong 5 dòng đầu chỉ từng đặt đúng một đối tác. Còn 286 trên 2.582 mã B2B chưa theo dạng tiền tố; khi có đơn thì vào hàng chờ ở bước 6. '
           'Mã tạo mới bắt buộc có tiền tố đã khai.</p>')

BRD = {
    "ten": "Tự động lên PO phát sinh cho đơn thiếu linh kiện",
    "ban": 4, "ngay": "01/01/2027", "lan": "đầy đủ", "ma_may": "TDH-079 · 3TNV-2601440",
    "thay": "Thay bản 3", "trang_thai": "Sếp chưa đồng ý bản 3 · chờ duyệt lại",
    "phu": "App Đặt mua linh kiện và app EO Mua hàng. Số liệu thật lấy tối 31/12/2026; mã ticket, mã PO và tên trong hình là minh hoạ.",
    "hien_trang": [
        "Từ 01/11 đến 31/12/2026, Kho chuyển sang Mua hàng <b>862 ticket</b> thiếu linh kiện, trung bình 16 ticket mỗi ngày, ngày cao nhất 40.",
        "Nút “Tạo luôn PO” có từ 16/12 nhưng <b>mới dùng cho 2 ticket</b>. Còn lại nhân viên tự lập PO bên app EO rồi quay về gõ mã PO vào từng ticket.",
        "Từ lúc Kho chuyển đến lúc PO được ban hành: một nửa số ca mất <b>hơn 24 giờ</b> (đo trên 414 ticket dò được PO).",
        "<b>App chưa tự kiểm trước khi đặt.</b> Tính thử: 101 ticket đã có PO đang chờ hàng, 113 ticket có thể lấy từ hàng kế hoạch đang về. Đặt thêm là dễ trùng.",
        "Điều kiện tiền gần như đã đúng sẵn: trong 97 đơn mua đang chờ hàng, 95 đơn đã trả tiền, chỉ 2 đơn chưa. Bản này chặn nốt.",
        "<b>App Tồn kho & Công nợ của sếp</b> đã tự tạo PO bù tồn: kế hoạch tháng 01/2027 (Karofi, Media Mart, Sanaky) và 2 đơn thiếu hàng hằng ngày gửi Karofi ngày 25/12, 31/12. Cần tách rõ để không đặt trùng.",
    ],
    "khung_chung": "<b>Ba câu app tự kiểm, theo thứ tự, ngay khi ticket sang Mua hàng:</b>"
                   "<br>1. Case (hoặc đơn, ticket nếu không có case) <b>đã có PO cho mã này</b> mà hàng chưa về đủ? ⇒ gắn vào PO đó, không đặt thêm."
                   "<br>2. Mã này <b>đang có kế hoạch đặt hàng</b> về đúng kho đó? ⇒ <b>Chờ hàng về kế hoạch</b>."
                   "<br>3. Không có cả hai ⇒ <b>tự vào PO phát sinh</b> trong ngày của đối tác."
                   "<br><br><b>Kế hoạch đặt hàng</b> = dòng PO đã ban hành, chưa về đủ, lý do khác “Phát sinh”; gồm cả PO do app Tồn kho & Công nợ của sếp tạo, trừ dòng ghi riêng cho một ca."
                   "<br><b>Kế hoạch phải còn dư đủ số lượng.</b> Về sau 15 ngày hoặc chưa có ngày thì vẫn chờ, app báo đỏ để Mua hàng thúc."
                   "<br><b>Đủ điều kiện là đặt, không cần duyệt.</b> Đơn mua: đã chuyển tiền. Đơn công nợ: đã được duyệt cho nợ. Ticket bảo hành: không xét tiền."
                   "<br><b>Trước giờ chốt</b>: huỷ đơn thì app rút luôn dòng bên PO. <b>Sau giờ chốt</b>: không huỷ được đơn."
                   "<br><b>Trên PO chỉ khoá việc tạo</b> (tạo PO, thêm dòng). Sửa, huỷ, giải trình trên PO vẫn theo quyền và quy trình như hiện nay."
                   "<br><b>Một đối tác, một ngày, một PO.</b> Mặc định chốt 16:00, giờ sửa được. Ngày không có dòng nào thì không có PO."
                   "<br><b>App không gửi đơn cho đối tác.</b> Hệ thống của sếp tự kéo PO đã chốt về và gửi, qua API sổ đơn hàng app EO đã mở sẵn."
                   "<br><b>Đối tác B2B nhận đơn qua Zalo</b>: Admin B2B tự gửi, rồi khai giờ gửi và tải ảnh chụp lên app. Karofi không dùng Zalo, không phải khai."
                   "<br><b>Đối tác B2B xác định theo tiền tố mã linh kiện</b>: mọi mã cùng tiền tố là của cùng một đối tác, ví dụ A041 là Mishio, A046 là Cuckoo."
                   "<br><b>Chưa có mã chuẩn</b> thì chưa lên PO. Admin B2B tạo mã chuẩn kèm <b>mã đối tác</b> trước; PO có cả mã công ty và mã đối tác."
                   "<br>Áp dụng cho cả ticket đặt mua (TLK) và ticket bảo hành (THB).",
    "cot_buoc": ["#", "Bước", "Ai", "Ở đâu", "Khi nào", "Trạng thái khi xong"],
    "buoc": [
        {"so": 1, "ten": "Khai đối tác và giờ chốt", "mo_ta": "làm một lần cho mỗi đối tác",
         "ai": "<b>Admin app EO</b>", "o_dau_ngan": "EO › Cài đặt › Đối tác PO phát sinh", "han": "trước khi bật tự động",
         "o_dau": "App EO Mua hàng › Cài đặt › <b>Đối tác PO phát sinh</b> (màn mới)", "khi_nao": "Trước ngày bật; khi có đối tác mới",
         "trang_thai": "Đã khai đối tác", "app_ghi": "Tiền tố mã, giờ chốt, ai gửi đơn, người sửa, giờ sửa",
         "thao_tac": ["Chọn đối tác, nhập <b>tiền tố mã</b> (Karofi nhận theo nhóm linh kiện).", "Đặt <b>giờ chốt</b>, mặc định 16:00, sửa được khi cần.",
                      "Chọn ai gửi đơn: <b>Hệ thống của sếp</b> hoặc <b>Admin B2B qua Zalo</b>.", "Bật tự lên PO ⇒ <kbd>Lưu</kbd>."],
         "ghi_lai": ["Một tiền tố chỉ thuộc một đối tác; nhập trùng thì app báo.", "Không lưu địa chỉ mail và nội dung mail, vì app không gửi mail."],
         "man_hinh": [{"tieu_de": "Màn hình bước 1 — máy tính", "html": MK1, "chu_thich": "Đối tác chưa khai thì đơn vào hàng chờ ở bước 6, không lên nhầm PO."}]},
        {"so": 2, "ten": "Kho chuyển Mua hàng", "mo_ta": "với Karofi, đây là thao tác tay duy nhất trước khi hàng về",
         "ai": "<b>Kho</b>, sau đó app tự kiểm", "o_dau_ngan": "Linh kiện › Thiếu hàng", "han": "như hiện nay",
         "o_dau": "App Đặt linh kiện › <b>Thiếu hàng</b> › chi tiết ticket", "khi_nao": "Kho xác định không có hàng",
         "trang_thai": "Đã kiểm tra", "app_ghi": "Kết quả từng câu kiểm, PO tìm thấy, giờ kiểm",
         "thao_tac": ["Bấm <kbd>Chuyển Mua hàng</kbd> như hiện nay (một hoặc nhiều ticket).", "Đơn mua chưa chuyển tiền, đơn công nợ chưa được duyệt nợ ⇒ app không cho chuyển, báo rõ thiếu gì.", "App hiện kết quả kiểm và nơi ticket sẽ đi tới.",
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
         "ai": "<b>App tự làm</b>", "o_dau_ngan": "EO › PO phát sinh tự động", "han": "ngay lập tức, tới giờ chốt",
         "o_dau": "App EO Mua hàng › Đơn PO › <b>PO phát sinh tự động</b> (màn mới)", "khi_nao": "Câu 1 và câu 2 đều “không”",
         "trang_thai": "Đã lên PO phát sinh", "app_ghi": "Mã LK, SL, kho, đối tác, ID case, mã đơn, mã ticket",
         "thao_tac": ["Không phải bấm gì. Mua hàng mở màn này để xem trước những dòng sẽ chốt.",
                      "Đơn bị huỷ trước giờ chốt ⇒ dòng tự biến khỏi PO; PO hết dòng thì tự huỷ."],
         "ghi_lai": ["Karofi nhận theo nhóm linh kiện; B2B nhận theo <b>tiền tố mã</b>. Mã không có tiền tố hoặc tiền tố chưa khai ⇒ bước 6.",
                     "Đơn B2B: dòng PO có mã công ty, ghi chú có <b>mã đối tác</b>.",
                     "<b>Tắt hẳn</b> đường lập tay: Tạo EO mới, Sao chép PO, Thêm dòng, Import Excel dòng mới; tắt cả ở máy chủ, không chỉ ẩn nút. Sửa, huỷ, giải trình, nhập ngày dự kiến giữ nguyên.",
                     "Bên app linh kiện bỏ 2 nút “Tạo luôn PO” và “Chỉ ghi nhận”."],
         "man_hinh": [{"tieu_de": "Màn hình bước 4 — máy tính", "html": MK4, "chu_thich": "Hiện nay Mishio, Cuckoo, Sanaky chung một PO; bản mới tách riêng để mỗi đối tác đúng một mã PO."}]},
        {"so": 5, "ten": "Chốt PO, hệ thống của sếp kéo về gửi", "mo_ta": "app không gửi mail",
         "ai": "<b>App tự chốt</b>, hệ thống của sếp gửi", "o_dau_ngan": "EO › PO phát sinh tự động", "han": "16:00 mỗi ngày",
         "o_dau": "Chạy nền; kết quả ở <b>PO phát sinh tự động</b>", "khi_nao": "Giờ chốt của từng đối tác, giờ Việt Nam",
         "trang_thai": "Mua hàng đã đặt", "app_ghi": "Mã 3TDO, giờ chốt, số dòng, tổng số lượng",
         "thao_tac": ["Đến giờ chốt, app <b>tự ban hành PO, không qua duyệt</b>, cấp mã 3TDO và không thêm dòng nữa.",
                      "Hệ thống của sếp kéo PO đã chốt về và gửi đối tác.", "Đơn B2B gửi Zalo ⇒ vào việc của Admin B2B ở bước 6.",
                      "Ticket sang <b>Mua hàng đã đặt</b> kèm mã 3TDO; người đặt đơn nhận thông báo."],
         "ghi_lai": ["Mỗi dòng có đủ: mã PO, mã công ty, mã đối tác, số lượng, kho nhận, mã ca, mã đơn, lý do <b>Phát sinh</b>.",
                     "Lý do “Phát sinh” để hệ thống của sếp phân biệt với đơn bù tồn do chính app của sếp tạo.",
                     "Sau giờ chốt là <b>khoá huỷ</b> ở đơn và ticket bên app linh kiện.", "Không có tên, số điện thoại, địa chỉ khách."],
         "man_hinh": [{"tieu_de": "Màn hình bước 5 — máy tính", "html": MK5, "chu_thich": "Danh sách hệ thống của sếp sẽ kéo; đơn Mishio đã được Admin khai giờ gửi và ảnh chụp."}]},
        {"so": 6, "ten": "Mua hàng xử lý phần app không tự quyết được", "mo_ta": "việc còn lại của nhân viên",
         "ai": "<b>Mua hàng · Admin B2B</b>", "o_dau_ngan": "Linh kiện › Cần Mua hàng xử lý", "han": "trong ngày làm việc",
         "o_dau": "App Đặt linh kiện › Thiếu hàng › <b>Cần Mua hàng xử lý</b>", "khi_nao": "App báo có việc",
         "trang_thai": "Đã xử lý", "app_ghi": "Người xử lý, cách xử lý, giờ; đơn Zalo thêm giờ gửi và ảnh",
         "thao_tac": ["Đơn B2B ⇒ <kbd>Chép tin</kbd>, gửi Zalo, rồi bấm <kbd>Khai đã gửi + ảnh</kbd>: bắt buộc giờ gửi và ảnh chụp.",
                      "Chưa có mã B2B ⇒ <kbd>Tạo mã chuẩn</kbd>, bắt buộc nhập <b>mã đối tác</b>; lưu xong app tự kiểm và lên PO.", "Chưa rõ đối tác ⇒ <kbd>Chọn đối tác</kbd> cho tiền tố; mọi mã cùng tiền tố tự nhận theo.",
                      "Đối tác không cung cấp ⇒ <kbd>Không mua được</kbd> như hiện nay.", "Theo dõi ngày về, nhắc đối tác, giải trình: giữ nguyên."],
         "ghi_lai": ["Ô <b>Mã đối tác</b> là ô mới trên linh kiện B2B; tin Zalo và file Excel cũng có cột này.", "Hai tháng qua, 271 / 272 ticket B2B có mã mang tiền tố đã biết đối tác; chỉ 1 mã không có tiền tố."],
         "man_hinh": [{"tieu_de": "Màn hình bước 6 — máy tính", "html": MK6, "chu_thich": "Trống nghĩa là hôm nay mọi thứ đã tự chạy xong."}]},
    ],
    "muc_them": [{"tieu_de": "Tiền tố mã B2B và đối tác", "html": TIEN_TO}, {"tieu_de": "Đối chiếu với luồng nhân viên đang làm", "html": DOI_CHIEU}, {"tieu_de": "Tính thử luật mới trên ticket thật hai tháng", "html": SO}, {"tieu_de": "Trường hợp đặc biệt", "html": DB}],
    "phan_quyen": {"tieu_de": "Phân quyền", "cot": ["Vai", "Làm gì", "Thay đổi"],
                   "dong": [["<b>Kho</b>", "Chuyển Mua hàng, xác nhận hàng về", "Không đổi"],
                            ["<b>Mua hàng</b>", "Xử lý ngoại lệ, theo dõi ngày về, nhắc đối tác", "Mất quyền tạo PO và thêm dòng bằng tay"],
                            ["<b>Admin B2B</b>", "Tạo mã chuẩn kèm mã đối tác; gửi Zalo, khai giờ và ảnh chụp", "Việc mới: phải xong mã thì đơn mới lên được"],
                            ["<b>Kế toán kho · Người duyệt mua</b>", "Duyệt PO loại khác", "Không còn duyệt PO phát sinh từ app linh kiện"],
                            ["<b>Admin app EO</b>", "Khai đối tác, giờ chốt; bật / tắt tự động", "Quyền mới; cũng không tạo PO bằng tay"],
                            ["KTV · Giám sát", "Xem trạng thái, ngày dự kiến", "Không huỷ được đơn sau giờ chốt. Thấy thêm trạng thái “Chờ hàng về kế hoạch”"]]},
    "anh_huong": [
        ("Không thay đổi", "Luồng đặt đơn, duyệt tiền, phiếu xuất · <b>sửa, huỷ, giải trình trên PO</b> · nhập ngày dự kiến, lỗi PO, giải trình · đối chiếu phiếu nhập kho · trạng thái ticket bảo hành gửi sang app Đổi trả."),
        ("Hệ thống liên quan", "Sửa 2 app: <b>Đặt linh kiện</b> và <b>EO Mua hàng</b>, mỗi app một phiên làm riêng. Hệ thống của sếp kéo PO qua API sổ đơn hàng đã có; bên mình bổ sung trường còn thiếu nếu sếp cần."),
        ("Rủi ro chính", "Không còn người duyệt và qua giờ chốt thì không huỷ được, nên đặt nhầm là phải nhận hàng. Hai tháng qua có 17 dòng trên 20 cái, một dòng ghi tới 4.200; app tô đỏ dòng số lượng lớn để Mua hàng nhìn trước giờ chốt, nhưng không chặn. Khi bắt đầu, chạy thử <b>3 ngày chỉ gom, không ban hành</b>, Mua hàng đối chiếu, rồi mới bật từng đối tác, bắt đầu từ Karofi. Admin tắt được bất cứ lúc nào."),
        ("Trước khi tắt lập tay", "PO “Hết hàng” là bù tồn, thuộc app của sếp; tháng 12 nhân viên vẫn lập tay 12 PO loại này, cần dừng để khỏi trùng. App của sếp mới thấy đơn hằng ngày cho kho Miền Bắc, chưa thấy kho Miền Nam. Ký gửi, đặt lần đầu: xem câu 3 mục Còn cần chốt."),
        ("Chi phí", "Dự kiến không phát sinh. Không dùng dịch vụ gửi mail hay Zalo trả phí."),
        ("Thời gian", "Chia 5 phần: kiểm tra kế hoạch · trạng thái chờ kế hoạch · tự lên PO theo đối tác · chốt PO, khai Zalo, mã đối tác · chạy thử rồi khoá lập tay. "
                      "Phần máy viết mã ước vài giờ; chưa gồm thời gian duyệt và 3 ngày chạy thử."),
        ("Cách kiểm", "Ticket có mã đang có kế hoạch ⇒ sang Chờ hàng về kế hoạch, không có dòng PO mới · 2 ticket tranh 1 linh kiện kế hoạch ⇒ 1 chờ, 1 lên PO · "
                      "chuyển lại ticket cùng case, cùng mã ⇒ không thêm dòng · đơn chưa chuyển tiền ⇒ không chuyển được · huỷ trước giờ chốt ⇒ dòng PO mất theo · huỷ đơn sau giờ chốt ⇒ bị từ chối · sửa, huỷ dòng, giải trình trên PO ⇒ vẫn làm được, app không tự đặt lại · mã A041-… ⇒ vào PO Mishio · dòng B2B ⇒ ghi chú có mã đối tác · không ai còn nút tạo PO, gọi thẳng máy chủ cũng bị từ chối · "
                      "16:00 ⇒ mỗi đối tác 1 PO có mã 3TDO · API sổ đơn hàng trả đúng các dòng đó, lý do Phát sinh · app không gửi mail nào · khai Zalo thiếu ảnh hoặc giờ ⇒ không lưu được · chưa có mã chuẩn ⇒ không lên PO; tạo mã xong ⇒ tự lên."),
    ],
    "da_chot": {"ngay": "31/12/2026 – 01/01/2027", "y": [
        "PO phát sinh <b>đủ điều kiện là đặt, không cần duyệt</b>. Đơn mua phải chuyển tiền hoặc được duyệt cho nợ.",
        "Đã gửi đối tác thì <b>không cho huỷ</b>, kể cả Admin. Huỷ khi chưa gửi thì huỷ cả bên PO.",
        "Chỉ coi là có kế hoạch khi kế hoạch <b>còn dư đủ số lượng</b>.",
        "Kế hoạch về xa hoặc chưa có ngày: <b>vẫn chờ</b>, quá 15 ngày thì app báo đỏ.",
        "PO kế hoạch do <b>app của sếp tạo qua API</b>, nên tắt lập tay.",
        "<b>Sếp: bỏ tự gửi mail.</b> Hệ thống của sếp tự kéo PO về gửi.",
        "Sếp: đơn gửi qua app nhắn tin thì Admin tự gửi, có <b>ảnh chụp xác minh và khai giờ</b>; Karofi không dùng Zalo, không cần khai.",
        "Đơn định kỳ do app của sếp lập và gửi, bên này không gửi lại.",
        "Đơn B2B chốt <b>16:00</b>, giờ chốt sửa được khi cần.",
        "Họp với Ms Giang, Tuyết: <b>Admin B2B tạo xong mã chuẩn</b> thì đơn mới lên được; PO có cả mã công ty và mã đối tác.",
        "Mã B2B cũ chưa có mã đối tác: <b>vẫn lên PO</b>, nhắc bổ sung; nhập trước 137 mã đã đặt trong hai tháng qua.",
        "Đối tác B2B xác định theo <b>tiền tố mã linh kiện</b>.",
        "Trên PO <b>chỉ khoá tạo</b>; huỷ, giải trình, sửa vẫn như cũ."]},
    "xin_chot": [
        "<b>Hệ thống của sếp kéo đơn của đối tác nào?</b>"
        + ab("A · Cả Karofi và B2B", "Đơn Mishio, Cuckoo cũng do hệ thống của sếp gửi.", "Đối tác B2B đang nhận đơn qua Zalo, cần hỏi sếp gửi bằng cách nào.",
             "B · Chỉ Karofi", "Đơn B2B vẫn do Admin gửi Zalo, khai giờ và ảnh chụp.", "Khớp góp ý của sếp ngày 01/01.")
        + "BRD đang viết theo <b>B</b>. Anh/chị chọn A hay B?",
        "<b>Khoá huỷ đơn từ lúc nào?</b> App không tự gửi nên không tự biết lúc nào đơn đã tới đối tác."
        + ab("A · Khi hệ thống của sếp báo đã gửi", "Chốt 16:00, sếp gửi 17:30 ⇒ tới 17:30 vẫn huỷ được.", "Phải nhờ sếp làm thêm phần báo lại; nếu kéo trước rồi khách mới huỷ thì vẫn gửi nhầm.",
             "B · Từ giờ chốt", "16:00 chốt ⇒ không huỷ được nữa.", "Không phụ thuộc hệ thống khác, không lệch giữa hai bên.")
        + "Em đề xuất <b>B</b>. Anh/chị chọn A hay B?",
        "<b>PO ký gửi và đặt lần đầu ai lập khi đã khoá tạo tay?</b> Tháng 11 và 12 có 4 PO loại này, đều lập tay, chưa có đường tự động."
        + ab("A · Khoá hết", "Cần đặt máy ký gửi ⇒ không ai lập được PO.", "Tắc việc.",
             "B · Để lại quyền cho một người", "Một người được chỉ định lập 2 loại này; PO phát sinh và bù tồn vẫn khoá.", "Không tắc, vẫn kiểm soát được. Anh/chị cho em tên người.")
        + "Em đề xuất <b>B</b>. Anh/chị chọn A hay B?",
    ],
    "ban_cu": ['<a href="tu-dong-po-phat-sinh-v3.html">bản 3 (31/12/2026, app tự gửi mail 19:00)</a>', '<a href="tu-dong-po-phat-sinh-v2.html">bản 2 (31/12/2026, 2 câu cần chốt)</a>', '<a href="tu-dong-po-phat-sinh-v1.html">bản 1 (31/12/2026, 7 câu cần chốt)</a>'],
}
