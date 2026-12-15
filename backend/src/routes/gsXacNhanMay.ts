import { Hono, type Context } from "hono";
import type { Env } from "../types";
import { verifySessionMiddleware } from "../middleware/session";
import { loadUser } from "../middleware/loadUser";
import { nowVN } from "../lib/vnTime";
import { docCauHinh, tinhHan } from "../lib/viPham";
import { NHAN_TT_GSX, TT_CHO, goiKhovan, laAdmin, phamViGsx } from "../lib/gsXacNhanMay";

// Menu "Chờ giám sát xác nhận máy từ kho" (15/12/2026, migration 0144 — giải thích đầy đủ ở lib/gsXacNhanMay.ts).
// Admin xem / xử lý mọi phiếu; GS xem / xử lý phiếu khu vực mình (GS chính / GS phụ) hoặc phiếu Kho giao đích danh.
const gsXacNhanMay = new Hono<{ Bindings: Env }>();
gsXacNhanMay.use("*", verifySessionMiddleware, loadUser);

const COT = `g.*, (SELECT k.ten FROM khu_vuc k WHERE k.ma = g.khu_vuc_ma) AS khu_vuc_ten,
  (SELECT u.ten FROM users u WHERE u.email = g.email_gs) AS gs_ten,
  (SELECT u.ten FROM users u WHERE u.email = g.nguoi_xu_ly) AS nguoi_xu_ly_ten`;

async function slaGio(db: D1Database): Promise<{ so_gio: number; cuoi_tuan: boolean }> {
  const cfg = (await docCauHinh(db)).get("gs_xac_nhan_may");
  return { so_gio: cfg?.so_gio ?? 8, cuoi_tuan: !!cfg?.tinh_cuoi_tuan };
}
function themHan<T extends { tao_luc: string; trang_thai: string; xu_ly_luc?: string | null }>(r: T, sla: { so_gio: number; cuoi_tuan: boolean }, now: string) {
  const han = tinhHan(r.tao_luc, sla.so_gio, sla.cuoi_tuan);
  const ket = r.trang_thai === TT_CHO ? now : (r.xu_ly_luc ?? now);
  return { ...r, han, qua_han: r.trang_thai !== "Da huy" && ket > han, nhan_tt: NHAN_TT_GSX[r.trang_thai] ?? r.trang_thai };
}

// GET /?tu=YYYY-MM-DD — danh sách trong phạm vi (phiếu đang chờ luôn có; đã xử lý từ ngày `tu`, mặc định 30 ngày). Lọc / sắp ở máy.
gsXacNhanMay.get("/", async (c) => {
  const user = c.get("user");
  const pv = phamViGsx(user);
  if (!pv) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const tu = c.req.query("tu") || new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
  const { results } = await c.env.DB.prepare(
    `SELECT ${COT} FROM gs_xac_nhan_may g WHERE ${pv.sql} AND (g.trang_thai = ? OR g.tao_luc >= ?) ORDER BY g.tao_luc DESC LIMIT 2000`,
  ).bind(...pv.binds, TT_CHO, tu).all<{ tao_luc: string; trang_thai: string; xu_ly_luc: string | null }>();
  const sla = await slaGio(c.env.DB);
  const now = nowVN();
  return c.json({ phieu: results.map((r) => themHan(r, sla, now)), sla_gio: sla.so_gio, la_admin: laAdmin(user) });
});

// GET /dem — số đang chờ (+ quá hạn) trong phạm vi, cho số trên menu.
gsXacNhanMay.get("/dem", async (c) => {
  const pv = phamViGsx(c.get("user"));
  if (!pv) return c.json({ cho: 0, qua_han: 0 });
  const { results } = await c.env.DB.prepare(`SELECT g.tao_luc, g.trang_thai FROM gs_xac_nhan_may g WHERE ${pv.sql} AND g.trang_thai = ?`)
    .bind(...pv.binds, TT_CHO).all<{ tao_luc: string; trang_thai: string }>();
  const sla = await slaGio(c.env.DB);
  const now = nowVN();
  return c.json({ cho: results.length, qua_han: results.filter((r) => themHan(r, sla, now).qua_han).length });
});

async function docPhieu(c: Context<{ Bindings: Env }>, id: string) {
  const pv = phamViGsx(c.get("user"));
  if (!pv) return null;
  return c.env.DB.prepare(`SELECT ${COT} FROM gs_xac_nhan_may g WHERE (g.id = ? OR g.ma_phieu = ?) AND ${pv.sql}`)
    .bind(id, id, ...pv.binds).first<{ id: string; ma_phieu: string; tao_luc: string; trang_thai: string; xu_ly_luc: string | null }>();
}

// GET /:id — chi tiết + nhật ký + danh sách ảnh đọc trực tiếp từ khovan (ảnh Kho thêm sau vẫn thấy).
gsXacNhanMay.get("/:id", async (c) => {
  const p = await docPhieu(c, c.req.param("id"));
  if (!p) return c.json({ error: "NOT_FOUND" }, 404);
  const { results: log } = await c.env.DB.prepare(
    `SELECT l.*, (SELECT u.ten FROM users u WHERE u.email = l.nguoi) AS nguoi_ten FROM gs_xac_nhan_may_log l WHERE l.phieu_id = ? ORDER BY l.id`,
  ).bind(p.id).all();
  let anh: { id: string; file_name: string | null }[] = [];
  let loiAnh: string | null = null;
  const r = await goiKhovan(c.env, `/api/v1/gs-may/${encodeURIComponent(p.id)}`);
  if (r?.ok) anh = ((await r.json().catch(() => ({}))) as { anh?: typeof anh }).anh ?? [];
  else loiAnh = r ? `khovan trả lỗi ${r.status}` : "Không kết nối được khovan";
  const sla = await slaGio(c.env.DB);
  return c.json({ phieu: themHan(p, sla, nowVN()), log, anh, loi_anh: loiAnh, sla_gio: sla.so_gio });
});

// GET /:id/anh/:attId — ảnh kiện hàng (đọc qua khovan; ảnh Drive để riêng tư).
gsXacNhanMay.get("/:id/anh/:attId", async (c) => {
  const p = await docPhieu(c, c.req.param("id"));
  if (!p) return c.json({ error: "NOT_FOUND" }, 404);
  const r = await goiKhovan(c.env, `/api/v1/gs-may/${encodeURIComponent(p.id)}/anh/${encodeURIComponent(c.req.param("attId"))}`);
  if (!r?.ok || !r.body) return c.json({ error: "ANH_LOI" }, 502);
  return new Response(r.body, { headers: { "Content-Type": r.headers.get("Content-Type") || "image/jpeg", "Cache-Control": "private, max-age=86400" } });
});

// POST /:id/xu-ly { ket_qua: "xac_nhan" | "tu_choi", ly_do? } — từ chối bắt buộc lý do. Kết quả về khovan qua hàng đợi (trigger trg_kvo_gsx).
gsXacNhanMay.post("/:id/xu-ly", async (c) => {
  const user = c.get("user");
  const p = await docPhieu(c, c.req.param("id"));
  if (!p) return c.json({ error: "NOT_FOUND" }, 404);
  const b = await c.req.json<{ ket_qua?: string; ly_do?: string }>().catch(() => ({}) as { ket_qua?: string; ly_do?: string });
  if (b.ket_qua !== "xac_nhan" && b.ket_qua !== "tu_choi") return c.json({ error: "KET_QUA_SAI" }, 400);
  const lyDo = (b.ly_do ?? "").trim().slice(0, 1000);
  if (b.ket_qua === "tu_choi" && !lyDo) return c.json({ error: "THIEU_LY_DO", message: "Từ chối: bắt buộc nhập lý do" }, 422);
  if (p.trang_thai !== TT_CHO) return c.json({ error: "DA_XU_LY", message: `Phiếu đã ở trạng thái "${NHAN_TT_GSX[p.trang_thai] ?? p.trang_thai}"` }, 409);
  const tt = b.ket_qua === "xac_nhan" ? "GS da xac nhan" : "GS tu choi";
  const now = nowVN();
  const kq = await c.env.DB.batch([
    c.env.DB.prepare("UPDATE gs_xac_nhan_may SET trang_thai = ?, nguoi_xu_ly = ?, xu_ly_luc = ?, ly_do = ?, cap_nhat_luc = ? WHERE id = ? AND trang_thai = ?")
      .bind(tt, user.email, now, lyDo || null, now, p.id, TT_CHO),
    c.env.DB.prepare(`INSERT INTO gs_xac_nhan_may_log (phieu_id, trang_thai, moc, nguoi, ghi_chu, luc)
                      SELECT ?, ?, ?, ?, ?, ? WHERE changes() > 0`).bind(p.id, tt, p.tao_luc, user.email, lyDo || null, now),
  ]);
  if (!(kq[0].meta.changes ?? 0)) return c.json({ error: "DA_XU_LY", message: "Phiếu vừa được người khác xử lý" }, 409);
  return c.json({ ok: true, trang_thai: tt });
});

export default gsXacNhanMay;
