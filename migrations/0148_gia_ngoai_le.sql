-- Migration 0148 (26/12/2026, v1.643): TDH-071 / 3TNV-2601368 - chan nhap tay gia du phong khi KTV vuot han muc (BRD thiet-ke/chan-gia-du-phong.html).
-- Moi lan nguoi nhap GHI LY DO de luu gia chot bi chan = 1 dong. Bang RIENG (khong phai cot cua dat_don_hang): `SELECT ddh.*` tra ca cho KTV, con ly do
-- noi bo chi Ke toan / Kho / TN / Admin duoc xem (lib/chanGiaDuPhong.ts ngoaiLeCuaCacDon). Gia chot doi lan nua -> dong cu dat het_luc (het hieu luc, giu
-- lam lich su); nhan tren phieu chi hien dong con hieu luc.
CREATE TABLE gia_ngoai_le (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dat_don_hang_id TEXT NOT NULL REFERENCES dat_don_hang(id),
  loai TEXT NOT NULL CHECK (loai IN ('vuot_han_muc', 'mua_hang')),
  gia_he_thong REAL NOT NULL,
  gia_moi REAL NOT NULL,
  so_luong INTEGER NOT NULL,
  vuot REAL,
  ly_do TEXT NOT NULL,
  nguoi TEXT NOT NULL,
  luc TEXT NOT NULL,
  het_luc TEXT
);
CREATE INDEX idx_gia_ngoai_le_don ON gia_ngoai_le(dat_don_hang_id);
