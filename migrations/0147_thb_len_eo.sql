-- Migration 0147 (16/12/2026, v1.629): "Tạo luôn PO" cho ticket THIEU HANG BAO HANH (THB) - chu he thong "Làm luôn cho ticket thiếu hàng bảo hành THB".
-- KHONG them trang thai moi cho THB (trang_thai THB duoc day sang app Doi tra + khovan, ben do dung danh sach trang thai co dinh) -> giu "Cho mua hang",
-- danh dau "da len EO Nhap" bang 2 cot:
--   eo_len       = ma PO Nhap ben App EO (MH-...) luc Mua hang bam "Tạo luôn PO"; NULL = chua len EO.
--   eo_len_nguoi = email nguoi bam (cron dung lam nguoi_xu_ly khi tu chuyen "Mua hang da dat").
-- Danh sach gop App linh kien hien THB "Cho mua hang" + eo_len la "Mua hang da len EO" (THB_TT_GOP_SQL), khong dem vao viec can lam cua Mua hang.
ALTER TABLE thieu_hang_bh ADD COLUMN eo_len TEXT;
ALTER TABLE thieu_hang_bh ADD COLUMN eo_len_nguoi TEXT;
