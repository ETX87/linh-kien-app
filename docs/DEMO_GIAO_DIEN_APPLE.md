# Demo giao diện mới phong cách Apple — v1.603 (08/12/2026)

> Yêu cầu (nguyên văn): "tạo demo chuyển toàn toàn bộ giao diện app sang giao diện mới theo skill apple hiện có. đảm bảo 100% chức năng
> hiện tại phải có đủ trên giao diện mới. ap dụng chuẩn theo các chức năng hiện có để xây dựng bản demo. ko tự đoán"
> + "có thể từ bản demo áp dụng nhanh sang luôn".

## Cách xem

| Việc | Làm |
|---|---|
| Bật giao diện mới (nhớ trên máy) | mở app với đuôi `?gd=moi` — vd `https://<địa chỉ app>/?gd=moi` |
| Về giao diện cũ | đuôi `?gd=cu`, hoặc bấm "Về giao diện cũ" (máy tính: chân cột menu phụ; điện thoại: cuối tấm ⊞) |
| Áp dụng chính thức cho mọi người | sửa 1 dòng `MAC_DINH = true` trong `frontend/src/gd/cheDo.ts` → deploy |

Mặc định vẫn là giao diện cũ → người dùng hiện tại không bị ảnh hưởng cho tới khi duyệt.

## Cách làm (vì sao đảm bảo đủ 100% chức năng)

Demo **không vẽ lại từng màn bằng dữ liệu giả**. Nó chạy ngay trong app thật:

1. **Khung mới** `frontend/src/gd/KhungApple.tsx` thay Sidebar + TopBar + BottomTabBar cũ. Nó dùng lại đúng các điểm nối của khung cũ:
   cùng danh sách menu + quyền (`allowedModules`, `NAV_GROUPS`), cùng nguồn số đếm (`notifications-count`, `navCount`),
   cùng 3 ô menu giai đoạn (`stageMenuSlots`), cùng ô `headerExtra`, cùng chuông, Ctrl+K, menu tài khoản, chọn ngôn ngữ.
2. **Nội dung mọi màn = đúng module đang chạy.** `App.tsx` dựng 1 lần `noiDungModule` + `toanCuc` (popup / nút nổi) + `bannerTren`
   và dùng chung cho cả khung cũ lẫn khung mới → 2 khung không thể lệch chức năng.
3. **Phong cách Apple** phủ bằng token (`frontend/src/gd/apple.css`, mọi quy tắc dưới `html.gd-moi`): đổi giá trị biến màu / bo góc / bóng / chữ
   đang dùng chung, cộng vài quy tắc cho thành phần dùng chung (thẻ, nút, ô nhập, tab lọc, popup, tấm trượt, bảng `.tbl`).

## Danh mục đối chiếu chức năng (khung cũ → khung mới)

| # | Chức năng hiện có (nguồn) | Giao diện mới |
|---|---|---|
| 1 | 15 mục menu theo quyền: Trang chủ, Thiếu hàng, Hàng trả, Đơn hàng, Phiếu xuất, Bảng giá, Công nợ, Danh sách KTV, Quỹ & chuyển tiền, Báo cáo tốc độ xử lý, BC KPIs tháng, Quá hạn & vi phạm, Luồng & logic hệ thống, Cài đặt, Quản lý người dùng (`navConfig.ts`, `App.tsx` allowedModules) | Cột 1 (thanh icon màu thương hiệu, nhãn ngắn, tên đủ ở title) — cùng bộ lọc quyền; 2 nhóm Vận hành / Hệ thống ngăn bằng vạch |
| 2 | Số đỏ trên menu (`navCount`, Hàng trả tính theo bước của tôi) | Viên đỏ góc icon — cùng hàm, cùng queryKey |
| 3 | Menu giai đoạn dưới Đơn hàng / Phiếu xuất / Hàng trả (`StageMenu` portal vào Sidebar) | Cột 2 kính mờ, dòng chọn nền xanh nhạt + vạch xanh; Trang chủ / Thiếu hàng dùng ô "Đơn hàng" như cũ. Cột 2 tự ẩn khi màn không có menu phụ; nút « / » thu gọn (nhớ trên máy) |
| 4 | Bấm lại cùng mục menu = về "tổng" (`sidebarClick` nonce) | Giữ nguyên (`chonMuc`) |
| 5 | Nút "Cần làm N", luồng quy trình, "+ Tạo đơn", thanh lọc / tìm / tải của danh sách đơn (`headerExtra` portal) | Thanh trên kính mờ, gộp 1 dòng; hẹp thì ô tìm của module co lại, vẫn thiếu thì cuộn ngang bên trong (không ẩn nút) |
| 6 | Tiêu đề trang (h1 theo `MODULE_TITLES`, trừ Đơn hàng / Phiếu xuất / Hàng trả) | Tiêu đề 17px đậm trên thanh trên, cùng quy tắc |
| 7 | Tìm kiếm / gõ lệnh Ctrl+K (`CommandPalette`: mở module, đơn, PXK, TLK, LK, THB, Bảng giá) | Ô tìm trên thanh trên + mục "Tìm" cột 1 + phím Ctrl+K — cùng palette |
| 8 | Chuông thông báo (`NotificationBell` mở đơn / PXK) | Thanh trên (máy tính), thanh ứng dụng (điện thoại) |
| 9 | Chọn ngôn ngữ VI / EN / ID (`ChonNgonNgu`) | Thanh trên; điện thoại trong tấm ⊞ |
| 10 | Menu tài khoản: email, xem thử vai trò, "Xem như người dùng", đăng xuất, đăng xuất mọi thiết bị, Xem trước Mobile (Admin) (`TopBarActions`) | Avatar góc phải thanh trên (mở về bên phải); điện thoại đầu tấm ⊞ |
| 11 | Banner "Đang xem như …" / "Admin đang xem thử vai trò …" + nút thoát | Trên cùng cột nội dung (cùng `bannerTren`) |
| 12 | Xem trước Mobile (iframe 390×844, Admin) | Giữ nguyên (trong `toanCuc`) |
| 13 | Popup / nút nổi toàn cục: Tạo đơn giống, Nạp quỹ (KTV), Nạp quỹ chờ xác nhận (Kế toán), Chuyển tiền bị từ chối, Việc bạn cần xử lý (KTV), Bật lại thông báo, Nhắc giải trình | Giữ nguyên (trong `toanCuc`) |
| 14 | Xem LK / ticket THB từ Ctrl+K (drawer) | Giữ nguyên |
| 15 | Link sâu: `/PMH-…/`, `/TRA-…/`, `/TLK-…/`, `/DDH-…/`, `?hoan_tien=`, `?nop_tien=`, `?vi_pham=`, `?ktvSearch=` | Giữ nguyên (logic ở MainApp, không đổi) |
| 16 | Điện thoại: thanh dưới 4 mục + "Thêm" mở Sidebar trượt (tài khoản, ngôn ngữ, Cài vào màn hình chính, phiên bản) | Thanh ứng dụng màu thương hiệu (logo + tên mục + chuông + ⊞); ⊞ mở tấm đáy kiểu iOS: tài khoản + ngôn ngữ, lưới icon mọi mục có số, Cài vào màn hình chính, Về giao diện cũ, phiên bản. "Hàng trả" gộp trong Đơn hàng như cũ |
| 17 | Nút Back điện thoại: đóng lớp trên cùng / về màn gốc / hỏi "Thoát ứng dụng?" (`overlayStack`, `useExitConfirm`) | Giữ nguyên; tấm ⊞ cũng đăng ký vào ngăn xếp (Back = đóng tấm) |
| 18 | Thu gọn sidebar (máy tính) | Thu gọn cột 2 (« / »); cột 1 luôn gọn 76px |
| 19 | Dòng "Hệ thống nội bộ không chia sẻ…" + phiên bản | Chân cột 2 + tooltip phiên bản cột 1; điện thoại cuối tấm ⊞ |
| 20 | Nội dung 15 màn (bảng, lọc cột, tấm chi tiết, form tạo đơn, PXK, quỹ, báo cáo, cài đặt, người dùng…) | **Đúng module cũ**, chỉ đổi vẻ ngoài qua token |

## Kiểm thử đã làm (local, dữ liệu local trên máy)

- `npm run typecheck --workspace frontend`, `npm run build`, `node frontend/scripts/kiem-tra-dich.mjs` (câu mới đủ EN / ID).
- 1440×900: bấm lần lượt 16 nút cột 1 → 15 màn mở không lỗi, không tràn ngang trang, thanh trên 1 dòng (57px; Đơn hàng cuộn ngang bên trong 95px khi cột 2 mở).
  Bộ lọc danh sách đơn mở đúng, tấm chi tiết PXK (luồng 5 bước, nút đáy) đúng.
- 390×844: không tràn ngang; tấm ⊞ mở / đóng, menu tài khoản nổi trên lưới; màn Đơn hàng có menu giai đoạn dạng viên (kể cả Hàng trả) + danh sách thẻ.

## Chưa làm trong demo này (đợt sau, từng màn)

Demo đổi **khung + vẻ ngoài**, giữ nguyên bố cục bên trong từng module. Các luật bố cục chi tiết của skill `khung-giao-dien-3t` cần làm riêng từng màn
(sửa bên trong module, có rủi ro đổi hành vi nên chưa đụng):
- Chuyển bảng của từng màn sang bảng Excel dùng chung `BangDemo` (lọc chọn nhiều trên mọi cột, nút ⧉ sao chép cạnh mọi mã / ID).
- Đưa nút tác động / xác nhận của từng màn về **thanh hành động đáy cố định** (`ThanhViec`).
- Một số bộ lọc cũ còn là `<select>` 1 giá trị (vd Quỹ › Khoản chuyển tiền: người chuyển, kết quả) — theo luật phải đổi sang chọn nhiều.
- Ô nhập trong module Đặt mua trước đây có viền đậm nổi bật (yêu cầu 19/08/2026); giao diện mới theo Apple dùng nền xám không viền (luật giao diện 27/11/2026 mới hơn).
