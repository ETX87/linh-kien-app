// TU LAY TON KHO TU API "3T Ton Kho & Cong no" (v1.640, 23/12/2026, ma viec 3TTA-261213-219755) - thay viec Ke toan import file MISA
// vao app nay (truoc day cung 1 file phai nap 2 noi). Tai lieu API: https://tro-ly-may.web.app/huong-dan/api-ton-kho-nhap-hang.md
// - Khoa: secret TONKHO_3T_API_KEY (thieu = coi nhu chua cau hinh, khong goi).
// - Cong tac: app_settings 'nguon_ton_kho' = 'api' (thieu dong / gia tri khac = Ke toan import file nhu cu). 'api' -> tu lay moi ngay (layTuDong),
//   Ke toan bi khoa import (routes/ktvTonKho.ts), Admin van import duoc de du phong khi API hong.
// - Ghi CHINH 2 bang ton dang dung (ktv_ton_kho, kho_cong_ty_ton_kho) + moc 'ktv_ton_kho_import_meta' trong 1 batch (giao dich): loi giua
//   chung = ton cu con nguyen. MOC = luc Ke toan NAP FILE o he 3T (napLuc, doi gio VN), KHONG phai luc app nay tai ve - neu lay luc tai ve
//   thi don chot trong khoang giua bi coi la MISA da tru -> duyet vuot ton (xem CHUA_TRU_TRONG_MISA_SQL, lib/tonKhoCongTy.ts).
import type { Env } from "../types";
import { nowVN } from "./vnTime";
import { tuDongXacNhanHangVe } from "./tuDongHangVe";
import { xetLaiDonChoGsDuyet } from "./tuDongDuyet";
import { sendPushToUser } from "./webPush";

const GOC = "https://du-lieu-kho-ktv.web.app/api/doi-tac/v1";
const NHAN_NGUON = "tự lấy tồn kho từ hệ 3T Tồn Kho";

interface SoLuong { maHang: string; tenHang?: string; dvt?: string; dauKy: number; nhapKy: number; xuatKy: number; cuoiKy: number }
interface DongKho extends SoLuong { maKho: string; tenKho?: string }
interface DongKtv extends SoLuong { maKtv: string }
interface TinhTrang { tonKho: { kyDenNgay: string; napLuc: string; phienBan: string; soDongKho: number; soDongKtv: number } }
interface Trang<T> { duLieuDen: { phienBan: string }; tongSo: number; conTiep: boolean; conTro?: string; duLieu: T[] }

/** 1 dong san sang ghi: kho = ma kho cong ty (da khai bao) hoac null; ma_ktv null = "chua khop ma kho". */
export interface DongGhi {
  kho: string | null; ma_ktv: string | null; ma_kho: string; ten_kho: string | null; ma_hang: string; ten_hang: string | null; dvt: string | null;
  dau_ky: number; nhap_kho: number; xuat_kho: number; cuoi_ky: number;
}
export type TrangThaiLay = {
  trang_thai: "xong" | "khong_doi" | "cu_hon" | "chua_cau_hinh" | "tat" | "loi";
  luc: string; phien_ban?: string; nap_luc?: string; so_dong?: number; loi?: string;
};

export const coKhoaTonKho3t = (env: Env) => !!env.TONKHO_3T_API_KEY;

export async function nguonTonKho(db: D1Database): Promise<{ api: boolean; nguoi: string | null }> {
  const r = await db.prepare("SELECT value, updated_by FROM app_settings WHERE key = 'nguon_ton_kho'").first<{ value: string; updated_by: string | null }>();
  return { api: r?.value === "api", nguoi: r?.updated_by ?? null };
}

async function goi<T>(env: Env, duongDan: string): Promise<T> {
  const res = await fetch(GOC + duongDan, { headers: { "X-Api-Key": env.TONKHO_3T_API_KEY! }, signal: AbortSignal.timeout(20000) });
  const body = (await res.json().catch(() => null)) as (T & { ok?: boolean; loi?: string }) | null;
  if (!res.ok || !body?.ok) throw new Error(`API tồn kho 3T lỗi ${res.status}${body?.loi ? ` (${body.loi})` : ""}`);
  return body;
}

async function taiHet<T>(env: Env, duongDan: string, phienBan: string, soDong: number): Promise<T[]> {
  const rows: T[] = [];
  let conTro: string | undefined;
  for (let i = 0; i < 60; i++) {
    const tr: Trang<T> = await goi<Trang<T>>(env, `${duongDan}?gioi_han=1000${conTro ? `&con_tro=${encodeURIComponent(conTro)}` : ""}`);
    if (tr.duLieuDen.phienBan !== phienBan) throw new Error("Dữ liệu tồn kho 3T đổi giữa chừng — lần sau lấy lại");
    rows.push(...tr.duLieu);
    if (!tr.conTiep) break;
    if (!tr.conTro) throw new Error("API tồn kho 3T thiếu con trỏ trang tiếp");
    conTro = tr.conTro;
  }
  if (rows.length !== soDong) throw new Error(`API tồn kho 3T trả thiếu dòng (${rows.length}/${soDong})`);
  return rows;
}

/** "2026-12-23T02:00:27.423Z" (UTC) -> "2026-12-23 09:00:27" (gio VN, cung dang nowVN()). */
export function utcSangVN(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) throw new Error("API tồn kho 3T trả sai thời điểm nạp");
  return new Date(t + 7 * 3600e3).toISOString().slice(0, 19).replace("T", " ");
}

const chuan = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** Tai het API + ghep ma. Ghep KTV: ma KTV cua app truoc, roi ma MISA (ma chua khop o he 3T duoc tra nguyen ma kho MISA). */
async function docTonKho3t(env: Env, tt: TinhTrang["tonKho"]): Promise<DongGhi[]> {
  const db = env.DB;
  const [kho, ktv, lh, khoKhaiBao, tenCu] = await Promise.all([
    taiHet<DongKho>(env, "/ton-kho", tt.phienBan, tt.soDongKho),
    taiHet<DongKtv>(env, "/ton-kho-ktv", tt.phienBan, tt.soDongKtv),
    db.prepare("SELECT ma_ktv, ma_misa FROM ktv_lien_he").all<{ ma_ktv: string; ma_misa: string | null }>(),
    db.prepare("SELECT ma FROM kho_cong_ty").all<{ ma: string }>(),
    // API khong tra ten kho cua KTV -> giu ten da biet tu lan truoc (goi y nhan dien o tab "Chưa khớp mã kho").
    db.prepare("SELECT ma_kho, MAX(ten_kho) AS ten FROM ktv_ton_kho WHERE ten_kho IS NOT NULL GROUP BY ma_kho").all<{ ma_kho: string; ten: string }>(),
  ]);
  const theoMa = new Map(lh.results.map((r) => [chuan(r.ma_ktv), r]));
  const theoMisa = new Map(lh.results.filter((r) => chuan(r.ma_misa)).map((r) => [chuan(r.ma_misa), r]));
  const khoMa = new Map(khoKhaiBao.results.map((r) => [chuan(r.ma), r.ma]));
  const ten = new Map(tenCu.results.map((r) => [chuan(r.ma_kho), r.ten]));
  const so = (r: SoLuong) => {
    if (![r.dauKy, r.nhapKy, r.xuatKy, r.cuoiKy].every(Number.isFinite)) throw new Error(`API tồn kho 3T sai số lượng ở mã ${r.maHang}`);
    return {
      ma_hang: r.maHang.trim(), ten_hang: r.tenHang?.trim() || null, dvt: r.dvt?.trim() || null,
      dau_ky: r.dauKy, nhap_kho: r.nhapKy, xuat_kho: r.xuatKy, cuoi_ky: r.cuoiKy,
    };
  };
  const ds: DongGhi[] = kho.map((r) => ({
    kho: khoMa.get(chuan(r.maKho)) ?? null, ma_ktv: null, ma_kho: r.maKho.trim(), ten_kho: r.tenKho?.trim() || null, ...so(r),
  }));
  // ktv_ton_kho UNIQUE (ma_kho, ma_hang): 2 ma API khong duoc dung chung 1 ma kho -> ma sau giu nguyen ma API.
  const chuKho = new Map<string, string>(ds.map((r) => [chuan(r.ma_kho), "kho"]));
  for (const r of ktv) {
    const ma = chuan(r.maKtv);
    const k = theoMa.get(ma) ?? theoMisa.get(ma);
    let maKho = k?.ma_misa?.trim() || r.maKtv.trim();
    if ((chuKho.get(chuan(maKho)) ?? ma) !== ma) maKho = r.maKtv.trim();
    chuKho.set(chuan(maKho), ma);
    ds.push({ kho: null, ma_ktv: k?.ma_ktv ?? null, ma_kho: maKho, ten_kho: ten.get(chuan(maKho)) ?? null, ...so(r) });
  }
  const trung = new Set<string>();
  for (const r of ds) {
    const kh = `${r.ma_kho}|${r.ma_hang}`;
    if (!r.ma_kho || !r.ma_hang || trung.has(kh)) throw new Error(`API tồn kho 3T có dòng trống / trùng: ${kh}`);
    trung.add(kh);
  }
  return ds;
}

/** So voi ton dang dung theo tung ma hang (tong moi kho + KTV). Chi co nghia khi 2 ben cung ky. */
async function soVoiTonDangDung(db: D1Database, ds: DongGhi[]) {
  const { results } = await db
    .prepare("SELECT ma_hang, SUM(cuoi_ky) AS sl FROM (SELECT ma_hang, cuoi_ky FROM ktv_ton_kho UNION ALL SELECT ma_hang, cuoi_ky FROM kho_cong_ty_ton_kho) GROUP BY ma_hang")
    .all<{ ma_hang: string; sl: number }>();
  const cu = new Map(results.map((r) => [chuan(r.ma_hang), r.sl]));
  const moi = new Map<string, number>();
  for (const r of ds) moi.set(chuan(r.ma_hang), (moi.get(chuan(r.ma_hang)) ?? 0) + r.cuoi_ky);
  const lech: { ma_hang: string; dang_dung: number; api: number }[] = [];
  for (const ma of new Set([...cu.keys(), ...moi.keys()])) {
    const a = cu.get(ma) ?? 0, b = moi.get(ma) ?? 0;
    if (Math.abs(a - b) > 0.001) lech.push({ ma_hang: ma, dang_dung: a, api: b });
  }
  return lech;
}

const COT = ["ma_kho", "ma_hang", "ten_hang", "dvt", "dau_ky", "nhap_kho", "xuat_kho", "cuoi_ky"];
const layCot = (cot: string[]) => cot.map((c) => `json_extract(value, '$.${c}')`).join(", ");
const LO = 1000; // ~250 KB / bind JSON (D1 gioi han 2 MB / gia tri)

function lenhGhi(db: D1Database, ds: DongGhi[]): D1PreparedStatement[] {
  const chia = (rows: DongGhi[], sql: string) => {
    const kq: D1PreparedStatement[] = [];
    for (let i = 0; i < rows.length; i += LO) kq.push(db.prepare(sql).bind(JSON.stringify(rows.slice(i, i + LO))));
    return kq;
  };
  return [
    db.prepare("DELETE FROM ktv_ton_kho"),
    ...chia(ds.filter((r) => !r.kho), `INSERT INTO ktv_ton_kho (ma_ktv, ten_kho, ${COT.join(", ")}) SELECT ${layCot(["ma_ktv", "ten_kho", ...COT])} FROM json_each(?)`),
    db.prepare("DELETE FROM kho_cong_ty_ton_kho"),
    ...chia(ds.filter((r) => r.kho), `INSERT INTO kho_cong_ty_ton_kho (kho_ma, ${COT.slice(1).join(", ")}) SELECT ${layCot(["kho", ...COT.slice(1)])} FROM json_each(?)`),
  ];
}

const lenhCaiDat = (db: D1Database, key: string, value: unknown, nguoi: string | null, luc: string) =>
  db
    .prepare(
      `INSERT INTO app_settings (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    )
    .bind(key, typeof value === "string" ? value : JSON.stringify(value), nguoi, luc);

async function hienTai(db: D1Database) {
  const r = await db.prepare("SELECT value, updated_at FROM app_settings WHERE key = 'ktv_ton_kho_import_meta'").first<{ value: string; updated_at: string }>();
  const v = r ? (JSON.parse(r.value) as { ky_den_ngay?: string | null; so_dong?: number; phien_ban_3t?: string }) : null;
  return { updated_at: r?.updated_at ?? null, ky_den_ngay: v?.ky_den_ngay ?? null, so_dong: v?.so_dong ?? 0, phien_ban: v?.phien_ban_3t ?? null };
}

const ngayVN = (ymd: string) => ymd.split("-").reverse().join("/");

async function ghiTon(db: D1Database, tt: TinhTrang["tonKho"], ds: DongGhi[], nguoi: string | null, cu: { so_dong: number }, them: D1PreparedStatement[] = []) {
  // File nap nham / thieu kho -> so dong sut manh: giu ton cu, bao loi de nguoi kiem tra (Admin import file neu that su dung).
  if (ds.length < cu.so_dong * 0.5) throw new Error(`Tồn kho 3T chỉ còn ${ds.length} dòng (đang có ${cu.so_dong}) — nghi file nạp thiếu, giữ tồn cũ`);
  const napVN = utcSangVN(tt.napLuc);
  await db.batch([
    ...lenhGhi(db, ds),
    lenhCaiDat(db, "ktv_ton_kho_import_meta", {
      // API khong tra ngay dau ky; file Ke toan luon lay tu dau thang (ky 01/12 -> 22/12/2026).
      ky_tu_ngay: `01/${ngayVN(tt.kyDenNgay).slice(3)}`, ky_den_ngay: ngayVN(tt.kyDenNgay), so_dong: ds.length, nguon: "api", phien_ban_3t: tt.phienBan,
    }, nguoi, napVN),
    ...them,
  ]);
  return napVN;
}

async function sauKhiGhi(env: Env, nguoi: string | null, waitUntil: (p: Promise<unknown>) => void) {
  // Cung viec nhu sau lo cuoi import file (routes/ktvTonKho.ts).
  if (nguoi) await tuDongXacNhanHangVe(env, env.DB, nguoi, NHAN_NGUON).catch((e) => console.error("[tuDongXacNhanHangVe]", e));
  await xetLaiDonChoGsDuyet(env, env.DB, nguoi, NHAN_NGUON, waitUntil).catch((e) => console.error("[xetLaiDonChoGsDuyet]", e));
}

/** Nut "Đồng bộ ngay" + layTuDong. Chi ghi khi co phien ban moi. epBuoc = ghi ca khi ton dang dung moi hon (vd Admin vua import du phong). */
export async function layTonKho3t(env: Env, waitUntil: (p: Promise<unknown>) => void, epBuoc = false): Promise<TrangThaiLay> {
  const db = env.DB;
  const nguon = await nguonTonKho(db);
  if (!nguon.api) return { trang_thai: "tat", luc: nowVN() };
  let kq: TrangThaiLay;
  try {
    if (!coKhoaTonKho3t(env)) kq = { trang_thai: "chua_cau_hinh", luc: nowVN(), loi: "Chưa đặt khoá API tồn kho 3T" };
    else {
      const [{ tonKho: tt }, cu] = await Promise.all([goi<TinhTrang>(env, "/tinh-trang"), hienTai(db)]);
      const chung = { phien_ban: tt.phienBan, nap_luc: utcSangVN(tt.napLuc), luc: nowVN() };
      if (cu.phien_ban === tt.phienBan) kq = { trang_thai: "khong_doi", ...chung };
      else if (!epBuoc && cu.updated_at && chung.nap_luc < cu.updated_at) kq = { trang_thai: "cu_hon", ...chung };
      else {
        const ds = await docTonKho3t(env, tt);
        await ghiTon(db, tt, ds, nguon.nguoi, cu);
        kq = { trang_thai: "xong", so_dong: ds.length, ...chung };
        waitUntil(sauKhiGhi(env, nguon.nguoi, waitUntil));
      }
    }
  } catch (e) {
    kq = { trang_thai: "loi", luc: nowVN(), loi: String((e as Error)?.message ?? e).slice(0, 300) };
    console.error("[tonKho3t]", kq.loi);
  }
  await lenhCaiDat(db, "ton_kho_3t_trang_thai", kq, null, nowVN()).run();
  return kq;
}

/** Cron moi 30 phut (chot 23/12/2026: "mỗi ngày sẽ kéo tự động ... cách nhau nửa tiếng đến khi nào load được dữ liệu mới nhất thì dừng lại").
 *  Tu 8h: chua co ban Ke toan nap HOM NAY thi thu, co roi thi thoi (khong goi API) den hom sau. Nap lai file sua trong ngay -> nut "Đồng bộ ngay". */
export const GIO_BAT_DAU_LAY = 8;
export async function layTuDong(env: Env, waitUntil: (p: Promise<unknown>) => void): Promise<TrangThaiLay | null> {
  const luc = nowVN();
  if (Number(luc.slice(11, 13)) < GIO_BAT_DAU_LAY) return null;
  const [nguon, cu] = await Promise.all([nguonTonKho(env.DB), hienTai(env.DB)]);
  if (!nguon.api || (cu.phien_ban && cu.updated_at?.slice(0, 10) === luc.slice(0, 10))) return null;
  return layTonKho3t(env, waitUntil);
}

/** Admin chuyen nguon sang API: tai, doi chieu voi ton dang dung (cung ky ma lech -> dung, khong ghi), ghi + bat cong tac trong 1 giao dich, bao Ke toan. */
export async function chuyenSangApi(env: Env, nguoi: string, waitUntil: (p: Promise<unknown>) => void) {
  const db = env.DB;
  const [{ tonKho: tt }, cu] = await Promise.all([goi<TinhTrang>(env, "/tinh-trang"), hienTai(db)]);
  const kyDen = ngayVN(tt.kyDenNgay);
  const napVN = utcSangVN(tt.napLuc);
  const cungKy = cu.ky_den_ngay === kyDen;
  const khoa = (s: string | null) => (s ? s.split("/").reverse().join("") : "");
  if (khoa(kyDen) < khoa(cu.ky_den_ngay)) return { ok: false as const, error: "API_CU_HON", ky_api: kyDen, ky_dang_dung: cu.ky_den_ngay, lech: [] };
  const ds = await docTonKho3t(env, tt);
  const lech = cungKy ? await soVoiTonDangDung(db, ds) : [];
  if (lech.length) return { ok: false as const, error: "LECH_SO", ky_api: kyDen, ky_dang_dung: cu.ky_den_ngay, lech: lech.slice(0, 50) };
  const luc = nowVN();
  const tt3t: TrangThaiLay = { trang_thai: "xong", luc, phien_ban: tt.phienBan, nap_luc: napVN, so_dong: ds.length };
  await ghiTon(db, tt, ds, nguoi, cu, [lenhCaiDat(db, "nguon_ton_kho", "api", nguoi, luc), lenhCaiDat(db, "ton_kho_3t_trang_thai", tt3t, null, luc)]);
  waitUntil(sauKhiGhi(env, nguoi, waitUntil));
  waitUntil(baoKeToan(env, db).catch((e) => console.error("[baoKeToan tonKho3t]", e)));
  return { ok: true as const, so_dong: ds.length, da_doi_chieu: cungKy, nap_luc: napVN };
}

export const LOI_BAO_KE_TOAN =
  "Từ hôm nay app tự lấy tồn kho từ hệ 3T Tồn Kho & Công nợ, nút import file tồn kho ở app này đã khoá. " +
  "Lý do: trước đây cùng 1 file phải nạp ở 2 nơi, dễ quên hoặc lệch số; nay chỉ nạp 1 nơi. " +
  "Kế toán vẫn nạp file tồn kho hằng ngày ở hệ 3T Tồn Kho & Công nợ, app tự lấy về trong khoảng 30 phút (từ 8h sáng, mỗi ngày 1 bản). Nạp lại file sửa trong ngày: vào Công nợ bấm \"Đồng bộ ngay\". Thấy số cũ hoặc sai: kiểm tra file đã nạp ở hệ 3T chưa, rồi báo Admin.";

async function baoKeToan(env: Env, db: D1Database) {
  const { results } = await db
    .prepare("SELECT email FROM users WHERE la_ke_toan = 1 AND trang_thai_duyet = 'Da duyet' AND COALESCE(bi_khoa, 0) = 0")
    .all<{ email: string }>();
  const luc = nowVN();
  if (results.length) {
    await db.batch(results.map((r) => db.prepare("INSERT INTO thong_bao_ktv (nguoi_nhan, loai, noi_dung, ngay_tao) VALUES (?, 'nguon_ton_kho', ?, ?)").bind(r.email, LOI_BAO_KE_TOAN, luc)));
  }
  await Promise.all(results.map((r) => sendPushToUser(env, r.email, { title: "Không cần import file tồn kho nữa", body: LOI_BAO_KE_TOAN, url: "/" }).catch(() => undefined)));
}

/** Admin quay ve import file (API hong lau). */
export async function chuyenVeFile(db: D1Database, nguoi: string) {
  await lenhCaiDat(db, "nguon_ton_kho", "file", nguoi, nowVN()).run();
}
