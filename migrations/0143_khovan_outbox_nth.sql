-- Migration 0143 (15/12/2026, khovan — NTH qua khovan): báo khovan phiếu "KTV báo nhận thiếu" (nhan_thieu) qua hàng đợi khovan_outbox (0142).
-- Tạo phiếu / đổi trạng thái → loai 'NTH'. lib/khovanOutbox.ts xả → khovan POST /api/v1/thieu-hang (loai NTH). Chỉ ghi outbox, không đụng nghiệp vụ.
CREATE TRIGGER IF NOT EXISTS trg_kvo_nth_i AFTER INSERT ON nhan_thieu BEGIN
  INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts) VALUES ('NTH', NEW.id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;
CREATE TRIGGER IF NOT EXISTS trg_kvo_nth_u AFTER UPDATE OF trang_thai, phuong_an ON nhan_thieu
WHEN OLD.trang_thai IS NOT NEW.trang_thai OR OLD.phuong_an IS NOT NEW.phuong_an BEGIN
  INSERT OR REPLACE INTO khovan_outbox (loai, ma, ts) VALUES ('NTH', NEW.id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;
