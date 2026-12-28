-- TDH-065 phan 2 (28/12/2026): LUU DON GIA LUC KHOA TIEN. Chu he thong chot 25/12/2026: "Phiếu đã khoá không tự đổi giá", "đã chốt, đã xuất thì
-- không thay đổi". Truoc day tien dong cua phieu da khoa van tinh theo gia danh muc hien tai -> doi tac doi gia la file MISA tai lai ra so khac.
-- gia_khoa = JSON { don_gia, ma, gia_ny, luc }: don gia HE THONG (sau chiet khau, CHUA xet gia chot tay - gia_chot van thang) + ma loai chiet khau
-- + gia niem yet luc khoa. Ghi / doc o lib/pxkRecalculate.ts (khoaDonGiaPxk, tinhToanPxk). Chi co tac dung khi phieu dang khoa tien (khoa_ck).
ALTER TABLE dat_don_hang ADD COLUMN gia_khoa TEXT;

-- Mo khoa phieu (Ke toan huy duyet tien / phieu ve "Cho KTV chuyen") -> bo gia da luu, lan khoa sau luu lai theo gia luc do.
CREATE TRIGGER trg_pxk_mo_khoa_gia AFTER UPDATE OF trang_thai_hien_tai, trang_thai_chuyen_tien ON phieu_xuat_kho
WHEN NEW.trang_thai_hien_tai = 'Dang tao phieu' AND COALESCE(NEW.trang_thai_chuyen_tien, '') <> 'TN da duyet'
  AND (OLD.trang_thai_hien_tai IS NOT NEW.trang_thai_hien_tai OR OLD.trang_thai_chuyen_tien IS NOT NEW.trang_thai_chuyen_tien)
BEGIN
  UPDATE dat_don_hang SET gia_khoa = NULL
  WHERE gia_khoa IS NOT NULL AND id IN (SELECT dat_don_hang_id FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = NEW.id);
END;

-- Don vao / roi phieu: gia da luu thuoc phieu cu, khong mang sang phieu khac.
CREATE TRIGGER trg_pxkd_gia_khoa_i AFTER INSERT ON phieu_xuat_kho_dong
BEGIN UPDATE dat_don_hang SET gia_khoa = NULL WHERE id = NEW.dat_don_hang_id AND gia_khoa IS NOT NULL; END;
CREATE TRIGGER trg_pxkd_gia_khoa_d AFTER DELETE ON phieu_xuat_kho_dong
BEGIN UPDATE dat_don_hang SET gia_khoa = NULL WHERE id = OLD.dat_don_hang_id AND gia_khoa IS NOT NULL; END;

-- Nguoi dung sua thong tin quyet dinh gia -> tinh lai theo quy tac. (Doi MA linh kien: cac cau UPDATE trong datMuaLinhKien.ts tu xoa; gop / doi ma
-- danh muc - chuyenMaLk - giu gia vi mon hang khong doi.)
CREATE TRIGGER trg_ddh_gia_khoa_sua AFTER UPDATE OF loai_de_xuat, loai_don, yeu_cau_hoa_don, kh_chuyen_khoan, nguoi_nhan_hang, doi_tac_ma ON dat_don_hang
WHEN NEW.gia_khoa IS NOT NULL AND (OLD.loai_de_xuat IS NOT NEW.loai_de_xuat OR OLD.loai_don IS NOT NEW.loai_don
  OR OLD.yeu_cau_hoa_don IS NOT NEW.yeu_cau_hoa_don OR OLD.kh_chuyen_khoan IS NOT NEW.kh_chuyen_khoan
  OR OLD.nguoi_nhan_hang IS NOT NEW.nguoi_nhan_hang OR OLD.doi_tac_ma IS NOT NEW.doi_tac_ma)
BEGIN UPDATE dat_don_hang SET gia_khoa = NULL WHERE id = NEW.id; END;
