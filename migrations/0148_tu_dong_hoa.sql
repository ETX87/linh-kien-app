-- TDH-048 (25/12/2026): may lam viec chuan, cong tac Tat / Chay thu / Bat (app_settings khoa 'tdh_<quy_tac>', khong co = TAT). lib/tuDongHoa.ts.
INSERT INTO users (email, ten, vai_tro, trang_thai_duyet) VALUES ('may-tu-lam@linhkien.internal', 'Hệ thống (tự động)', NULL, 'Da duyet')
ON CONFLICT(email) DO NOTHING;
CREATE TABLE IF NOT EXISTS tu_dong_hoa_log (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  quy_tac   TEXT NOT NULL,   -- phieu | ticket
  doi_tuong TEXT NOT NULL,   -- PMH-... / TLK-...
  che_do    TEXT NOT NULL,   -- thu | bat
  ket_qua   TEXT NOT NULL,   -- lam | de_nguoi
  noi_dung  TEXT NOT NULL,
  luc       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tdh_log_luc ON tu_dong_hoa_log (quy_tac, luc);
CREATE INDEX IF NOT EXISTS idx_tdh_log_dt ON tu_dong_hoa_log (doi_tuong, quy_tac);
