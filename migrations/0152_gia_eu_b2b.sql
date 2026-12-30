-- LK B2B tinh Gia EU (End User), chua co Gia EU -> gia niem yet (chu he thong chot 30/12/2026, thay quy tac Gia KTV v1.575). Cong thuc: lib/pxkRecalculate.ts giaB2b.

-- Nhan loai chiet khau he thong moi.
INSERT OR IGNORE INTO settings_loai_chiet_khau (ma, ten, stt) VALUES ('GIA_EU', 'Giá EU (linh kiện B2B)', 4);

-- Don B2B CHUA khoa tien: xep KTV vao hang doi tinh lai (cron 30 phut xu ly, lib/doiGia.ts xuLyGiaDoi). Phieu da khoa tien khong doi.
INSERT OR IGNORE INTO gia_doi_cho_tinh (nguoi_nhan_hang, ma_lk, gia_cu, gia_moi, nguoi, luc)
SELECT DISTINCT d.nguoi_nhan_hang, l.ma_linh_kien,
       json_object('ny', l.gia_ban, 'ktv', l.gia_tri_cong_no, 'dp', l.gia_du_phong, 'eu', NULL),
       json_object('ny', l.gia_ban, 'ktv', l.gia_tri_cong_no, 'dp', l.gia_du_phong, 'eu', l.gia_eu),
       NULL, strftime('%Y-%m-%d %H:%M:%S', 'now', '+7 hours')
FROM dat_don_hang d JOIN linh_kien l ON l.ma_linh_kien = d.ma_lk
WHERE l.nhom_lk = 'b2b' AND l.gia_eu > 0 AND d.nguoi_nhan_hang IS NOT NULL AND d.doi_tac_ma IS NULL
  AND (d.loai_don = 'mua' OR (d.loai_don = 'cong_no' AND instr(COALESCE(d.loai_de_xuat, ''), 'TRỪ CÔNG NỢ') > 0))
  AND d.trang_thai_hien_tai NOT IN ('TN tu choi', 'Da huy')
  AND NOT EXISTS (SELECT 1 FROM phieu_xuat_kho_dong pd JOIN phieu_xuat_kho p ON p.id = pd.phieu_xuat_kho_id
                  WHERE pd.dat_don_hang_id = d.id AND p.trang_thai_hien_tai NOT IN ('Dang tao phieu', 'Ke toan huy'));
