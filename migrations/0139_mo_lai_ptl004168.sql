-- Migration 0139 (2026-12-10): mở lại phiếu trả hàng PTL-004168 bị Kế toán hủy nhầm (10/12 16:18, chọn "không còn nhu cầu" → 3 đơn trả hàng
-- DDH-011079 / DDH-011084 / DDH-011085 bị hủy theo). Chủ hệ thống: "PTL-004168 bị hủy nhầm, giờ tôi muốn đẩy lại".
-- App chưa có nút mở lại phiếu "Ke toan huy" → trả về ĐÚNG trạng thái ngay trước khi hủy:
--   phiếu về "Cho ke toan" (giữ mã MISA PXK-PTL-004168, 3 dòng phiếu vẫn còn), 3 đơn về "TN da duyet".
-- Phiếu trả hàng không dính tiền (không có giao dịch quỹ, tien_da_tra = 0) → không cần hoàn / rút quỹ; chưa đẩy khovan (chỉ đẩy khi chốt).
-- Điều kiện G (mọi lệnh): log mới nhất của phiếu vẫn là id 41110 ('Ke toan huy') + phiếu version 3. Lệnh cuối ghi log phiếu → G sai,
-- chạy lại không làm gì.

INSERT INTO dat_don_hang_log (dat_don_hang_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu)
SELECT id, 'TN da duyet', 'meomeo3101@gmail.com', datetime('now', '+7 hours'),
       'Mở lại theo phiếu PTL-004168: Kế toán hủy nhầm, đơn về lại phiếu trả hàng theo yêu cầu chủ hệ thống'
FROM dat_don_hang
WHERE id IN ('DDH-011079', 'DDH-011084', 'DDH-011085') AND trang_thai_hien_tai = 'Da huy' AND version = 5
  AND EXISTS (SELECT 1 FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = 'PTL-004168' AND dat_don_hang_id = dat_don_hang.id)
  AND (SELECT MAX(id) FROM phieu_xuat_kho_log WHERE phieu_xuat_kho_id = 'PTL-004168') = 41110
  AND EXISTS (SELECT 1 FROM phieu_xuat_kho WHERE id = 'PTL-004168' AND trang_thai_hien_tai = 'Ke toan huy' AND version = 3);

UPDATE dat_don_hang
SET trang_thai_hien_tai = 'TN da duyet', version = version + 1, updated_at = datetime('now', '+7 hours')
WHERE id IN ('DDH-011079', 'DDH-011084', 'DDH-011085') AND trang_thai_hien_tai = 'Da huy' AND version = 5
  AND EXISTS (SELECT 1 FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = 'PTL-004168' AND dat_don_hang_id = dat_don_hang.id)
  AND (SELECT MAX(id) FROM phieu_xuat_kho_log WHERE phieu_xuat_kho_id = 'PTL-004168') = 41110
  AND EXISTS (SELECT 1 FROM phieu_xuat_kho WHERE id = 'PTL-004168' AND trang_thai_hien_tai = 'Ke toan huy' AND version = 3);

UPDATE phieu_xuat_kho
SET trang_thai_hien_tai = 'Cho ke toan', version = version + 1
WHERE id = 'PTL-004168' AND trang_thai_hien_tai = 'Ke toan huy' AND version = 3
  AND (SELECT MAX(id) FROM phieu_xuat_kho_log WHERE phieu_xuat_kho_id = 'PTL-004168') = 41110;

INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu)
SELECT 'PTL-004168', 'Cho ke toan', 'meomeo3101@gmail.com', datetime('now', '+7 hours'),
       'Mở lại phiếu bị Kế toán hủy nhầm (10/12 16:18) theo yêu cầu chủ hệ thống: phiếu về "Chờ kế toán", 3 đơn DDH-011079 / DDH-011084 / DDH-011085 về lại phiếu'
WHERE (SELECT MAX(id) FROM phieu_xuat_kho_log WHERE phieu_xuat_kho_id = 'PTL-004168') = 41110
  AND EXISTS (SELECT 1 FROM phieu_xuat_kho WHERE id = 'PTL-004168' AND trang_thai_hien_tai = 'Cho ke toan' AND version = 4);
