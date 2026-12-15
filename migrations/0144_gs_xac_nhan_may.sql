-- Migration 0144: GS KHU VỰC XÁC NHẬN MÁY TỪ KHO (15/12/2026 — chủ hệ thống, phiên khovan):
-- "thêm 1 luồng 'GS khu vực xác nhận' => thông tin tương tự bàn giao KTV SCVP. => đẩy sang app linh kiện thêm menu
--  'Chờ giám sát xác nhận máy từ kho' => thêm SLA 8h + cảnh báo như các logic khác."
-- Chốt: GS = GS chính khu vực của KTV (khovan hiện mặc định), không có thì Kho chọn; GS Xác nhận / Từ chối (lý do); SLA 8 giờ làm việc.
-- Kho tạo phiếu Giao nhận phương án "GS khu vực xác nhận" trên khovan → khovan gọi POST /api/khovan-partner/kho-action/gs-may (routes/partnerKho.ts)
-- → 1 dòng ở đây "Cho GS xac nhan" → GS chính / GS phụ của khu vực (hoặc email_gs Kho chọn) xử lý ở menu mới → kết quả báo về khovan qua
-- khovan_outbox (loai 'GSX', lib/khovanOutbox.ts). Chỉ THÊM bảng / trigger / dòng cấu hình SLA — không sửa bảng cũ.

CREATE TABLE IF NOT EXISTS gs_xac_nhan_may (
  id              TEXT PRIMARY KEY,            -- id phiếu bên khovan (shipments.id)
  ma_phieu        TEXT NOT NULL,               -- mã phiếu khovan GN-YYMMDD-NNN (hiển thị, vi phạm SLA)
  khu_vuc_ma      TEXT,                        -- khu vực GS phụ trách (theo KTV, hoặc Kho chọn)
  email_gs        TEXT,                        -- GS được giao (GS chính lúc tạo / Kho chọn)
  ktv_ma          TEXT,
  nguoi_gui       TEXT,
  loai_doi_tuong  TEXT,                        -- ktv | doi_tac | khach_le
  hang            TEXT,                        -- may | linh_kien
  tinh_trang      TEXT,                        -- cu | moi | xac
  nhan_hang       TEXT,
  so_thung        INTEGER,
  dvvc            TEXT,
  ma_van_chuyen   TEXT,
  ma_yeu_cau      TEXT,                        -- mã case / Lada (nối ", ")
  ghi_chu         TEXT,
  mien            TEXT,
  kho_nguoi_nhan  TEXT,                        -- tên nhân viên Kho tạo phiếu
  kho_nhan_luc    TEXT,                        -- giờ Kho nhận (ISO từ khovan)
  trang_thai      TEXT NOT NULL DEFAULT 'Cho GS xac nhan'
                  CHECK (trang_thai IN ('Cho GS xac nhan', 'GS da xac nhan', 'GS tu choi', 'Da huy')),
  nguoi_xu_ly     TEXT,
  xu_ly_luc       TEXT,
  ly_do           TEXT,
  tao_luc         TEXT NOT NULL,               -- giờ VN "YYYY-MM-DD HH:MM:SS" — mốc vào bước (SLA)
  cap_nhat_luc    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gsxnm_tt ON gs_xac_nhan_may(trang_thai, khu_vuc_ma);
CREATE INDEX IF NOT EXISTS idx_gsxnm_gs ON gs_xac_nhan_may(email_gs, trang_thai);

-- Nhật ký từng bước (luồng mốc, chi tiết) + nguồn cho bộ quét vi phạm (moc = tao_luc của lượt chờ đó).
CREATE TABLE IF NOT EXISTS gs_xac_nhan_may_log (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  phieu_id  TEXT NOT NULL,
  trang_thai TEXT NOT NULL,
  moc       TEXT NOT NULL,
  nguoi     TEXT,
  ghi_chu   TEXT,
  luc       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gsxnm_log ON gs_xac_nhan_may_log(phieu_id, id);

-- Kết quả GS → báo khovan (hàng đợi có sẵn, migration 0142).
CREATE TRIGGER IF NOT EXISTS trg_kvo_gsx AFTER UPDATE OF trang_thai ON gs_xac_nhan_may
WHEN OLD.trang_thai IS NOT NEW.trang_thai AND NEW.trang_thai IN ('GS da xac nhan', 'GS tu choi') BEGIN
  INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts) VALUES ('GSX', NEW.id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;

-- SLA 8 giờ làm việc (Admin chỉnh được ở Quá hạn & vi phạm › Cấu hình SLA).
INSERT OR IGNORE INTO sla_buoc (ma, so_gio, gio_giai_trinh) VALUES ('gs_xac_nhan_may', 8, 8);
