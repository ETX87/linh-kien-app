import type { Env } from "../types";
import { nowVN } from "./vnTime";
import { baoNguoiTaoDon } from "./tuDongDuyet";
import { pushThieuHangBhToSuachua } from "./thieuHangBh";

/**
 * MUA HANG DONG Y -> TU TAO EO NHAP BEN APP EO MUA HANG (v1.627, 15/12/2026, migration 0146).
 * Yeu cau: "Khi mua hàng xác nhận đồng ý chuyển sang mua hàng của một đơn thiếu linh kiện thì tự động trên hệ thống EO MUA HÀNG sẽ tạo ra
 * một EO đơn chờ đặt với đầy đủ thông tin ... (1 PO có thể có nhiều yc)". Phuong an duyet 15/12/2026:
 *  - Mua hang tick 1 / nhieu ticket "Cho mua hang" -> POST muahang /api/partner/po (khoa rieng MUAHANG_TAO_PO_KEY, nguon "linhkien").
 *  - GOM theo (nguoi Mua hang x nhom phan loai): con PO Nhap dang gom cua nhom -> THEM DONG (chi_them_neu_nhap); PO do da gui trinh /
 *    ban hanh (409) hoac chua co -> TAO PO NHAP MOI. Moi ticket = 1 dong EO.
 *  - Thanh cong -> ticket "Mua hang da len EO" + ma_eo_mua = MH-... ; cron lib/dongBoNgayEo.ts thay PO ban hanh -> "Mua hang da dat" + 3TDO.
 *  - Loi ro rang (danh muc, tai khoan EO...) -> ticket GIU "Cho mua hang", tra loi tieng Viet. Mat ket noi -> lan gui ghi KHONG_RO,
 *    lan bam sau tra cuu lai theo ma_ngoai (EO chong tao trung) truoc khi gui moi.
 * Phan loai / kho / nguoi duyet: app_settings 'eo_tao_po' (Admin sua o Cai dat). Mac dinh rut tu du lieu EO that (xem migration 0146).
 */

export interface NhomEo {
  ten: string; nhan_hang: string[]; nhom_lk: string[]; supplier: string; loai_hinh: string; nguoi_duyet: string; mac_dinh?: boolean;
}
export interface CauHinhEo {
  bat: boolean; phong_ban: string; kho_mb: string; kho_mn: string; nguoi_duyet: string; nhom: NhomEo[];
}
export const KHOA_CAU_HINH_EO = "eo_tao_po";
const NGUON = "linhkien";
const URL_PO = "https://muahang.dichvu3t.workers.dev/api/partner/po";

const ds = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : []);
export function chuanCauHinh(raw: unknown): CauHinhEo {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const s = (k: string) => String(o[k] ?? "").trim();
  return {
    bat: o.bat !== false, phong_ban: s("phong_ban"), kho_mb: s("kho_mb"), kho_mn: s("kho_mn"), nguoi_duyet: s("nguoi_duyet").toLowerCase(),
    nhom: (Array.isArray(o.nhom) ? o.nhom : []).map((n: Record<string, unknown>) => ({
      ten: String(n?.ten ?? "").trim(), nhan_hang: ds(n?.nhan_hang).map((x) => x.toUpperCase()), nhom_lk: ds(n?.nhom_lk).map((x) => x.toLowerCase()),
      supplier: String(n?.supplier ?? "").trim(), loai_hinh: String(n?.loai_hinh ?? "").trim(),
      nguoi_duyet: String(n?.nguoi_duyet ?? "").trim().toLowerCase(), mac_dinh: n?.mac_dinh === true,
    })).filter((n) => n.ten),
  };
}
export async function docCauHinhEo(db: D1Database): Promise<CauHinhEo> {
  const r = await db.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KHOA_CAU_HINH_EO).first<{ value: string }>();
  try { return chuanCauHinh(JSON.parse(r?.value ?? "{}")); } catch { return chuanCauHinh({}); }
}

/** Ma nhan hang suy tu dau ma LK khi danh muc chua khai (v1.630 - LK "A041-415" thieu nhan_hang bi roi vao nhom KHÁC, tach PO rieng). */
export function nhanHangTuMaLk(maLk: string | null | undefined): string | null {
  return /^([A-Z]{1,3}\d{2,4})-/.exec((maLk ?? "").trim().toUpperCase())?.[1] ?? null;
}
/** Nhom phan loai cua 1 LK: khop ma nhan hang (danh muc, khong co thi suy tu dau ma LK) truoc, roi nhom LK, cuoi cung nhom mac dinh. */
export function chonNhom(cfg: CauHinhEo, nhanHang: string | null, nhomLk: string | null, maLk?: string | null): NhomEo | null {
  const nh = ((nhanHang ?? "").trim() || nhanHangTuMaLk(maLk) || "").toUpperCase(), nl = (nhomLk ?? "").trim().toLowerCase();
  return (nh && cfg.nhom.find((n) => n.nhan_hang.includes(nh)))
    || (nl && cfg.nhom.find((n) => n.nhom_lk.includes(nl)))
    || cfg.nhom.find((n) => n.mac_dinh) || null;
}
/** Kho nhan ben EO theo khu vuc don: ma khu vuc chua "MB" -> kho Mien Bac, "MN" -> kho Mien Nam (cung quy uoc misaExport). */
export function khoTheoKhuVuc(cfg: CauHinhEo, kv: string | null): string | null {
  const k = (kv ?? "").toUpperCase();
  if (k.includes("MB")) return cfg.kho_mb || null;
  if (k.includes("MN")) return cfg.kho_mn || null;
  return null;
}

/** Ket qua tung ticket: "ok" hoac ma loi (FE dich sang cau tieng Viet qua `thong_diep`). */
export interface KetQuaLenEo { ket_qua: Record<string, string>; thong_diep: Record<string, string>; po: { nhom: string; eo_code: string; hanh_dong: string; so_dong: number }[] }

// v1.629: them ticket THB (thieu hang bao hanh). THB KHONG doi trang thai (giu "Cho mua hang", danh dau cot eo_len - xem migration 0147);
// order_id dong EO = ma THB (cron dong bo EO khop theo ma ticket), ghi chu kem ma don BH (nguon_id). THB khong bao KTV (app Doi tra nhan ban tin).
interface TicketEo {
  id: string; loai: "TLK" | "THB"; order_id: string; dat_don_hang_id: string | null; tt: string | null; ma_lk: string; ten_lk: string; so_luong: number;
  kv: string | null; nhan_hang: string | null; nhom_lk: string | null; case_id: string | null; nguoi_tao_don: string | null; ten_ktv: string | null;
  nguon_id: string | null;
}

type GoiKq = { ok: true; body: Record<string, any> } | { ok: false; ro: boolean; status: number; body: Record<string, any> };
async function goiEo(env: Env, method: "POST" | "GET", body?: unknown, qs?: string): Promise<GoiKq> {
  try {
    const res = await env.MUAHANG_SERVICE!.fetch(`${URL_PO}${qs ?? ""}`, {
      method, headers: { "X-API-Key": env.MUAHANG_TAO_PO_KEY!, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000),
    });
    const j = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (res.ok) return { ok: true, body: j };
    // 4xx = EO tra loi ro rang, khong tao gi (tru DANG_XU_LY: lan gui cung ma dang chay -> chua ro). 5xx = chua ro.
    return { ok: false, ro: res.status >= 400 && res.status < 500 && j.error !== "DANG_XU_LY", status: res.status, body: j };
  } catch (e) {
    return { ok: false, ro: false, status: 0, body: { error: "MAT_KET_NOI", chi_tiet: String((e as Error)?.message ?? e).slice(0, 200) } };
  }
}

/** Cau tieng Viet cho loi EO tra ve (hien thang cho Mua hang). */
function moTaLoi(b: Record<string, any>): string {
  const e = String(b.error ?? "");
  if (e === "GIA_TRI_KHONG_CHUAN") return `EO không nhận giá trị ngoài danh mục: ${(b.loi ?? []).map((x: any) => `${x.loai === "DOI_TAC" ? "NCC" : "lý do"} "${x.gia_tri}"`).join(", ")} — sửa ở Cài đặt › Kết nối EO Mua hàng`;
  if (e === "NGUOI_DUNG_KHONG_TON_TAI") return `Tài khoản chưa có trong App EO Mua hàng: ${(b.email ?? []).join(", ")}`;
  if (e === "NGUOI_DUYET_REQUIRED") return "Chưa cài người duyệt mua cho nhóm này (Cài đặt › Kết nối EO Mua hàng)";
  if (e === "INVALID_API_KEY" || e === "NOT_CONFIGURED" || e === "NGUON_KHONG_DUNG_KHOA") return "Khoá kết nối App EO Mua hàng chưa đúng — báo Admin";
  if (e === "MAT_KET_NOI" || e === "LOI_GHI" || e === "DANG_XU_LY") return "Chưa chắc EO đã nhận (mất kết nối) — bấm lại sau ít phút, hệ thống tự kiểm tra, không tạo trùng";
  return `EO báo lỗi ${e || "không rõ"}${b.goi_y ? ` (${b.goi_y})` : ""}`;
}

const ngayDMY = (now: string) => `${now.slice(8, 10)}.${now.slice(5, 7)}.${now.slice(0, 4)}`;

/** Ghi ticket da len EO (CAS: ticket van "Cho mua hang"). Tra danh sach ticket ghi duoc. */
async function ghiTicketDaLen(env: Env, ds: TicketEo[], eoCode: string, nhom: string, nguoi: string, now: string): Promise<{ ok: string[]; doi: string[] }> {
  const db = env.DB, ok: string[] = [], doi: string[] = [];
  for (const t of ds) {
    if (t.loai === "THB") {
      const upd = await db.prepare(
        "UPDATE thieu_hang_bh SET eo_len = ?, eo_len_nguoi = ?, ma_eo_mua = ?, ngay_cap_nhat = ? WHERE id = ? AND trang_thai = 'Cho mua hang' AND eo_len IS NULL",
      ).bind(eoCode, nguoi, eoCode, now, t.id).run();
      if ((upd.meta?.changes ?? 0) === 0) { doi.push(t.id); continue; }
      // 16/12/2026 (SLA THB, chốt "Dừng khi lên EO"): nhật ký ghi "Mua hang da len EO" (ticket VẪN "Cho mua hang" — app Đổi trả / khovan đọc
      // cột trang_thai, không đọc nhật ký) để bộ quét vi phạm dừng đồng hồ bước Mua hàng như TLK.
      await db.prepare("INSERT INTO thieu_hang_bh_log (thieu_hang_bh_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, 'Mua hang da len EO', ?, ?, ?)")
        .bind(t.id, nguoi, now, `Tạo luôn PO: EO nháp ${eoCode} · nhóm ${nhom} — Mua hàng soát và gửi trình trên App EO Mua hàng`).run();
      ok.push(t.id);
      continue;
    }
    try {
      await db.batch([
        db.prepare("INSERT INTO quy_cas_guard (x) SELECT 1 WHERE (SELECT trang_thai FROM thieu_lk_log WHERE thieu_lk_id = ? ORDER BY id DESC LIMIT 1) IS NOT 'Cho mua hang'").bind(t.id),
        db.prepare("INSERT INTO thieu_lk_log (thieu_lk_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, 'Mua hang da len EO', ?, ?, ?)")
          .bind(t.id, nguoi, now, `EO nháp ${eoCode} · nhóm ${nhom} — Mua hàng soát và gửi trình trên App EO Mua hàng`),
        db.prepare("UPDATE thieu_lk SET ma_eo_mua = ? WHERE id = ?").bind(eoCode, t.id),
      ]);
      ok.push(t.id);
    } catch (e) {
      if (String(e).includes("CHECK")) doi.push(t.id); else throw e;
    }
  }
  // THB vua len EO (ma_eo_mua = MH-...) -> bao app Doi tra (ban tin trang thai THB, trang thai van "Cho mua hang").
  const thbOk = ds.filter((x) => x.loai === "THB" && ok.includes(x.id)).map((x) => x.id);
  if (thbOk.length) await pushThieuHangBhToSuachua(env, thbOk);
  return { ok, doi };
}

/** Lan gui truoc bi "chua ro" co chua cac ticket nay -> tra cuu lai EO; da tao -> ghi ticket luon; EO khong co -> danh dau LOI. Tra ticket da xu ly xong. */
async function giaiQuyetChuaRo(env: Env, ids: string[], tickets: Map<string, TicketEo>, nguoi: string, kq: KetQuaLenEo): Promise<Set<string>> {
  const db = env.DB, xong = new Set<string>();
  const { results } = await db.prepare(
    `SELECT DISTINCT g.id, g.ma_ngoai, g.nhom, g.ticket_ids, g.trang_thai, g.created_at FROM eo_po_gui g, json_each(g.ticket_ids) x
     WHERE g.trang_thai IN ('DANG_GUI', 'KHONG_RO') AND x.value IN (SELECT value FROM json_each(?))`,
  ).bind(JSON.stringify(ids)).all<{ id: number; ma_ngoai: string; nhom: string; ticket_ids: string; trang_thai: string; created_at: string }>();
  for (const g of results) {
    const r = await goiEo(env, "GET", undefined, `?nguon=${NGUON}&ma_ngoai=${encodeURIComponent(g.ma_ngoai)}`);
    const now = nowVN();
    if (r.ok) {
      const eoCode = String(r.body.eo_code ?? "");
      await db.prepare("UPDATE eo_po_gui SET trang_thai = 'OK', eo_code = ?, approval_code = ?, hanh_dong = ?, updated_at = ? WHERE id = ?")
        .bind(eoCode, r.body.approval_code ?? null, r.body.hanh_dong ?? null, now, g.id).run();
      const ds = (JSON.parse(g.ticket_ids) as string[]).map((id) => tickets.get(id)).filter((t): t is TicketEo => !!t && t.tt === "Cho mua hang");
      const { ok } = await ghiTicketDaLen(env, ds, eoCode, g.nhom, nguoi, now);
      for (const id of ok) { xong.add(id); kq.ket_qua[id] = "ok"; kq.thong_diep[id] = `Đã lên EO ${eoCode} (lần gửi trước)`; }
    } else if (r.ro && r.status === 404) {
      await db.prepare("UPDATE eo_po_gui SET trang_thai = 'LOI', loi = 'EO khong co (lan gui truoc that bai)', updated_at = ? WHERE id = ?").bind(now, g.id).run();
    } else {
      // Van chua ro -> chan gui lai cac ticket nay de khong tao trung.
      for (const id of JSON.parse(g.ticket_ids) as string[]) if (ids.includes(id)) {
        xong.add(id); kq.ket_qua[id] = "EO_CHUA_RO"; kq.thong_diep[id] = moTaLoi({ error: "MAT_KET_NOI" });
      }
    }
  }
  return xong;
}

export async function lenEoMuaHang(env: Env, nguoi: string, idsVao: string[]): Promise<KetQuaLenEo | { error: string; status: 400 | 503; message?: string }> {
  const db = env.DB;
  if (!env.MUAHANG_SERVICE || !env.MUAHANG_TAO_PO_KEY) return { error: "EO_CHUA_KET_NOI", status: 503, message: "Chưa cài khoá kết nối App EO Mua hàng — báo Admin" };
  const cfg = await docCauHinhEo(db);
  if (!cfg.bat) return { error: "EO_TAT", status: 400, message: "Admin đang tắt tự tạo EO (Cài đặt › Kết nối EO Mua hàng) — dùng nút \"Chỉ ghi nhận\" (nhập tay mã EO)" };
  const ids = [...new Set(idsVao.map((x) => String(x).trim()).filter(Boolean))];
  const kq: KetQuaLenEo = { ket_qua: {}, thong_diep: {}, po: [] };
  const { results: tlk } = await db.prepare(
    `SELECT t.id, 'TLK' loai, t.dat_don_hang_id order_id, t.dat_don_hang_id, NULL nguon_id, d.ma_lk, d.ten_lk_snapshot ten_lk, d.so_luong_de_xuat so_luong, COALESCE(d.khu_vuc_chon, d.khu_vuc_ma) kv,
       lk.nhan_hang, lk.nhom_lk, d.nguoi_tao nguoi_tao_don, u.ten ten_ktv,
       (SELECT case_id FROM dat_don_case dc WHERE dc.dat_don_hang_id = d.id ORDER BY case_id LIMIT 1) case_id,
       (SELECT l.trang_thai FROM thieu_lk_log l WHERE l.thieu_lk_id = t.id ORDER BY l.id DESC LIMIT 1) tt
     FROM thieu_lk t JOIN dat_don_hang d ON d.id = t.dat_don_hang_id LEFT JOIN linh_kien lk ON lk.ma_linh_kien = d.ma_lk
     LEFT JOIN users u ON u.email = d.nguoi_tao
     WHERE t.id IN (SELECT value FROM json_each(?))`,
  ).bind(JSON.stringify(ids)).all<TicketEo>();
  // THB: "Cho mua hang" chua len EO -> tt = "Cho mua hang"; da len EO -> tt = "Mua hang da len EO" (khong gui lai).
  const { results: thb } = await db.prepare(
    `SELECT t.id, 'THB' loai, t.id order_id, NULL dat_don_hang_id, t.nguon_id, t.ma_lk, COALESCE(t.ten_lk, lk.ten_linh_kien, t.ma_lk) ten_lk, t.so_luong,
       t.mien kv, lk.nhan_hang, lk.nhom_lk, NULL nguoi_tao_don, t.ktv_ten ten_ktv, t.case_id,
       CASE WHEN t.trang_thai = 'Cho mua hang' AND t.eo_len IS NOT NULL THEN 'Mua hang da len EO' ELSE t.trang_thai END tt
     FROM thieu_hang_bh t LEFT JOIN linh_kien lk ON lk.ma_linh_kien = t.ma_lk
     WHERE t.id IN (SELECT value FROM json_each(?))`,
  ).bind(JSON.stringify(ids)).all<TicketEo>();
  const results = [...tlk, ...thb];
  const tickets = new Map(results.map((r) => [r.id, r]));
  for (const id of ids) if (!tickets.has(id)) { kq.ket_qua[id] = "NOT_FOUND"; kq.thong_diep[id] = "Không tìm thấy ticket"; }

  const xong = await giaiQuyetChuaRo(env, ids.filter((id) => tickets.has(id)), tickets, nguoi, kq);
  // GOM theo LOAI HINH PO (v1.630, chu he thong 16/12/2026 "khi tạo đơn PO, nếu đủ điều kiện thì ghép tất cả các đơn đặt PO tự động (nháp) vào cùng
  // 1 PO thay vì tách mỗi đơn đặt 1 PO"): dieu kien ghep = cung nguoi Mua hang + cung loai hinh PO (phan loai duyet) + PO con Nhap. Nhom (hang) chi con quyet
  // dinh NCC cua TUNG DONG + loai hinh; truoc v1.630 gom theo nhom -> 2 hang cung PO.D102 thanh 2 PO.
  const nhomMap = new Map<string, { loaiHinh: string; nhom: NhomEo; ds: TicketEo[]; nhomCua: Map<string, NhomEo> }>();
  for (const t of results) {
    if (xong.has(t.id)) continue;
    if (t.tt !== "Cho mua hang") { kq.ket_qua[t.id] = "INVALID_TRANG_THAI"; kq.thong_diep[t.id] = "Ticket không còn ở bước Chờ mua hàng"; continue; }
    const nhom = chonNhom(cfg, t.nhan_hang, t.nhom_lk, t.ma_lk);
    if (!nhom) { kq.ket_qua[t.id] = "CHUA_CAU_HINH_NHOM"; kq.thong_diep[t.id] = "Chưa có nhóm phân loại cho LK này (Cài đặt › Kết nối EO Mua hàng)"; continue; }
    if (!khoTheoKhuVuc(cfg, t.kv)) { kq.ket_qua[t.id] = "KHONG_XAC_DINH_KHO"; kq.thong_diep[t.id] = `Khu vực ${t.kv ?? "—"} không xác định được kho nhận Bắc / Nam`; continue; }
    const khoa = nhom.loai_hinh || `NHOM:${nhom.ten}`;
    const g = nhomMap.get(khoa) ?? { loaiHinh: nhom.loai_hinh, nhom, ds: [] as TicketEo[], nhomCua: new Map<string, NhomEo>() };
    g.ds.push(t);
    g.nhomCua.set(t.id, nhom);
    // Nguoi duyet: nhom dau tien trong PO co cai rieng (cung loai hinh thuong cung nguoi duyet).
    if (!g.nhom.nguoi_duyet && nhom.nguoi_duyet) g.nhom = nhom;
    nhomMap.set(khoa, g);
  }

  for (const { loaiHinh, nhom: nhomDau, ds, nhomCua } of nhomMap.values()) {
    const nguoiDuyet = nhomDau.nguoi_duyet || cfg.nguoi_duyet;
    // Nhan PO (ghi eo_po_gui.nhom, log ticket, ket qua): loai hinh; khong co loai hinh thi ten nhom.
    const nhom = { ...nhomDau, ten: loaiHinh || nhomDau.ten };
    if (!nguoiDuyet) {
      for (const t of ds) { kq.ket_qua[t.id] = "CHUA_CAU_HINH_NGUOI_DUYET"; kq.thong_diep[t.id] = moTaLoi({ error: "NGUOI_DUYET_REQUIRED" }); }
      continue;
    }
    const items = ds.map((t) => ({
      part_code: t.ma_lk, part_name: t.ten_lk, warehouse: khoTheoKhuVuc(cfg, t.kv)!, so_luong: t.so_luong,
      ...(nhomCua.get(t.id)?.supplier ? { supplier: nhomCua.get(t.id)!.supplier } : {}), reason: "Phát sinh",
      crm_id: t.case_id || t.id, order_id: t.order_id,
      ghi_chu: [t.id, t.nguon_id ? `Đơn BH ${t.nguon_id}` : null, t.ten_ktv ? `KTV ${t.ten_ktv}` : t.nguoi_tao_don, t.kv].filter(Boolean).join(" · "),
    }));
    // PO Nhap dang gom cua (nguoi x loai hinh) - ke ca PO tao truoc v1.630 (gom theo nhom, cot loai_hinh van co).
    const nhap = await db.prepare(
      `SELECT eo_code FROM eo_po_gui WHERE nguoi = ? AND ${loaiHinh ? "loai_hinh = ?" : "nhom = ?"} AND trang_thai = 'OK' AND po_dong = 0 AND eo_code IS NOT NULL ORDER BY id DESC LIMIT 1`,
    ).bind(nguoi, loaiHinh || nhom.ten).first<{ eo_code: string }>();
    let poDich: string | null = nhap?.eo_code ?? null;
    for (let lan = 0; lan < 2; lan++) {
      const now = nowVN();
      const ins = await db.prepare(
        "INSERT INTO eo_po_gui (nguoi, nhom, loai_hinh, po_dich, ticket_ids, trang_thai, created_at) VALUES (?, ?, ?, ?, ?, 'DANG_GUI', ?) RETURNING id",
      ).bind(nguoi, nhom.ten, nhom.loai_hinh, poDich, JSON.stringify(ds.map((t) => t.id)), now).first<{ id: number }>();
      const maNgoai = `LK-GUI-${ins!.id}`;
      await db.prepare("UPDATE eo_po_gui SET ma_ngoai = ? WHERE id = ?").bind(maNgoai, ins!.id).run();
      const maD = (/PO\.D\d+/.exec(nhom.loai_hinh)?.[0] ?? "PO");
      const body = {
        nguon: NGUON, ma_ngoai: maNgoai, trang_thai: "MOI_TAO", items,
        ...(poDich ? { po: poDich, chi_them_neu_nhap: true } : {
          nguoi_tao: nguoi, nguoi_duyet: nguoiDuyet, loai_hinh: nhom.loai_hinh || undefined, phong_ban: cfg.phong_ban || undefined,
          tieu_de: `${maD} - ĐƠN LK PHÁT SINH (${ngayDMY(now)})`,
          noi_dung: "Đơn linh kiện phát sinh — ticket thiếu hàng Kho chuyển Mua hàng (tự tạo từ App Đặt linh kiện)",
        }),
      };
      const r = await goiEo(env, "POST", body);
      const now2 = nowVN();
      if (r.ok) {
        const eoCode = String(r.body.eo_code ?? "");
        await db.prepare("UPDATE eo_po_gui SET trang_thai = 'OK', eo_code = ?, approval_code = ?, hanh_dong = ?, updated_at = ? WHERE id = ?")
          .bind(eoCode, r.body.approval_code ?? null, r.body.hanh_dong ?? null, now2, ins!.id).run();
        const { ok, doi } = await ghiTicketDaLen(env, ds, eoCode, nhom.ten, nguoi, now2);
        for (const id of ok) { kq.ket_qua[id] = "ok"; kq.thong_diep[id] = `Đã lên EO ${eoCode}`; }
        for (const id of doi) {
          kq.ket_qua[id] = "TICKET_DA_DOI";
          kq.thong_diep[id] = `Đã thêm dòng vào EO ${eoCode} nhưng ticket vừa bị người khác xử lý — xoá dòng ${id} trên EO nếu không cần`;
        }
        kq.po.push({ nhom: nhom.ten, eo_code: eoCode, hanh_dong: String(r.body.hanh_dong ?? ""), so_dong: ok.length });
        for (const t of ds.filter((x) => x.loai === "TLK" && ok.includes(x.id) && x.nguoi_tao_don && x.dat_don_hang_id)) {
          await baoNguoiTaoDon(env, db, t.nguoi_tao_don!, "cho_hang", `Mua hàng đã lên đơn đặt hàng (EO ${eoCode}) cho "${t.ten_lk} (x${t.so_luong})" — chờ duyệt mua`, t.dat_don_hang_id!)
            .catch((e) => console.error("bao KTV len EO", e));
        }
        break;
      }
      const e = String(r.body.error ?? "");
      await db.prepare("UPDATE eo_po_gui SET trang_thai = ?, loi = ?, updated_at = ? WHERE id = ?")
        .bind(r.ro ? "LOI" : "KHONG_RO", JSON.stringify(r.body).slice(0, 1000), now2, ins!.id).run();
      // PO Nhap dang gom da gui trinh / ban hanh / khong con -> dong lai, tao PO moi (lan 2).
      if (poDich && r.ro && ["PO_KHONG_CON_NHAP", "PO_KHONG_THEM_DONG_DUOC", "PO_NOT_FOUND"].includes(e) && lan === 0) {
        await db.prepare("UPDATE eo_po_gui SET po_dong = 1 WHERE eo_code = ?").bind(poDich).run();
        poDich = null;
        continue;
      }
      for (const t of ds) { kq.ket_qua[t.id] = r.ro ? `EO_${e || "LOI"}` : "EO_CHUA_RO"; kq.thong_diep[t.id] = moTaLoi(r.body); }
      break;
    }
  }
  return kq;
}
