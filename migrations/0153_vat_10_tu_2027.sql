-- Migration 0153 (2026-12-31, v1.659): VAT 10% tu 00:00 ngay 01/01/2027 (gio VN).
-- Chu he thong: "00:00 đêm ngày 1/1 sửa toàn bộ VAT (%) toàn hệ thống thành 10%"; "file misa tải về từ sau ngày 31/12 sẽ tính theo VAT mới nhất đã đổi".
-- Ma dang co: doi 1 lan luc 00:00 o lib/vatMacDinh.ts (cron + truoc khi tai file MISA), KHONG doi trong migration nay.
-- Ma tao moi: cot thue_vat co DEFAULT 8, SQLite khong sua duoc DEFAULT neu khong dung lai bang -> trigger nang len 10 sau khi them (moi duong tao ma).
CREATE TRIGGER IF NOT EXISTS trg_linh_kien_vat_mac_dinh AFTER INSERT ON linh_kien
WHEN NEW.thue_vat = 8 AND datetime('now', '+7 hours') >= '2027-01-01 00:00:00'
BEGIN
  UPDATE linh_kien SET thue_vat = 10 WHERE ma_linh_kien = NEW.ma_linh_kien;
END;
