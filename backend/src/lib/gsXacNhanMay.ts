import type { Env, AppUser } from "../types";
import { sendPushToUser } from "./webPush";
import { gsPhuCuaKhuVuc } from "./scopeDatMua";

/**
 * GS KHU VỰC XÁC NHẬN MÁY TỪ KHO (15/12/2026, migration 0144 — chủ hệ thống, phiên khovan: "thêm 1 luồng 'GS khu vực xác nhận' => thông tin
 * tương tự bàn giao KTV SCVP. => đẩy sang app linh kiện thêm menu 'Chờ giám sát xác nhận máy từ kho' => thêm SLA 8h + cảnh báo như các logic khác").
 * Chốt: GS chính khu vực của KTV (khovan hiện mặc định) — không có thì Kho chọn; GS Xác nhận / Từ chối (lý do bắt buộc); SLA 8 giờ làm việc
 * (bước vi phạm "gs_xac_nhan_may", lib/viPham.ts).
 *
 * Ai thấy / xử lý: Admin (mọi phiếu); tài khoản vai trò "Giam sat" là GS được giao (email_gs), GS chính (khu_vuc.gs_email) hoặc GS phụ
 * (user_khu_vuc) của khu vực phiếu.
 */
export const TT_CHO = "Cho GS xac nhan";
export const NHAN_TT_GSX: Record<string, string> = {
  "Cho GS xac nhan": "Chờ GS xác nhận",
  "GS da xac nhan": "GS đã xác nhận",
  "GS tu choi": "GS từ chối",
  "Da huy": "Đã huỷ (Kho đổi phương án)",
};

export const laAdmin = (u: AppUser) => u.vai_tro === "Admin";
export const laGs = (u: AppUser) => u.vai_tro === "Giam sat";

/** Điều kiện phạm vi trên alias `g` — trả null nếu user không được xem luồng này. 3 bind = email. */
export function phamViGsx(u: AppUser): { sql: string; binds: string[] } | null {
  if (laAdmin(u)) return { sql: "1 = 1", binds: [] };
  if (!laGs(u)) return null;
  return {
    sql: `(g.email_gs = ? OR g.khu_vuc_ma IN (SELECT ma FROM khu_vuc WHERE gs_email = ?) OR g.khu_vuc_ma IN (SELECT khu_vuc_ma FROM user_khu_vuc WHERE user_email = ?))`,
    binds: [u.email, u.email, u.email],
  };
}

/** Người nhận thông báo của 1 phiếu: GS được giao + GS chính + GS phụ khu vực (bỏ trùng). */
export async function nguoiNhanGsx(db: D1Database, khuVuc: string | null, emailGs: string | null): Promise<string[]> {
  const ds = new Set<string>();
  if (emailGs) ds.add(emailGs.toLowerCase());
  if (khuVuc) {
    const chinh = await db.prepare("SELECT gs_email FROM khu_vuc WHERE ma = ?").bind(khuVuc).first<{ gs_email: string | null }>();
    if (chinh?.gs_email) ds.add(chinh.gs_email.toLowerCase());
    for (const e of await gsPhuCuaKhuVuc(db, khuVuc)) ds.add(e.toLowerCase());
  }
  return [...ds];
}

export async function baoGsPhieuMoi(env: Env, p: { ma_phieu: string; khu_vuc_ma: string | null; email_gs: string | null; nguoi_gui: string | null }) {
  try {
    const ds = await nguoiNhanGsx(env.DB, p.khu_vuc_ma, p.email_gs);
    await Promise.all(ds.map((e) => sendPushToUser(env, e, {
      title: `Chờ GS xác nhận máy từ kho: ${p.ma_phieu}`,
      body: `${p.nguoi_gui ?? "Kho"} — xác nhận trong 8 giờ làm việc`,
      url: `/?gs_may=${encodeURIComponent(p.ma_phieu)}`,
    }).catch(() => undefined)));
  } catch (err) {
    console.error("[gsXacNhanMay] bao GS", err instanceof Error ? err.message : err);
  }
}

/** Gọi khovan (Service Binding + khoá hệ thống, như hàng đợi báo khovan) — đọc ảnh / thông tin phiếu mới nhất. */
export async function goiKhovan(env: Env, path: string): Promise<Response | null> {
  if (!env.KHOVAN_SYNC_SERVICE || !env.KHOVAN_SYNC_API_KEY) return null;
  try {
    return await env.KHOVAN_SYNC_SERVICE.fetch(`${env.KHOVAN_SYNC_BASE_URL.replace(/\/$/, "")}${path}`, {
      headers: { "X-Api-Key": env.KHOVAN_SYNC_API_KEY },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    console.error("[gsXacNhanMay] goi khovan", path, err instanceof Error ? err.message : err);
    return null;
  }
}
