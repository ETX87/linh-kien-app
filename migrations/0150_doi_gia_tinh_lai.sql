-- TDH-065 phan 3 (28/12/2026): gia danh muc doi -> phieu CHUA khoa tien tinh lai ngay; KTV da chuyen ma thieu -> "Chờ KTV chuyển bổ sung".
-- Y 2 chu he thong chot 25/12/2026: "KTV đã chuyển mà giá tăng -> báo KTV chuyển bổ sung, ghi rõ trên phiếu".

-- Lich su ma: gia cu / gia moi, JSON { ny, ktv, dp } (hanh_dong 'Doi gia gia88', 'Gia tam', 'Dong bo gia don').
ALTER TABLE linh_kien_log ADD COLUMN gia_cu TEXT;
ALTER TABLE linh_kien_log ADD COLUMN gia_moi TEXT;

-- Vi sao tien phieu doi, cho o canh bao dau phieu: JSON { luc, tien_cu, tien_moi, da_chuyen, bo_sung, ngay_chuyen, xong, dong: [{ ma, ten, sl, cu, moi, loai }] }.
-- da_chuyen = so KTV da bao chuyen truoc khi gia doi (null = chua chuyen). Ghi o lib/doiGia.ts.
ALTER TABLE phieu_xuat_kho ADD COLUMN gia_doi TEXT;

-- Hang doi tinh lai: 1 dong / KTV x ma. Ghi cung batch doi gia, xu ly ngay sau do; con sot (qua nhieu KTV, loi giua chung) thi cron moi gio lam tiep.
CREATE TABLE gia_doi_cho_tinh (
    nguoi_nhan_hang TEXT NOT NULL,
    ma_lk           TEXT NOT NULL,
    gia_cu          TEXT NOT NULL,
    gia_moi         TEXT NOT NULL,
    nguoi           TEXT,
    luc             TEXT NOT NULL,
    PRIMARY KEY (nguoi_nhan_hang, ma_lk)
);
