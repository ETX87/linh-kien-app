-- Migration 0146 (15/12/2026, v1.627): MUA HANG DONG Y -> TU TAO EO NHAP BEN APP EO MUA HANG.
-- Yeu cau: "Khi mua hàng xác nhận đồng ý chuyển sang mua hàng của một đơn thiếu linh kiện thì tự động trên hệ thống EO MUA HÀNG sẽ tạo ra một EO
-- đơn chờ đặt với đầy đủ thông tin ... (1 PO có thể có nhiều yc) => sử dụng API tạo EO bên EO mua hàng". Phuong an duyet 15/12/2026.
--
-- 1) Trang thai log MOI 'Mua hang da len EO': Mua hang bam "Đồng ý mua · Lên EO" -> dong ticket da nam trong PO Nhap (MH-...) ben EO.
--    Cron dong bo EO (lib/dongBoNgayEo.ts) thay PO ban hanh (3TDO-...) -> tu ghi 'Mua hang da dat' + ma EO.
--    SQLite khong ALTER CHECK duoc -> rebuild cung khuon 0093 (giu id + 2 index) + tao lai trigger khovan (0142) vi DROP TABLE xoa trigger.
CREATE TABLE thieu_lk_log_new (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    thieu_lk_id  TEXT NOT NULL REFERENCES thieu_lk(id),
    trang_thai   TEXT NOT NULL CHECK (trang_thai IN (
                     'Cho kho xu ly', 'Kho da tiep nhan', 'Kho da cap nhat',
                     'Cho mua hang', 'Mua hang da len EO', 'Mua hang da dat', 'Mua hang tu choi',
                     'Kho xac nhan hang da ve', 'Kho tu choi sai TT',
                     'Da huy bo', 'Da ket thuc'
                 )),
    nguoi_xu_ly  TEXT NOT NULL REFERENCES users(email),
    ngay_xu_ly   TEXT NOT NULL DEFAULT (datetime('now')),
    ghi_chu      TEXT
);
INSERT INTO thieu_lk_log_new (id, thieu_lk_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu)
  SELECT id, thieu_lk_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu FROM thieu_lk_log;
DROP TABLE thieu_lk_log;
ALTER TABLE thieu_lk_log_new RENAME TO thieu_lk_log;
CREATE INDEX idx_tlkl_tlk ON thieu_lk_log(thieu_lk_id);
CREATE INDEX idx_tlkl_entity_order ON thieu_lk_log(thieu_lk_id, id);
CREATE TRIGGER IF NOT EXISTS trg_kvo_tlk_log AFTER INSERT ON thieu_lk_log BEGIN
  INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts) VALUES ('TLK', NEW.thieu_lk_id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;

-- 2) Nhat ky moi lan gui sang EO (1 lan gui = 1 nhom phan loai x 1 nguoi Mua hang; ma_ngoai = "LK-GUI-<id>" chong tao trung ben EO).
--    trang_thai: DANG_GUI (vua giu cho) | OK | LOI (EO tra loi ro rang, khong tao gi) | KHONG_RO (mat ket noi - lan sau tra cuu lai theo ma_ngoai).
--    po_dong = 1: PO Nhap nay da gui trinh / ban hanh -> khong gom them vao nua.
CREATE TABLE eo_po_gui (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    ma_ngoai       TEXT UNIQUE,
    nguoi          TEXT NOT NULL,
    nhom           TEXT NOT NULL,
    loai_hinh      TEXT,
    po_dich        TEXT,
    ticket_ids     TEXT NOT NULL,
    trang_thai     TEXT NOT NULL DEFAULT 'DANG_GUI',
    eo_code        TEXT,
    approval_code  TEXT,
    hanh_dong      TEXT,
    loi            TEXT,
    po_dong        INTEGER NOT NULL DEFAULT 0,
    created_at     TEXT NOT NULL,
    updated_at     TEXT
);
CREATE INDEX idx_eo_po_gui_gom ON eo_po_gui(nguoi, nhom, trang_thai, po_dong);

-- 3) Cau hinh quy doi (Admin sua o Cai dat > "Kết nối EO Mua hàng"). Mac dinh rut tu du lieu EO that (TLK da len EO 10-12/2026):
--    ma nhan hang LK -> NCC + loai hinh PO; khu vuc chua "MB" / "MN" -> kho nhan. Nguoi duyet mua de trong - Admin dien (API EO bat buoc).
INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES ('eo_tao_po', '{"bat":true,"phong_ban":"Phòng kế hoạch cung ứng","kho_mb":"Kho 6804 - Nguyễn Hữu Thọ","kho_mn":"Kho 6803 - Q2 HCM","nguoi_duyet":"","nhom":[{"ten":"KRF & Livotec","nhan_hang":["A059"],"nhom_lk":["karofi"],"supplier":"Karofi","loai_hinh":"PO.D101.KRF & Livotec nước","nguoi_duyet":""},{"ten":"MISHIO","nhan_hang":["A041"],"nhom_lk":[],"supplier":"Mishio","loai_hinh":"PO.D102.Khác","nguoi_duyet":""},{"ten":"CUCKOO","nhan_hang":["A046"],"nhom_lk":[],"supplier":"Cuckoo","loai_hinh":"PO.D102.Khác","nguoi_duyet":""},{"ten":"SANAKY","nhan_hang":["BH004"],"nhom_lk":[],"supplier":"Sanaky","loai_hinh":"PO.D102.Khác","nguoi_duyet":""},{"ten":"KHÁC","nhan_hang":[],"nhom_lk":[],"supplier":"","loai_hinh":"PO.D102.Khác","nguoi_duyet":"","mac_dinh":true}]}', datetime('now', '+7 hours'));
