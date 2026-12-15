-- Migration 0145: báo khovan cờ "Đã in phiếu" của phiếu xuất (15/12/2026 — khovan thêm "Chờ kho in / Kho đã in / Đã gửi chờ nhận" ở Gửi đi, đồng bộ 2 chiều;
-- chủ hệ thống: "danh sách chờ gửi hàng, thêm trạng thái chờ in phiếu, đã in, đã gửi chờ nhận tương tự các hệ thống đổi trả, linh kiện").
-- Dựng lại trigger trg_kvo_pxk (migration 0142) để bắt thêm da_in_phieu; lib/khovanOutbox.ts gửi kèm `da_in` khi PXK "Da chot xong don xuat".
-- Không đổi dữ liệu nghiệp vụ. Đưa 1 lần các phiếu đang chờ Kho gửi mà đã in vào hàng đợi để khovan khớp ngay.
DROP TRIGGER IF EXISTS trg_kvo_pxk;
CREATE TRIGGER IF NOT EXISTS trg_kvo_pxk AFTER UPDATE OF trang_thai_hien_tai, ma_van_don, da_in_phieu ON phieu_xuat_kho
WHEN OLD.trang_thai_hien_tai IS NOT NEW.trang_thai_hien_tai OR OLD.ma_van_don IS NOT NEW.ma_van_don OR OLD.da_in_phieu IS NOT NEW.da_in_phieu BEGIN
  INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts) VALUES ('PXK', NEW.id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;
INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts)
  SELECT 'PXK', id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now') FROM phieu_xuat_kho
   WHERE trang_thai_hien_tai = 'Da chot xong don xuat' AND da_in_phieu = 1 AND COALESCE(loai_don, '') <> 'tra_hang';
