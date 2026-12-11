-- Migration 0141 (2026-12-11, v1.618): nhật ký bật / tắt + chỉnh sửa cài đặt từng linh kiện.
-- Chủ hệ thống: "danh sách linh kiện bổ sung thêm log chỉnh sửa tắt bật các chức năng. như mã "3004093092" này bị bật không kiểm tồn kho
-- mà không biết ai bật/tắt". Trước đây chỉ giữ người / giờ của LẦN ĐỔI GẦN NHẤT (khong_kiem_ton_nguoi…) -> lần trước bị ghi đè.
--
-- Cách ghi: 1 trigger AFTER UPDATE trên linh_kien (bắt MỌI đường sửa, kể cả đường thêm sau này) ghi vào linh_kien_log có sẵn,
-- hanh_dong = 'Doi cai dat', ghi_chu = "<Tên cài đặt>: <cũ> → <mới>".
-- Người sửa: cột mới nguoi_sua_cuoi — mọi route của người dùng đặt = email người thao tác trong CÙNG câu UPDATE; trigger ghi xong tự
-- xoá về NULL (đường nào quên đặt -> ghi "Hệ thống", không gán nhầm người trước). Cờ có cột người riêng (khong_kiem_ton_nguoi,
-- cho_phep_gia_0_nguoi, thue_vat_nguoi) dùng cột đó khi cột _luc vừa đổi.
-- Cờ bật/tắt ghi mọi lần đổi (kể cả hệ thống, vd gia88 đổi Cấm bán). Giá / phân loại / ghi chú chỉ ghi khi NGƯỜI sửa
-- (đồng bộ gia88 / app Sửa chữa đổi hằng ngày -> không ghi để nhật ký không bị ngập).

ALTER TABLE linh_kien ADD COLUMN nguoi_sua_cuoi TEXT;

CREATE TRIGGER trg_linh_kien_log_cai_dat AFTER UPDATE ON linh_kien
WHEN NEW.nguoi_sua_cuoi IS NOT NULL
  OR OLD.bat_tat IS NOT NEW.bat_tat OR OLD.dac_thu IS NOT NEW.dac_thu OR OLD.chi_sua_chua IS NOT NEW.chi_sua_chua
  OR OLD.khong_kiem_ton IS NOT NEW.khong_kiem_ton OR OLD.cho_phep_gia_0 IS NOT NEW.cho_phep_gia_0 OR OLD.cam_ban IS NOT NEW.cam_ban
  OR OLD.thue_vat IS NOT NEW.thue_vat OR OLD.phan_loai_dac_thu IS NOT NEW.phan_loai_dac_thu OR OLD.nhom_lk IS NOT NEW.nhom_lk
BEGIN
  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Bật / tắt mã: ' || CASE WHEN COALESCE(OLD.bat_tat, 0) = 1 THEN 'Bật' ELSE 'Tắt' END || ' → ' || CASE WHEN COALESCE(NEW.bat_tat, 0) = 1 THEN 'Bật' ELSE 'Tắt' END,
    NEW.nguoi_sua_cuoi, datetime('now', '+7 hours')
  WHERE OLD.bat_tat IS NOT NEW.bat_tat;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'LK đặc thù: ' || CASE WHEN COALESCE(OLD.dac_thu, 0) = 1 THEN 'Bật' ELSE 'Tắt' END || ' → ' || CASE WHEN COALESCE(NEW.dac_thu, 0) = 1 THEN 'Bật' ELSE 'Tắt' END,
    NEW.nguoi_sua_cuoi, datetime('now', '+7 hours')
  WHERE OLD.dac_thu IS NOT NEW.dac_thu;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Only sửa chữa: ' || CASE WHEN COALESCE(OLD.chi_sua_chua, 0) = 1 THEN 'Bật' ELSE 'Tắt' END || ' → ' || CASE WHEN COALESCE(NEW.chi_sua_chua, 0) = 1 THEN 'Bật' ELSE 'Tắt' END,
    NEW.nguoi_sua_cuoi, datetime('now', '+7 hours')
  WHERE OLD.chi_sua_chua IS NOT NEW.chi_sua_chua;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Không kiểm tra tồn kho: ' || CASE WHEN COALESCE(OLD.khong_kiem_ton, 0) = 1 THEN 'Bật' ELSE 'Tắt' END || ' → ' || CASE WHEN COALESCE(NEW.khong_kiem_ton, 0) = 1 THEN 'Bật' ELSE 'Tắt' END,
    COALESCE(NEW.nguoi_sua_cuoi, CASE WHEN NEW.khong_kiem_ton_luc IS NOT OLD.khong_kiem_ton_luc THEN NEW.khong_kiem_ton_nguoi END), datetime('now', '+7 hours')
  WHERE OLD.khong_kiem_ton IS NOT NEW.khong_kiem_ton;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Cho phép giá 0: ' || CASE WHEN COALESCE(OLD.cho_phep_gia_0, 0) = 1 THEN 'Bật' ELSE 'Tắt' END || ' → ' || CASE WHEN COALESCE(NEW.cho_phep_gia_0, 0) = 1 THEN 'Bật' ELSE 'Tắt' END,
    COALESCE(NEW.nguoi_sua_cuoi, CASE WHEN NEW.cho_phep_gia_0_luc IS NOT OLD.cho_phep_gia_0_luc THEN NEW.cho_phep_gia_0_nguoi END), datetime('now', '+7 hours')
  WHERE OLD.cho_phep_gia_0 IS NOT NEW.cho_phep_gia_0;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Cấm bán: ' || CASE WHEN COALESCE(OLD.cam_ban, 0) = 1 THEN 'Bật' ELSE 'Tắt' END || ' → ' || CASE WHEN COALESCE(NEW.cam_ban, 0) = 1 THEN 'Bật' ELSE 'Tắt' END,
    NEW.nguoi_sua_cuoi, datetime('now', '+7 hours')
  WHERE OLD.cam_ban IS NOT NEW.cam_ban;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Thuế VAT: ' || CASE WHEN OLD.thue_vat IS NULL THEN '(trống)' ELSE printf('%g', OLD.thue_vat) || '%' END || ' → ' || CASE WHEN NEW.thue_vat IS NULL THEN '(trống)' ELSE printf('%g', NEW.thue_vat) || '%' END,
    COALESCE(NEW.nguoi_sua_cuoi, CASE WHEN NEW.thue_vat_luc IS NOT OLD.thue_vat_luc THEN NEW.thue_vat_nguoi END), datetime('now', '+7 hours')
  WHERE OLD.thue_vat IS NOT NEW.thue_vat;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Phân loại đặc thù: ' || COALESCE(OLD.phan_loai_dac_thu, '(trống)') || ' → ' || COALESCE(NEW.phan_loai_dac_thu, '(trống)'),
    NEW.nguoi_sua_cuoi, datetime('now', '+7 hours')
  WHERE OLD.phan_loai_dac_thu IS NOT NEW.phan_loai_dac_thu;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Nhóm linh kiện: ' || COALESCE(OLD.nhom_lk, '(trống)') || ' → ' || COALESCE(NEW.nhom_lk, '(trống)'),
    NEW.nguoi_sua_cuoi, datetime('now', '+7 hours')
  WHERE OLD.nhom_lk IS NOT NEW.nhom_lk;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Giá bán: ' || CASE WHEN OLD.gia_ban IS NULL THEN '(trống)' ELSE replace(printf('%,d', CAST(OLD.gia_ban AS INTEGER)), ',', '.') END || ' → ' || CASE WHEN NEW.gia_ban IS NULL THEN '(trống)' ELSE replace(printf('%,d', CAST(NEW.gia_ban AS INTEGER)), ',', '.') END,
    NEW.nguoi_sua_cuoi, datetime('now', '+7 hours')
  WHERE NEW.nguoi_sua_cuoi IS NOT NULL AND OLD.gia_ban IS NOT NEW.gia_ban;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Giá trị công nợ: ' || CASE WHEN OLD.gia_tri_cong_no IS NULL THEN '(trống)' ELSE replace(printf('%,d', CAST(OLD.gia_tri_cong_no AS INTEGER)), ',', '.') END || ' → ' || CASE WHEN NEW.gia_tri_cong_no IS NULL THEN '(trống)' ELSE replace(printf('%,d', CAST(NEW.gia_tri_cong_no AS INTEGER)), ',', '.') END,
    NEW.nguoi_sua_cuoi, datetime('now', '+7 hours')
  WHERE NEW.nguoi_sua_cuoi IS NOT NULL AND OLD.gia_tri_cong_no IS NOT NEW.gia_tri_cong_no;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Phân loại: ' || COALESCE(OLD.don_vi, '(trống)') || ' → ' || COALESCE(NEW.don_vi, '(trống)'),
    NEW.nguoi_sua_cuoi, datetime('now', '+7 hours')
  WHERE NEW.nguoi_sua_cuoi IS NOT NULL AND OLD.don_vi IS NOT NEW.don_vi;

  INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
  SELECT NEW.ma_linh_kien, 'Doi cai dat',
    'Ghi chú: ' || COALESCE(OLD.ghi_chu, '(trống)') || ' → ' || COALESCE(NEW.ghi_chu, '(trống)'),
    NEW.nguoi_sua_cuoi, datetime('now', '+7 hours')
  WHERE NEW.nguoi_sua_cuoi IS NOT NULL AND OLD.ghi_chu IS NOT NEW.ghi_chu;

  UPDATE linh_kien SET nguoi_sua_cuoi = NULL WHERE ma_linh_kien = NEW.ma_linh_kien AND nguoi_sua_cuoi IS NOT NULL;
END;

-- Lần đổi gần nhất TRƯỚC khi có nhật ký (chỉ còn người / giờ của lần cuối) -> ghi 1 dòng để màn lịch sử có điểm bắt đầu.
INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
SELECT ma_linh_kien, 'Doi cai dat',
       'Không kiểm tra tồn kho: ' || CASE WHEN COALESCE(khong_kiem_ton, 0) = 1 THEN 'Bật' ELSE 'Tắt' END || ' (lần đổi gần nhất trước khi có nhật ký)',
       khong_kiem_ton_nguoi, khong_kiem_ton_luc
FROM linh_kien WHERE khong_kiem_ton_luc IS NOT NULL;

INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
SELECT ma_linh_kien, 'Doi cai dat',
       'Cho phép giá 0: ' || CASE WHEN COALESCE(cho_phep_gia_0, 0) = 1 THEN 'Bật' ELSE 'Tắt' END || ' (lần đổi gần nhất trước khi có nhật ký)',
       cho_phep_gia_0_nguoi, cho_phep_gia_0_luc
FROM linh_kien WHERE cho_phep_gia_0_luc IS NOT NULL;

INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ghi_chu, nguoi_thuc_hien, thoi_gian)
SELECT ma_linh_kien, 'Doi cai dat',
       'Thuế VAT: ' || CASE WHEN thue_vat IS NULL THEN '(trống)' ELSE printf('%g', thue_vat) || '%' END || ' (lần đổi gần nhất trước khi có nhật ký)',
       thue_vat_nguoi, thue_vat_luc
FROM linh_kien WHERE thue_vat_luc IS NOT NULL;
