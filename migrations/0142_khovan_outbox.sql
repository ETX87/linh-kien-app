-- Migration 0142 (14/12/2026, khovan KE_HOACH_THONG_BAO_THIEU_HANG.md Đợt 2 — L0 + E5): HÀNG ĐỢI BÁO KHOVAN.
-- Trigger ghi mã ticket / phiếu vừa đổi vào khovan_outbox; lib/khovanOutbox.ts (chạy nền sau mỗi request ghi + cron mỗi giờ) đọc TRẠNG THÁI
-- HIỆN TẠI rồi báo khovan. Lý do dùng trigger: TLK được ghi log ở ~16 chỗ (nhiều hàm chỉ có db, không có env), phiếu xuất / thùng TRA- đổi
-- trạng thái ở ~40 chỗ — trigger bắt được mọi chỗ, kể cả chỗ thêm sau này. Chỉ INSERT OR REPLACE vào outbox, không đụng dữ liệu nghiệp vụ.
--   loai: TLK (thieu_lk.id) · THB (thieu_hang_bh.id) · PXK (phieu_xuat_kho.id) · TRA (dat_don_hang.ma_thung_tra)
CREATE TABLE IF NOT EXISTS khovan_outbox (
  loai TEXT NOT NULL,
  ma   TEXT NOT NULL,
  ts   TEXT NOT NULL,
  PRIMARY KEY (loai, ma)
);

CREATE TRIGGER IF NOT EXISTS trg_kvo_tlk_log AFTER INSERT ON thieu_lk_log BEGIN
  INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts) VALUES ('TLK', NEW.thieu_lk_id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;
CREATE TRIGGER IF NOT EXISTS trg_kvo_tlk_u AFTER UPDATE OF ngay_du_kien_co_hang, ma_eo_mua, eo_ve_du ON thieu_lk BEGIN
  INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts) VALUES ('TLK', NEW.id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;
CREATE TRIGGER IF NOT EXISTS trg_kvo_thb_i AFTER INSERT ON thieu_hang_bh BEGIN
  INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts) VALUES ('THB', NEW.id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;
CREATE TRIGGER IF NOT EXISTS trg_kvo_thb_u AFTER UPDATE ON thieu_hang_bh BEGIN
  INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts) VALUES ('THB', NEW.id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;
CREATE TRIGGER IF NOT EXISTS trg_kvo_pxk AFTER UPDATE OF trang_thai_hien_tai, ma_van_don ON phieu_xuat_kho
WHEN OLD.trang_thai_hien_tai IS NOT NEW.trang_thai_hien_tai OR OLD.ma_van_don IS NOT NEW.ma_van_don BEGIN
  INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts) VALUES ('PXK', NEW.id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;
CREATE TRIGGER IF NOT EXISTS trg_kvo_tra AFTER UPDATE OF trang_thai_hien_tai ON dat_don_hang
WHEN NEW.loai_don = 'tra_hang' AND NEW.ma_thung_tra IS NOT NULL AND OLD.trang_thai_hien_tai IS NOT NEW.trang_thai_hien_tai BEGIN
  INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts) VALUES ('TRA', NEW.ma_thung_tra, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;
