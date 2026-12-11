-- Migration 0140 (2026-12-11, v1.617): Cot "VAT (%)" cho tung linh kien - dung khi tai file import MISA (mau Ban hang).
-- Yeu cau: "thêm trong mục quản lý danh sách linh kiện cột chiết khấu VAT: cho phép sửa, mặc định tất cả 8%. riêng mã
-- "2013080187" = 10%. cho phép kế toán, Admin sửa VAT. => VAT này áp dụng khi tải file import misa".
-- Cot noi bo (khong cham ngay_cap_nhat -> khong day DVBH/Sua chua). Ma moi tao sau nay tu nhan 8 (DEFAULT).
ALTER TABLE linh_kien ADD COLUMN thue_vat REAL NOT NULL DEFAULT 8;
ALTER TABLE linh_kien ADD COLUMN thue_vat_nguoi TEXT;
ALTER TABLE linh_kien ADD COLUMN thue_vat_luc TEXT;
UPDATE linh_kien SET thue_vat = 10 WHERE ma_linh_kien = '2013080187';
