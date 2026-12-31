// VAT mac dinh toan he (2026-12-31, v1.659): 8% den het 31/12/2026, 10% tu 00:00 01/01/2027 gio VN.
// Ma tao moi sau moc: trigger trg_linh_kien_vat_mac_dinh (migration 0153).
import { nowVN } from "./vnTime";

const MOC_VAT_10 = "2027-01-01 00:00:00";
const KHOA_DA_DOI = "vat_10_tu_2027";

export function vatMacDinh(): number {
  return nowVN() >= MOC_VAT_10 ? 10 : 8;
}

// Doi TOAN BO ma sang 10% DUNG 1 LAN khi qua moc (co app_settings) - sau do Ke toan / Admin sua ma nao ve muc khac thi giu nguyen.
// Goi tu cron dau gio va truoc khi dung file MISA, nen cron tre / loi thi file tai sau 00:00 van dung. Tra ve so dong da ghi (gom ca dong nhat ky do trigger), 0 = khong doi gi.
// Ca 3 cau trong 1 batch (1 giao dich): hai noi goi cung luc cung chi doi 1 lan.
export async function apDungVat10(db: D1Database): Promise<number> {
  const luc = nowVN();
  if (luc < MOC_VAT_10) return 0;
  const daDoi = await db.prepare("SELECT 1 AS co FROM app_settings WHERE key = ?").bind(KHOA_DA_DOI).first();
  if (daDoi) return 0;
  const [r] = await db.batch([
    db
      .prepare("UPDATE linh_kien SET thue_vat = 10, thue_vat_nguoi = NULL, thue_vat_luc = ? WHERE thue_vat <> 10 AND NOT EXISTS (SELECT 1 FROM app_settings WHERE key = ?)")
      .bind(luc, KHOA_DA_DOI),
    db.prepare("INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, '1', ?)").bind(KHOA_DA_DOI, luc),
    // Xoa hash danh muc -> /linh-kien/version tinh lai, may dang mo khong giu ban nho con 8% (lib/contentHash.ts).
    db.prepare("DELETE FROM content_versions WHERE ten_bang = 'linh_kien'"),
  ]);
  return r.meta.changes ?? 0;
}
