/**
 * TDH-048 - may lam viec chuan cua app Dat linh kien. Cong tac tat (mac dinh) | thu (chi ghi nhat ky) | bat, o app_settings 'tdh_<quy_tac>'.
 *  - phieu : Ke toan luu ma don hang -> phieu tu sang "Cho ke toan"; luu ma MISA -> tu chot. Man hinh goi CHINH POST /phieu-xuat-kho/:id/log
 *            ngay sau khi luu (giu nguyen moi dieu kien chan + viec phu cua route do), khong co duong chot thu hai.
 *  - ticket: ticket thieu hang moi -> may tiep nhan; het hang ca 2 mien, khong co ma thay the, chua co don mua dang ve -> chuyen Mua hang.
 */
import type { Env } from "../types";
import { bumpVersions } from "./dataVersions";
import { notifyWorkflowTask } from "./taskNotify";
import { getMocTonKhoCongTy } from "./tonKhoCongTy";
import { nowVN } from "./vnTime";

export const NGUOI_MAY = "may-tu-lam@linhkien.internal";
export const QUY_TAC = ["phieu", "ticket"] as const;
export type QuyTac = (typeof QUY_TAC)[number];
export type CheDo = "tat" | "thu" | "bat";
export interface CongTac { che_do: CheDo; ly_do: string | null; nguoi: string | null; luc: string | null }

export async function docCongTac(db: D1Database, q: QuyTac): Promise<CongTac> {
  const tat: CongTac = { che_do: "tat", ly_do: null, nguoi: null, luc: null };
  const r = await db.prepare("SELECT value FROM app_settings WHERE key = ?").bind(`tdh_${q}`).first<{ value: string }>();
  try {
    const v = r ? (JSON.parse(r.value) as CongTac) : tat;
    return ["tat", "thu", "bat"].includes(v.che_do) ? { ...tat, ...v } : tat;
  } catch {
    return tat;
  }
}

export async function ghiCongTac(db: D1Database, q: QuyTac, cheDo: CheDo, lyDo: string, nguoi: string): Promise<void> {
  const luc = nowVN();
  await db.prepare(
    `INSERT INTO app_settings (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
  ).bind(`tdh_${q}`, JSON.stringify({ che_do: cheDo, ly_do: lyDo.slice(0, 300), nguoi, luc } satisfies CongTac), nguoi, luc).run();
}

export function stmtLog(db: D1Database, q: QuyTac, doiTuong: string, cheDo: CheDo, ketQua: "lam" | "de_nguoi", noiDung: string): D1PreparedStatement {
  return db.prepare("INSERT INTO tu_dong_hoa_log (quy_tac, doi_tuong, che_do, ket_qua, noi_dung, luc) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(q, doiTuong, cheDo, ketQua, noiDung.slice(0, 500), nowVN());
}

/** Chay thu quy tac "phieu": luu ma xong thi ghi lai may SE lam gi. Goi trong waitUntil, khong chan thao tac cua Ke toan. */
export async function ghiThuPhieu(db: D1Database, pxkId: string, viec: string): Promise<void> {
  if ((await docCongTac(db, "phieu")).che_do === "thu") await stmtLog(db, "phieu", pxkId, "thu", "lam", viec).run();
}

const TON_CU_TOI_DA_NGAY = 2;
interface TicketMoi { id: string; don_id: string; ma_lk: string; ten: string | null; sl: number; ton: number; kho_con: string | null; thay_con: string | null; dang_mua: string | null }

/** Xu ly moi ticket TLK dang "Cho kho xu ly" cua don "Cho hang" - sau khi mo ticket + moi gio. */
export async function tuXuLyTicket(env: Env): Promise<{ chuyen: number; giu: number }> {
  const db = env.DB;
  const ct = await docCongTac(db, "ticket");
  const kq = { chuyen: 0, giu: 0 };
  if (ct.che_do === "tat") return kq;
  // Ton kho MISA qua cu -> khong doan, de Kho lam nhu cu.
  const moc = await getMocTonKhoCongTy(db);
  const luc = nowVN();
  if (!moc || Date.parse(`${luc.slice(0, 10)}T00:00:00Z`) - Date.parse(`${moc.slice(0, 10)}T00:00:00Z`) > TON_CU_TOI_DA_NGAY * 86_400_000) return kq;
  const { results } = await db.prepare(
    `WITH tk AS (
       SELECT t.id, t.dat_don_hang_id AS don_id, d.ma_lk, d.ten_lk_snapshot AS ten, d.so_luong_de_xuat AS sl
       FROM dat_don_hang d JOIN thieu_lk t ON t.dat_don_hang_id = d.id
       WHERE d.trang_thai_hien_tai = 'Cho hang' AND d.loai_don IN ('mua', 'cong_no')
         AND (SELECT l.trang_thai FROM thieu_lk_log l WHERE l.thieu_lk_id = t.id ORDER BY l.id DESC LIMIT 1) = 'Cho kho xu ly'
         ${ct.che_do === "thu" ? "AND NOT EXISTS (SELECT 1 FROM tu_dong_hoa_log g WHERE g.doi_tuong = t.id AND g.quy_tac = 'ticket')" : ""}
       LIMIT 100)
     SELECT tk.*,
       (SELECT COALESCE(SUM(MAX(k.cuoi_ky, 0)), 0) FROM kho_cong_ty_ton_kho k JOIN kho_cong_ty c ON c.ma = k.kho_ma AND c.bat_tat = 1 WHERE k.ma_hang = tk.ma_lk) AS ton,
       (SELECT group_concat(k.kho_ma || ' ' || CAST(k.cuoi_ky AS INTEGER), ', ') FROM kho_cong_ty_ton_kho k JOIN kho_cong_ty c ON c.ma = k.kho_ma AND c.bat_tat = 1
         WHERE k.ma_hang = tk.ma_lk AND k.cuoi_ky > 0) AS kho_con,
       (SELECT group_concat(DISTINCT k.ma_hang) FROM lk_nhom_thay_the_ct a JOIN lk_nhom_thay_the_ct b ON b.nhom_id = a.nhom_id AND b.ma_lk <> a.ma_lk
          JOIN kho_cong_ty_ton_kho k ON k.ma_hang = b.ma_lk AND k.cuoi_ky > 0 JOIN kho_cong_ty c ON c.ma = k.kho_ma AND c.bat_tat = 1 WHERE a.ma_lk = tk.ma_lk) AS thay_con,
       (SELECT MAX(t2.ma_eo_mua) FROM thieu_lk t2 JOIN dat_don_hang d2 ON d2.id = t2.dat_don_hang_id
          WHERE d2.ma_lk = tk.ma_lk AND d2.trang_thai_hien_tai = 'Cho hang' AND t2.id <> tk.id AND COALESCE(t2.ma_eo_mua, '') <> '') AS dang_mua
     FROM tk`,
  ).all<TicketMoi>();
  if (!results.length) return kq;

  const chuyen: TicketMoi[] = [];
  for (const t of results) {
    const giu = t.ton > 0 ? `kho còn hàng: ${t.kho_con}` : t.thay_con ? `mã thay thế còn hàng: ${t.thay_con}` : t.dang_mua ? `đang có đơn mua ${t.dang_mua}` : null;
    const cau = giu ? `Hệ thống tiếp nhận — ${giu}, Kho kiểm tra` : "Hệ thống tiếp nhận — tồn mọi kho 0, chưa có đơn mua đang về";
    const lenh = [stmtLog(db, "ticket", t.id, ct.che_do, giu ? "de_nguoi" : "lam", giu ? `${giu} — để Kho xử lý` : "Hết hàng cả 2 miền — chuyển Mua hàng")];
    if (ct.che_do === "bat") {
      // INSERT ... WHERE buoc cuoi van la "Cho kho xu ly": Kho vua bam tay thi may thoi.
      const chen = (tt: string, cuoi: string, ghiChu: string) => db.prepare(
        `INSERT INTO thieu_lk_log (thieu_lk_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu)
         SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT l.trang_thai FROM thieu_lk_log l WHERE l.thieu_lk_id = ?1 ORDER BY l.id DESC LIMIT 1) = ?6`,
      ).bind(t.id, tt, NGUOI_MAY, luc, ghiChu, cuoi);
      lenh.unshift(chen("Kho da tiep nhan", "Cho kho xu ly", cau));
      if (!giu) lenh.splice(1, 0, chen("Cho mua hang", "Kho da tiep nhan", "Hệ thống chuyển Mua hàng — hết hàng cả 2 miền"));
      const r = await db.batch(lenh);
      if (!r[0].meta.changes) continue;
    } else await db.batch(lenh);
    if (giu) kq.giu++;
    else { kq.chuyen++; chuyen.push(t); }
  }
  if (ct.che_do === "bat" && kq.chuyen + kq.giu > 0) await bumpVersions(db, ["dat_mua_lk"]);
  if (ct.che_do === "bat" && chuyen.length) {
    const ds = await db.prepare("SELECT email FROM users WHERE la_mua_hang = 1 AND trang_thai_duyet = 'Da duyet' AND COALESCE(bi_khoa, 0) = 0").all<{ email: string }>();
    for (const t of ds.results.length ? chuyen : [])
      await notifyWorkflowTask(env, db, {
        cat1Emails: ds.results.map((r) => r.email), otherRoles: [], emailGsList: [], pastActors: [], title: "Ticket thiếu hàng cần đặt mua",
        body: `Hệ thống chuyển ticket ${t.id} — ${t.ma_lk} ${t.ten ?? ""} (x${t.sl}) sang Mua hàng: hết hàng cả 2 miền`, linkType: "don_hang", linkId: t.don_id,
      }).catch((e) => console.error("[tdh-ticket] bao Mua hang", e));
  }
  return kq;
}
