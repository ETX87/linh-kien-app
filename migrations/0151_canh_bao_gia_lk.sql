-- TDH-065 phan 4 (28/12/2026): gia danh muc doi khi phieu DA KHOA tien nhung CHUA chot xong don xuat -> phieu giu gia da duyet, canh bao Ke toan.
-- Y 1 chu he thong chot 25/12/2026: "Phiếu đã khoá không tự đổi giá, hiện cảnh báo nhắc Kế toán 'Giá linh kiện này đã thay đổi'".
-- 1 dong / phieu x don dang mo; doi gia tiep thi sua dong dang mo, da xem / da dong roi thi them dong moi. Ghi o lib/doiGia.ts, lib/canhBaoGia.ts.
CREATE TABLE canh_bao_gia_lk (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    phieu_xuat_kho_id TEXT NOT NULL,
    dat_don_hang_id   TEXT NOT NULL,
    ma_lk             TEXT NOT NULL,
    gia_ap            REAL NOT NULL,   -- don gia Ke toan da duyet (gia_khoa.don_gia, sau chiet khau)
    gia_moi           REAL NOT NULL,   -- don gia neu tinh theo danh muc moi, giu nguyen loai chiet khau
    ny_cu             REAL,            -- gia niem yet luc khoa / hien tai
    ny_moi            REAL,
    nguoi_doi         TEXT,            -- NULL = bang gia gia88
    doi_luc           TEXT NOT NULL,
    trang_thai        TEXT NOT NULL DEFAULT 'mo' CHECK (trang_thai IN ('mo', 'da_xem', 'dong')),
    nguoi_xem         TEXT,
    xong_luc          TEXT
);
CREATE UNIQUE INDEX idx_cbg_mo ON canh_bao_gia_lk(phieu_xuat_kho_id, dat_don_hang_id) WHERE trang_thai = 'mo';
CREATE INDEX idx_cbg_phieu ON canh_bao_gia_lk(phieu_xuat_kho_id);
CREATE INDEX idx_cbg_don ON canh_bao_gia_lk(dat_don_hang_id);

-- Phieu chot xong / tru kho / huy -> canh bao tu dong.
CREATE TRIGGER trg_pxk_dong_canh_bao_gia AFTER UPDATE OF trang_thai_hien_tai ON phieu_xuat_kho
WHEN NEW.trang_thai_hien_tai NOT IN ('Dang tao phieu', 'Cho ke toan')
BEGIN
  UPDATE canh_bao_gia_lk SET trang_thai = 'dong', xong_luc = datetime('now', '+7 hours') WHERE phieu_xuat_kho_id = NEW.id AND trang_thai = 'mo';
END;

-- Gia da luu bi bo (Ke toan huy duyet tien, don roi phieu, doi loai / hoa don -> tinh lai gia moi) hoac co gia chot tay -> het lech.
CREATE TRIGGER trg_ddh_dong_canh_bao_gia AFTER UPDATE OF gia_khoa, gia_chot ON dat_don_hang
WHEN (NEW.gia_khoa IS NULL AND OLD.gia_khoa IS NOT NULL) OR (NEW.gia_chot IS NOT NULL AND OLD.gia_chot IS NOT NEW.gia_chot)
BEGIN
  UPDATE canh_bao_gia_lk SET trang_thai = 'dong', xong_luc = datetime('now', '+7 hours') WHERE dat_don_hang_id = NEW.id AND trang_thai = 'mo';
END;
