import type { Env } from "../types";
import { khovanTamDung } from "./khovanPushClient";
import { baoKhovanThieuHang } from "./khovanThieuHang";

// XẢ HÀNG ĐỢI BÁO KHOVAN (14/12/2026, khovan KE_HOACH_THONG_BAO_THIEU_HANG.md Đợt 2 — L0 + E5 + E7; migration 0142 khovan_outbox).
// Trigger ghi mã vừa đổi → hàm này (chạy nền sau mỗi request ghi + cron mỗi giờ) đọc TRẠNG THÁI HIỆN TẠI rồi báo khovan:
//   TLK / THB → POST /api/v1/thieu-hang (lib/khovanThieuHang.ts)
//   PXK / TRA → POST /api/v1/inbound/orders/:ma/status {box_status, buoc, tracking_code} — ánh xạ GIỐNG rà soát đêm của khovan
//               (khovan lib/raSoatDem.ts dichPXK / dichTRA — đổi 1 bên phải đổi bên kia).
// Báo trạng thái hiện tại (không phải "bước vừa làm") → gọi lặp / đồng thời không hại (khovan chỉ ghi khi đổi).
// Xoá dòng outbox khi đã báo (hoặc khovan không có đơn đó — 404 / trạng thái không cần báo); lỗi mạng / 5xx giữ lại lượt sau.
// Không ném lỗi. Thay các lệnh báo rời cũ notifyPxkAdvancedViaApp / notifyTraHangQcRejected / notifyTraHangReceivedViaApp / pushThieuLkToKhovan.

type Dich = { box_status: "pending" | "received" | "handed_over" | "qc_rejected" | "cancelled"; buoc?: string; note: string; tracking_code?: string | null;
  /** 15/12/2026 (migration 0145): cờ Kho đã in phiếu (PXK đang chờ Kho gửi) — khovan "Chờ kho in / Kho đã in" */
  da_in?: boolean };

export function dichPxk(p: { trang_thai: string | null; loai_don: string | null; ma_van_don: string | null; da_in_phieu?: number | null }): Dich | null {
  if (p.loai_don === "tra_hang") {
    if (p.trang_thai === "Da chot xong don xuat") return { box_status: "pending", note: "App Đặt LK: chờ Kho nhận hàng trả" };
    if (p.trang_thai === "Kho da nhan hang tra") return { box_status: "received", note: "App Đặt LK: Kho đã nhận hàng trả" };
    if (p.trang_thai === "Ke toan huy") return { box_status: "cancelled", note: "App Đặt LK: Kế toán huỷ" };
    return null;
  }
  switch (p.trang_thai) {
    case "Da chot xong don xuat": return { box_status: "pending", note: p.da_in_phieu ? "App Đặt LK: Kho đã in phiếu — chờ gửi" : "App Đặt LK: chờ Kho gửi", ...(p.da_in_phieu == null ? {} : { da_in: !!p.da_in_phieu }) };
    case "Dang gui KTV": return { box_status: "handed_over", note: "App Đặt LK: Kho đã gửi KTV", tracking_code: p.ma_van_don };
    case "KTV da nhan": return { box_status: "handed_over", buoc: "ktv_da_nhan", note: "App Đặt LK: KTV đã nhận", tracking_code: p.ma_van_don };
    case "Hang tru kho": return { box_status: "handed_over", buoc: "hang_tru_kho", note: "App Đặt LK: hàng trừ kho" };
    case "Kho da ket thuc": return { box_status: "handed_over", buoc: "kho_da_ket_thuc", note: "App Đặt LK: Kho đã kết thúc" };
    case "Ke toan huy": case "Cho ke toan": case "Dang tao phieu": return { box_status: "cancelled", note: "App Đặt LK: phiếu quay lại Kế toán / bị huỷ" };
    default: return null;
  }
}

/** E7: "Tu choi" trước khi Kho nhận (Kế toán / Kho từ chối) = huỷ; sau khi Kho nhận (QC từ chối) = qc_rejected. qua_kho = đơn từng ở "Cho QC xac nhan". */
export function dichTra(t: { trang_thai: string | null; qua_kho: number }): Dich | null {
  switch (t.trang_thai) {
    case "Cho kho xac nhan": return { box_status: "pending", note: "App Đặt LK: chờ Kho nhận hàng trả" };
    case "Cho QC xac nhan": case "TN da duyet": case "Cho TN duyet tong": return { box_status: "received", note: "App Đặt LK: Kho đã nhận, QC xử lý" };
    case "Tu choi": return t.qua_kho ? { box_status: "qc_rejected", note: "App Đặt LK: QC từ chối" } : { box_status: "cancelled", note: "App Đặt LK: đơn trả bị từ chối trước khi về kho" };
    case "Da huy": return { box_status: "cancelled", note: "App Đặt LK: đơn trả đã huỷ" };
    default: return null;
  }
}

/** Biểu thức SQL "đơn trả đã qua bước Kho" cho dòng dat_don_hang alias `d`. */
export const SQL_TRA_QUA_KHO = (d = "d") =>
  `EXISTS (SELECT 1 FROM tra_hang_log g WHERE g.dat_don_hang_id = ${d}.id AND g.trang_thai = 'Cho QC xac nhan')`;

async function baoTrangThai(env: Env, ma: string, d: Dich): Promise<"ok" | "khong_co" | "loi"> {
  try {
    const res = await env.KHOVAN_SYNC_SERVICE.fetch(`${env.KHOVAN_SYNC_BASE_URL.replace(/\/$/, "")}/api/v1/inbound/orders/${encodeURIComponent(ma)}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Api-Key": env.KHOVAN_SYNC_API_KEY },
      body: JSON.stringify({ box_status: d.box_status, buoc: d.buoc, tracking_code: d.tracking_code || undefined, note: d.note, da_in: d.da_in }),
    });
    if (res.ok) return "ok";
    if (res.status === 404) return "khong_co"; // khovan không có đơn này (phiếu chưa từng sang Kho) — bỏ
    const text = await res.text().catch(() => "");
    console.error("[khovanOutbox] status", ma, res.status, text.slice(0, 200));
    return res.status >= 500 || res.status === 401 || res.status === 429 ? "loi" : "khong_co";
  } catch (err) {
    console.error("[khovanOutbox] status exception", ma, err instanceof Error ? err.message : err);
    return "loi";
  }
}

async function baoKetQuaGs(env: Env, r: { id: string; trang_thai: string; nguoi_xu_ly: string | null; ten: string | null; xu_ly_luc: string | null; ly_do: string | null }): Promise<"ok" | "khong_co" | "loi"> {
  try {
    const res = await env.KHOVAN_SYNC_SERVICE.fetch(`${env.KHOVAN_SYNC_BASE_URL.replace(/\/$/, "")}/api/v1/gs-may/${encodeURIComponent(r.id)}/ket-qua`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Api-Key": env.KHOVAN_SYNC_API_KEY },
      body: JSON.stringify({ ket_qua: r.trang_thai === "GS da xac nhan" ? "xac_nhan" : "tu_choi", nguoi_email: r.nguoi_xu_ly, nguoi_ten: r.ten, luc: r.xu_ly_luc, ly_do: r.ly_do }),
    });
    if (res.ok) return "ok";
    if (res.status === 404 || res.status === 409) return "khong_co";
    console.error("[khovanOutbox] gsx", r.id, res.status, (await res.text().catch(() => "")).slice(0, 200));
    return res.status >= 500 || res.status === 401 || res.status === 429 ? "loi" : "khong_co";
  } catch (err) {
    console.error("[khovanOutbox] gsx exception", r.id, err instanceof Error ? err.message : err);
    return "loi";
  }
}

export async function xaKhovanOutbox(env: Env): Promise<{ xu_ly: number; con: number }> {
  try {
    if (khovanTamDung(env) || !env.KHOVAN_SYNC_SERVICE || !env.KHOVAN_SYNC_API_KEY) return { xu_ly: 0, con: 0 };
    const { results: hang } = await env.DB.prepare("SELECT loai, ma, ts FROM khovan_outbox ORDER BY ts LIMIT 100").all<{ loai: string; ma: string; ts: string }>();
    if (!hang.length) return { xu_ly: 0, con: 0 };
    const xong: typeof hang = [];
    const theo = (l: string) => hang.filter((h) => h.loai === l);

    // TLK + THB: 1 lần gửi (baoKhovanThieuHang tự ghi log lỗi; coi như đã gửi — sót thì khovan kéo đối chiếu).
    const tlk = theo("TLK"), thb = theo("THB"), nth = theo("NTH");
    if (tlk.length || thb.length || nth.length) {
      await baoKhovanThieuHang(env, { tlk: tlk.map((h) => h.ma), thb: thb.map((h) => h.ma), nth: nth.map((h) => h.ma) });
      xong.push(...tlk, ...thb, ...nth);
    }

    const pxk = theo("PXK");
    if (pxk.length) {
      const { results } = await env.DB.prepare(
        "SELECT id, trang_thai_hien_tai AS trang_thai, loai_don, ma_van_don, da_in_phieu FROM phieu_xuat_kho WHERE id IN (SELECT value FROM json_each(?))",
      ).bind(JSON.stringify(pxk.map((h) => h.ma))).all<{ id: string; trang_thai: string | null; loai_don: string | null; ma_van_don: string | null; da_in_phieu: number | null }>();
      const map = new Map(results.map((r) => [r.id, r]));
      for (const h of pxk) {
        const r = map.get(h.ma);
        const d = r ? dichPxk(r) : null;
        if (!d || (await baoTrangThai(env, h.ma, d)) !== "loi") xong.push(h);
      }
    }

    const tra = theo("TRA");
    if (tra.length) {
      const { results } = await env.DB.prepare(
        `SELECT d.ma_thung_tra AS ma, d.trang_thai_hien_tai AS trang_thai, MAX(${SQL_TRA_QUA_KHO("d")}) AS qua_kho
           FROM dat_don_hang d WHERE d.loai_don = 'tra_hang' AND d.ma_thung_tra IN (SELECT value FROM json_each(?)) GROUP BY d.ma_thung_tra`,
      ).bind(JSON.stringify(tra.map((h) => h.ma))).all<{ ma: string; trang_thai: string | null; qua_kho: number }>();
      const map = new Map(results.map((r) => [r.ma, r]));
      for (const h of tra) {
        const r = map.get(h.ma);
        const d = r ? dichTra(r) : null;
        if (!d || (await baoTrangThai(env, h.ma, d)) !== "loi") xong.push(h);
      }
    }

    // GSX (15/12/2026, migration 0144): kết quả GS xác nhận / từ chối máy từ kho → POST khovan /api/v1/gs-may/:id/ket-qua.
    const gsx = theo("GSX");
    if (gsx.length) {
      const { results } = await env.DB.prepare(
        `SELECT g.id, g.trang_thai, g.nguoi_xu_ly, (SELECT u.ten FROM users u WHERE u.email = g.nguoi_xu_ly) AS ten, g.xu_ly_luc, g.ly_do
           FROM gs_xac_nhan_may g WHERE g.id IN (SELECT value FROM json_each(?))`,
      ).bind(JSON.stringify(gsx.map((h) => h.ma))).all<{ id: string; trang_thai: string; nguoi_xu_ly: string | null; ten: string | null; xu_ly_luc: string | null; ly_do: string | null }>();
      const map = new Map(results.map((r) => [r.id, r]));
      for (const h of gsx) {
        const r = map.get(h.ma);
        if (!r || (r.trang_thai !== "GS da xac nhan" && r.trang_thai !== "GS tu choi")) { xong.push(h); continue; }
        if ((await baoKetQuaGs(env, r)) !== "loi") xong.push(h);
      }
    }

    // Chỉ xoá đúng phiên bản đã xử lý (ts khớp) — dòng vừa được trigger ghi lại sau lúc đọc sẽ còn cho lượt sau.
    if (xong.length) {
      await env.DB.batch(xong.map((h) => env.DB.prepare("DELETE FROM khovan_outbox WHERE loai = ? AND ma = ? AND ts = ?").bind(h.loai, h.ma, h.ts)));
    }
    return { xu_ly: xong.length, con: hang.length - xong.length };
  } catch (err) {
    console.error("[khovanOutbox] lỗi", err instanceof Error ? err.message : err);
    return { xu_ly: 0, con: -1 };
  }
}
