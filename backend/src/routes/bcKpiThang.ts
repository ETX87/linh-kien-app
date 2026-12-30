import { Hono } from "hono";
import type { Env } from "../types";
import { verifySessionMiddleware } from "../middleware/session";
import { loadUser } from "../middleware/loadUser";
import { nowVN } from "../lib/vnTime";
import { tenNguoiMap } from "../lib/tenNguoi";
import {
  MUC_TIEU_THIEU, MUC_TIEU_TOC_DO_GIO, MUC_TIEU_TOC_DO_GIO_LV, tuanKpi, thuTuTuan, mienCuaKhuVuc, gioGiua, gioLv, coMaThat, thangRange,
} from "../lib/kpiKho";
import { laEmailKhLeSql } from "../lib/khachLe";
import { laPhanLoaiMay } from "../lib/misaExport";
import { tinhNangSuat } from "../lib/nangSuatVaiTro";

// "BC KPIs tháng" (2026-12-03, v1.587 — chu he thong: "tạo 1 menu bc kpis tháng tải về báo cáo KPIs tính toán sẵn chia theo tháng...").
// (Thay menu "BC KPIs" cu v1.562 - da bo o v1.588 vi trung; cu tinh ngay moi lan bam, theo ngay TAO don/phieu.) Diem chinh:
//  - Moc chot T: thang dang chay -> 00:00 ngay bam tai (so lieu het ngay hom truoc); thang cu -> 00:00 ngay 1 thang sau (= 24h ngay cuoi thang).
//  - Pham vi = don/phieu KHO XUAT trong [dau thang, T) + TON tai T (da tao/da chot truoc T, chua huy truoc T, chua kho xuat truoc T).
//    Vd kho xuat 01/12 don tao 30/11 -> van la ton cua thang 11. Moi trang thai dung lai "tai T" tu cac bang log (khong lay trang thai hien tai).
//  - Tinh 1 LAN khi co nguoi tai lan dau, luu ban chup (bc_kpi_thang + _phan), lan sau tra nguyen ban chup. Chi tinh lai khi bam "Tính lại".
//  - TDH-076 (v1.653, chot 30/12/2026; v1.654 ap tu thang 11): tu thang 11/2026 phan THIEU HANG co pham vi + moc rieng - don DAT trong thang, xet thieu den het ngay 10
//    thang sau (mocChotThieu); truoc moc do la "Tạm tính", tu ngay 11 nguoi mo dau tien -> tu tinh lai thanh so chot. Toc do Kho giu moc cu.
// Cung gate voi BC KPIs: moi nhan vien van phong + Admin (chan KTV / Ve tinh).
const bcKpiThang = new Hono<{ Bindings: Env }>();
bcKpiThang.use("*", verifySessionMiddleware, loadUser);
bcKpiThang.use("*", async (c, next) => {
  const user = c.get("user");
  if (user.vai_tro !== "Admin" && (user.la_ktv_dvbh || user.la_ve_tinh)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  await next();
});

const KHO_XUAT_STATES = ["Dang gui KTV", "Hang tru kho", "Kho da ket thuc", "Kho da nhan hang tra"];
const DON_HUY = ["Da huy", "TN tu choi", "Tu choi"];
const TLK_DA_VE = ["Da ket thuc", "Kho xac nhan hang da ve"];
const KICH_PHAN = 400_000; // ky tu / phan (tieng Viet UTF-8 toi da ~3 byte/ky tu -> < 2 MB/dong D1)
const TUAN_TON = "Tồn";

/** Thang dau tien ap cach tinh thieu hang moi (TDH-076). Thang truoc do giu cach cu + so da luu. */
export const THANG_THIEU_MOI = "2026-11";

export type LoaiThieuThang = "B2B" | "Máy" | "KH lẻ" | "Khách quan" | "Có đơn thiếu" | "Có đơn thiếu - Đã về hàng" | "Bình thường" | "Không xét";
export type KetQuaTocDo = "Đạt" | "Không đạt" | "Đang xử lý";

/** Moc chot so lieu (gio VN, KHONG bao gom) cua 1 thang theo luat chot 03/12/2026. null = thang tuong lai. */
export function mocChotThang(thang: string, now = nowVN()): string | null {
  const homNay = now.slice(0, 10);
  if (thang > homNay.slice(0, 7)) return null;
  if (thang === homNay.slice(0, 7)) return `${homNay} 00:00:00`;
  return `${thangRange(thang).den} 00:00:00`;
}

/** Moc xet thieu hang (gio VN, KHONG bao gom) theo TDH-076: `han` = 00:00 ngay 11 thang sau (= het ngay 10); chua toi han thi `chot` = 00:00 hom nay (tam tinh). */
export function mocChotThieu(thang: string, now = nowVN()): { chot: string; han: string } {
  const han = `${thangRange(thang).den.slice(0, 7)}-11 00:00:00`;
  const homNay = `${now.slice(0, 10)} 00:00:00`;
  return { chot: homNay < han ? homNay : han, han };
}

interface DonSql {
  id: string; phieu_dat_id: string; loai_don: string; ma_lk: string; ten_lk: string | null; loai_de_xuat: string | null; sl: number | null;
  nguoi_tao: string; ngay_tao: string; khu_vuc: string | null; trang_thai: string | null; ma_xuat_kho: string | null;
  ma_yeu_cau_su_co: string | null; ma_lada: string | null; ma_eo: string | null; nguon_ngoai: string | null; nguon_ngoai_id: string | null;
  ma_ca: string | null; nhom_lk: string | null; phan_loai: string | null; pxk_id: string | null; pxk_ngay_tao: string | null; kho_xuat: string | null; huy_luc: string | null;
  tlk_id: string | null; tlk_trang_thai: string | null; tlk_ly_do: string | null; tlk_hang_ve: string | null; kh_le: number;
}
interface PxkSql {
  id: string; ma_xuat_kho: string; nguoi_tao: string; ngay_tao: string; khu_vuc: string | null; mien_xuat: string | null; loai_don: string | null;
  trang_thai: string | null; chot: string; kho_xuat: string | null; huy_luc: string | null;
}

export interface DonThang {
  id: string; phieu_dat_id: string; nhom: "Kho xuất trong tháng" | "Tồn cuối kỳ" | "Đặt trong tháng"; tuan: string; mien: string; khu_vuc: string | null;
  loai_don: string; ma_lk: string; ten_lk: string | null; nhom_lk: string | null; loai_de_xuat: string | null; sl: number;
  nguoi_tao: string; ngay_tao: string; trang_thai_hien_tai: string | null;
  ma_crm: string | null; ma_ca_dvbh: string | null; ma_lada: string | null; ma_eo: string | null; ma_don_sua_chua: string | null; co_ma_id: boolean;
  loai_thieu: LoaiThieuThang; tlk_id: string | null; tlk_trang_thai: string | null; tlk_ly_do: string | null;
  ma_xuat_kho: string | null; ke_toan_chot_luc: string | null; kho_xuat_luc: string | null; gio_xu_ly: number | null;
  gio_kho_xu_ly: number | null; ket_qua_toc_do: KetQuaTocDo | null;
}
export interface ThieuThangAgg { mien: string; tuan: string; b2b: number; may?: number; kh_le: number; khach_quan: number; thieu: number; binh_thuong: number; da_ve: number; so_don: number }
export interface TocDoThangAgg { mien: string; tuan: string; dat: number; khong_dat: number; dang_xu_ly: number; dat_lv: number; xet_lv: number; tong_gio: number; so_da_xuat: number }
export interface KpiThangPayload {
  thang: string;
  chot_den: string;
  tao_luc: string;
  nguoi_tao: string;
  /** v1.638: "t6_t5" = nhan tuan theo ky thu 6 -> thu 5 (tuanKpi). Ban chup cu khong co truong nay = WEEKNUM Excel (bam "Tính lại" de doi). */
  kieu_tuan?: "t6_t5";
  muc_tieu: { thieu: Record<string, number>; toc_do_gio: number; toc_do_gio_lv: number };
  thieu_hang: ThieuThangAgg[];
  toc_do_kho: TocDoThangAgg[];
  so_phieu: number;
  don: DonThang[];
  /** TDH-076: "dat_trong_thang" = cach tinh thieu hang moi (thieu_hang + don_thieu theo don DAT trong thang). Khong co = cach cu (theo Kho xuat + ton, lay tu `don`). */
  kieu_thieu?: "dat_trong_thang";
  /** Moc xet thieu cua ban chup / moc chot chinh thuc (deu KHONG bao gom). thieu_chot_den < thieu_han_chot = tam tinh. */
  thieu_chot_den?: string;
  thieu_han_chot?: string;
  /** Cac don dang tinh "Có đơn thiếu" theo cach moi (= tu so). */
  don_thieu?: DonThang[];
}

// Doc don + trang thai "tai chot" (chua huy truoc chot). Pham vi:
//  - "kho_xuat": don tao truoc chot va CHUA kho xuat truoc dau thang (Kho xuat trong thang + ton) - moi thang, cho Data chi tiet + thieu hang cach cu.
//  - "dat_trong_thang": don DAT tu ngay 1 den het ngay cuoi thang (TDH-076).
async function docDon(db: D1Database, thang: string, chot: string, phamVi: "kho_xuat" | "dat_trong_thang"): Promise<DonSql[]> {
  const dau = `${thang}-01 00:00:00`;
  const khoJson = JSON.stringify(KHO_XUAT_STATES);
  const huyJson = JSON.stringify(DON_HUY);
  const moi = phamVi === "dat_trong_thang";

  // Lay "tai T": ticket thieu LK moi nhat tao truoc T + trang thai ticket o log cuoi truoc T,
  // luc huy don = log huy CUOI (thieu log -> updated_at). Loc huy / xuat sau T o JS.
  return (
    (
      await db
        .prepare(
          `WITH kx AS (SELECT phieu_xuat_kho_id AS pid, MIN(ngay_xu_ly) AS luc FROM phieu_xuat_kho_log
                       WHERE trang_thai IN (SELECT value FROM json_each(?1)) GROUP BY phieu_xuat_kho_id),
                huy AS (SELECT dat_don_hang_id AS did, MAX(ngay_xu_ly) AS luc FROM dat_don_hang_log
                        WHERE trang_thai IN (SELECT value FROM json_each(?2)) GROUP BY dat_don_hang_id),
                d AS (
                  SELECT d.id, d.phieu_dat_id, d.loai_don, d.ma_lk, d.ten_lk_snapshot AS ten_lk, d.loai_de_xuat,
                         COALESCE(d.so_luong_thuc_xuat, d.so_luong_de_xuat) AS sl, d.nguoi_tao, d.ngay_tao,
                         COALESCE(d.khu_vuc_chon, d.khu_vuc_ma) AS khu_vuc, d.trang_thai_hien_tai AS trang_thai, d.ma_xuat_kho,
                         d.ma_yeu_cau_su_co, d.ma_lada, d.ma_eo, d.nguon_ngoai, d.nguon_ngoai_id,
                         (SELECT GROUP_CONCAT(c.case_id, ', ') FROM dat_don_case c WHERE c.dat_don_hang_id = d.id) AS ma_ca,
                         ${laEmailKhLeSql("d.nguoi_nhan_hang")} AS kh_le,
                         lk.nhom_lk, lk.don_vi AS phan_loai, p.id AS pxk_id, p.ngay_tao AS pxk_ngay_tao, kx.luc AS kho_xuat,
                         CASE WHEN d.trang_thai_hien_tai IN (SELECT value FROM json_each(?2)) THEN COALESCE(huy.luc, d.updated_at) END AS huy_luc,
                         (SELECT t.id FROM thieu_lk t WHERE t.dat_don_hang_id = d.id AND t.ngay_tao < ?3 ORDER BY t.ngay_tao DESC, t.id DESC LIMIT 1) AS tlk_id
                  FROM dat_don_hang d
                  LEFT JOIN linh_kien lk ON lk.ma_linh_kien = d.ma_lk
                  LEFT JOIN phieu_xuat_kho p ON p.ma_xuat_kho = d.ma_xuat_kho
                  LEFT JOIN kx ON kx.pid = p.id
                  LEFT JOIN huy ON huy.did = d.id
                  WHERE d.ngay_tao < ?3 AND ${moi ? "d.ngay_tao >= ?4 AND d.ngay_tao < ?5" : "(kx.luc IS NULL OR kx.luc >= ?4)"}
                )
           SELECT d.*,
             (SELECT l.trang_thai FROM thieu_lk_log l WHERE l.thieu_lk_id = d.tlk_id AND l.ngay_xu_ly < ?3 ORDER BY l.ngay_xu_ly DESC, l.id DESC LIMIT 1) AS tlk_trang_thai,
             (SELECT s.ten_ly_do FROM thieu_lk t JOIN settings_ly_do_cham s ON s.id = t.ly_do_cham_id WHERE t.id = d.tlk_id) AS tlk_ly_do,
             (SELECT t.ngay_hang_ve_thuc_te FROM thieu_lk t WHERE t.id = d.tlk_id) AS tlk_hang_ve
           FROM d
           WHERE d.huy_luc IS NULL OR d.huy_luc >= ?3
           ORDER BY d.ngay_tao`,
        )
        .bind(khoJson, huyJson, chot, dau, ...(moi ? [`${thangRange(thang).den} 00:00:00`] : []))
        .all<DonSql>()
    ).results ?? []
  );
}

function gomThieu(ds: DonThang[]): ThieuThangAgg[] {
  const m = new Map<string, ThieuThangAgg>();
  for (const r of ds) {
    if (r.loai_thieu === "Không xét") continue;
    const key = `${r.mien}|${r.tuan}`;
    const a = m.get(key) ?? { mien: r.mien, tuan: r.tuan, b2b: 0, may: 0, kh_le: 0, khach_quan: 0, thieu: 0, binh_thuong: 0, da_ve: 0, so_don: 0 };
    a.so_don++;
    if (r.loai_thieu === "B2B") a.b2b += r.sl;
    else if (r.loai_thieu === "Máy") a.may = (a.may ?? 0) + r.sl;
    else if (r.loai_thieu === "KH lẻ") a.kh_le += r.sl;
    else if (r.loai_thieu === "Khách quan") a.khach_quan += r.sl;
    else if (r.loai_thieu === "Có đơn thiếu") a.thieu += r.sl;
    else if (r.loai_thieu === "Có đơn thiếu - Đã về hàng") a.da_ve += r.sl;
    else a.binh_thuong += r.sl;
    m.set(key, a);
  }
  return [...m.values()];
}

async function tinhKpiThang(db: D1Database, thang: string, chot: string, nguoiTao: string): Promise<KpiThangPayload> {
  const dau = `${thang}-01 00:00:00`;
  const khoJson = JSON.stringify(KHO_XUAT_STATES);
  const mocThieu = thang >= THANG_THIEU_MOI ? mocChotThieu(thang) : null;
  const don = await docDon(db, thang, chot, "kho_xuat");
  const donDat = mocThieu ? await docDon(db, thang, mocThieu.chot, "dat_trong_thang") : [];

  // Phieu da Ke toan chot truoc T va chua kho xuat truoc dau thang; bo phieu Ke toan huy truoc T (con chua xuat).
  const pxk =
    (
      await db
        .prepare(
          `WITH kx AS (SELECT phieu_xuat_kho_id AS pid, MIN(ngay_xu_ly) AS luc FROM phieu_xuat_kho_log
                       WHERE trang_thai IN (SELECT value FROM json_each(?1)) GROUP BY phieu_xuat_kho_id),
                huy AS (SELECT phieu_xuat_kho_id AS pid, MAX(ngay_xu_ly) AS luc FROM phieu_xuat_kho_log WHERE trang_thai = 'Ke toan huy' GROUP BY phieu_xuat_kho_id)
           SELECT p.id, p.ma_xuat_kho, p.nguoi_tao, p.ngay_tao, COALESCE(p.khu_vuc_chon, p.khu_vuc_ma) AS khu_vuc, p.mien_xuat, p.loai_don,
                  p.trang_thai_hien_tai AS trang_thai, p.chot_ke_toan_luc AS chot, kx.luc AS kho_xuat,
                  CASE WHEN p.trang_thai_hien_tai = 'Ke toan huy' THEN COALESCE(huy.luc, p.chot_ke_toan_luc) END AS huy_luc
           FROM phieu_xuat_kho p LEFT JOIN kx ON kx.pid = p.id LEFT JOIN huy ON huy.pid = p.id
           WHERE p.chot_ke_toan_luc IS NOT NULL AND p.chot_ke_toan_luc < ?2 AND (kx.luc IS NULL OR kx.luc >= ?3)`,
        )
        .bind(khoJson, chot, dau)
        .all<PxkSql>()
    ).results ?? [];

  // ---- Toc do Kho: gio tu Ke toan chot -> Kho xuat (ton: -> T) ----
  type PxkKq = { tuan: string; mien: string; gio: number; gio_lv: number; da_xuat: boolean; ket_qua: KetQuaTocDo; dat_lv: boolean | null };
  const pxkKq = new Map<string, PxkKq & { chot: string; kho_xuat: string | null }>();
  for (const p of pxk) {
    const daXuat = !!p.kho_xuat && p.kho_xuat < chot;
    if (!daXuat && p.huy_luc && p.huy_luc < chot) continue; // da huy truoc T -> khong con ton
    const den = daXuat ? p.kho_xuat! : chot;
    const gio = gioGiua(p.chot, den) ?? 0;
    const gioLamViec = gioLv(p.chot, den) ?? 0;
    const ket_qua: KetQuaTocDo = gio > MUC_TIEU_TOC_DO_GIO ? "Không đạt" : daXuat ? "Đạt" : "Đang xử lý";
    const dat_lv = daXuat || gioLamViec > MUC_TIEU_TOC_DO_GIO_LV ? gioLamViec <= MUC_TIEU_TOC_DO_GIO_LV : null;
    const mien = p.mien_xuat === "bac" ? "MB" : p.mien_xuat === "nam" ? "MN" : mienCuaKhuVuc(p.khu_vuc);
    pxkKq.set(p.id, { tuan: daXuat ? tuanKpi(p.kho_xuat!) : TUAN_TON, mien, gio, gio_lv: gioLamViec, da_xuat: daXuat, ket_qua, dat_lv, chot: p.chot, kho_xuat: daXuat ? p.kho_xuat : null });
  }
  const tocDoMap = new Map<string, TocDoThangAgg>();
  for (const k of pxkKq.values()) {
    const key = `${k.mien}|${k.tuan}`;
    const a = tocDoMap.get(key) ?? { mien: k.mien, tuan: k.tuan, dat: 0, khong_dat: 0, dang_xu_ly: 0, dat_lv: 0, xet_lv: 0, tong_gio: 0, so_da_xuat: 0 };
    if (k.ket_qua === "Đạt") a.dat++;
    else if (k.ket_qua === "Không đạt") a.khong_dat++;
    else a.dang_xu_ly++;
    if (k.dat_lv !== null) { a.xet_lv++; if (k.dat_lv) a.dat_lv++; }
    if (k.da_xuat) { a.so_da_xuat++; a.tong_gio += k.gio; }
    tocDoMap.set(key, a);
  }

  // ---- Don: phan loai thieu hang "tai T" ----
  const ten = await tenNguoiMap(db, [...new Set([...don, ...donDat].map((r) => r.nguoi_tao))]);
  const taoDon = (r: DonSql, chot: string, moi: boolean): DonThang => {
    const ngayChot = chot.slice(0, 10);
    const daXuat = !!r.kho_xuat && r.kho_xuat < chot;
    const pk = r.pxk_id ? pxkKq.get(r.pxk_id) : undefined;
    let loai: LoaiThieuThang;
    if (r.loai_don !== "mua" && r.loai_don !== "cong_no") loai = "Không xét";
    // v1.590 (chu he thong 03/12/2026: "đơn B2B và đơn KH lẻ ko tính trong tỷ lệ thiếu hàng"): bo HAN ca don (tu so + mau so), du thieu hay khong.
    // KH le = nguoi nhan la KH le / tai khoan nhom KH le (lib/khachLe.ts) - don ke hoach / ban ngoai (vd don NSKX 4.200 day RO keo MB thang 11 len 56%).
    else if (r.kh_le) loai = "KH lẻ";
    else if ((r.nhom_lk ?? "").toLowerCase() === "b2b") loai = "B2B";
    // TDH-076: don dat MAY (Phan loai "Máy") khong tinh cho Kho - chi cach moi, cach cu giu nguyen.
    else if (moi && laPhanLoaiMay(r.phan_loai)) loai = "Máy";
    else if (!r.tlk_id) loai = "Bình thường";
    else if (r.tlk_ly_do === "Do nhà máy hết hàng") loai = "Khách quan";
    else if (
      daXuat ||
      TLK_DA_VE.includes(r.tlk_trang_thai ?? "") ||
      (!!r.tlk_hang_ve && r.tlk_hang_ve.slice(0, 10) < ngayChot) ||
      (!!r.pxk_ngay_tao && r.pxk_ngay_tao < chot)
    )
      loai = "Có đơn thiếu - Đã về hàng";
    else loai = "Có đơn thiếu";
    const maDonSc = r.nguon_ngoai ? r.nguon_ngoai_id : null;
    return {
      id: r.id,
      phieu_dat_id: r.phieu_dat_id,
      nhom: moi ? "Đặt trong tháng" : daXuat ? "Kho xuất trong tháng" : "Tồn cuối kỳ",
      tuan: moi ? tuanKpi(r.ngay_tao) : daXuat ? tuanKpi(r.kho_xuat!) : TUAN_TON,
      mien: mienCuaKhuVuc(r.khu_vuc),
      khu_vuc: r.khu_vuc,
      loai_don: r.loai_don,
      ma_lk: r.ma_lk,
      ten_lk: r.ten_lk,
      nhom_lk: r.nhom_lk,
      loai_de_xuat: r.loai_de_xuat,
      sl: r.sl ?? 0,
      nguoi_tao: ten.get(r.nguoi_tao) ?? r.nguoi_tao,
      ngay_tao: r.ngay_tao,
      trang_thai_hien_tai: r.trang_thai,
      ma_crm: coMaThat(r.ma_yeu_cau_su_co) ? r.ma_yeu_cau_su_co!.trim() : null,
      ma_ca_dvbh: r.ma_ca,
      ma_lada: coMaThat(r.ma_lada) ? r.ma_lada!.trim() : null,
      ma_eo: coMaThat(r.ma_eo) ? r.ma_eo!.trim() : null,
      ma_don_sua_chua: maDonSc,
      co_ma_id: coMaThat(r.ma_yeu_cau_su_co) || coMaThat(r.ma_lada) || coMaThat(r.ma_eo) || !!r.ma_ca || !!maDonSc,
      loai_thieu: loai,
      tlk_id: r.tlk_id,
      tlk_trang_thai: r.tlk_id ? r.tlk_trang_thai : null,
      tlk_ly_do: r.tlk_id ? r.tlk_ly_do : null,
      ma_xuat_kho: r.ma_xuat_kho,
      ke_toan_chot_luc: pk?.chot ?? null,
      kho_xuat_luc: daXuat ? r.kho_xuat : null,
      gio_xu_ly: gioGiua(r.ngay_tao, daXuat ? r.kho_xuat : chot),
      gio_kho_xu_ly: pk ? pk.gio : null,
      ket_qua_toc_do: pk ? pk.ket_qua : null,
    };
  };
  const dsDon = don.map((r) => taoDon(r, chot, false));
  const dsDat = mocThieu ? donDat.map((r) => taoDon(r, mocThieu.chot, true)) : null;
  const sapXep = <T extends { mien: string; tuan: string }>(a: T, b: T) =>
    a.mien.localeCompare(b.mien) || (a.tuan === TUAN_TON ? 1 : b.tuan === TUAN_TON ? -1 : thuTuTuan(a.tuan, thang) - thuTuTuan(b.tuan, thang));

  return {
    thang,
    chot_den: chot,
    tao_luc: nowVN(),
    nguoi_tao: nguoiTao,
    kieu_tuan: "t6_t5",
    muc_tieu: { thieu: MUC_TIEU_THIEU, toc_do_gio: MUC_TIEU_TOC_DO_GIO, toc_do_gio_lv: MUC_TIEU_TOC_DO_GIO_LV },
    thieu_hang: gomThieu(dsDat ?? dsDon).sort(sapXep),
    toc_do_kho: [...tocDoMap.values()].sort(sapXep),
    so_phieu: pxkKq.size,
    don: dsDon,
    ...(mocThieu && dsDat
      ? { kieu_thieu: "dat_trong_thang" as const, thieu_chot_den: mocThieu.chot, thieu_han_chot: mocThieu.han, don_thieu: dsDat.filter((d) => d.loai_thieu === "Có đơn thiếu") }
      : {}),
  };
}

function tomTat(p: KpiThangPayload) {
  const tyLe: Record<string, number | null> = {};
  const tocDo: Record<string, number | null> = {};
  for (const m of ["MB", "MN"]) {
    const t = p.thieu_hang.filter((r) => r.mien === m);
    const thieu = t.reduce((s, r) => s + r.thieu, 0);
    const mau = t.reduce((s, r) => s + r.thieu + r.binh_thuong + r.da_ve, 0);
    tyLe[m] = mau ? thieu / mau : null;
    const k = p.toc_do_kho.filter((r) => r.mien === m);
    const dat = k.reduce((s, r) => s + r.dat, 0);
    const xet = k.reduce((s, r) => s + r.dat + r.khong_dat, 0);
    tocDo[m] = xet ? dat / xet : null;
  }
  return { so_don: p.don.length, so_don_co_ma: p.don.filter((d) => d.ma_crm || d.ma_lada).length /* v1.588: = so dong sheet Data chi tiet (co ma su co CRM / Lada) */, so_phieu: p.so_phieu, ty_le_thieu: tyLe, toc_do_kho: tocDo,
    thieu_chot_den: p.thieu_chot_den ?? null, thieu_han_chot: p.thieu_han_chot ?? null };
}

async function tinhVaLuu(db: D1Database, thang: string, email: string): Promise<KpiThangPayload> {
  const chot = mocChotThang(thang)!;
  const ten = (await tenNguoiMap(db, [email])).get(email) ?? email;
  const payload = await tinhKpiThang(db, thang, chot, ten);
  const json = JSON.stringify(payload);
  const phan: string[] = [];
  for (let i = 0; i < json.length; i += KICH_PHAN) phan.push(json.slice(i, i + KICH_PHAN));
  await db.batch([
    db.prepare("DELETE FROM bc_kpi_thang_phan WHERE thang = ?").bind(thang),
    ...phan.map((du, i) => db.prepare("INSERT INTO bc_kpi_thang_phan (thang, phan, du_lieu) VALUES (?, ?, ?)").bind(thang, i, du)),
    db
      .prepare(
        `INSERT INTO bc_kpi_thang (thang, chot_den, tao_luc, nguoi_tao, so_phan, tom_tat) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(thang) DO UPDATE SET chot_den = excluded.chot_den, tao_luc = excluded.tao_luc, nguoi_tao = excluded.nguoi_tao,
           so_phan = excluded.so_phan, tom_tat = excluded.tom_tat`,
      )
      .bind(thang, chot, payload.tao_luc, email, phan.length, JSON.stringify(tomTat(payload))),
  ]);
  return payload;
}

async function docBanChup(db: D1Database, thang: string): Promise<KpiThangPayload | null> {
  const head = await db.prepare("SELECT so_phan FROM bc_kpi_thang WHERE thang = ?").bind(thang).first<{ so_phan: number }>();
  if (!head) return null;
  const rows = (await db.prepare("SELECT du_lieu FROM bc_kpi_thang_phan WHERE thang = ? ORDER BY phan").bind(thang).all<{ du_lieu: string }>()).results ?? [];
  if (rows.length !== head.so_phan) return null; // thieu phan (khong mong doi) -> tinh lai
  return JSON.parse(rows.map((r) => r.du_lieu).join("")) as KpiThangPayload;
}

/** Ban chup can tu tinh lai khi mo (TDH-076): thang ap cach moi ma ban chup con theo cach cu, hoac con "Tạm tính" trong khi da qua han chot. */
function canTuTinhLai(p: KpiThangPayload, now = nowVN()): boolean {
  if (p.thang < THANG_THIEU_MOI) return false;
  if (!p.thieu_chot_den || !p.thieu_han_chot) return true;
  return p.thieu_chot_den < p.thieu_han_chot && now >= p.thieu_han_chot;
}

const hopLe = (t: string | undefined): t is string => !!t && /^\d{4}-(0[1-9]|1[0-2])$/.test(t);

// GET /danh-sach — cac thang da co ban chup (khong kem chi tiet).
bcKpiThang.get("/danh-sach", async (c) => {
  const rows =
    (await c.env.DB.prepare("SELECT thang, chot_den, tao_luc, nguoi_tao, tom_tat FROM bc_kpi_thang ORDER BY thang DESC").all<{
      thang: string; chot_den: string; tao_luc: string; nguoi_tao: string; tom_tat: string;
    }>()).results ?? [];
  const ten = await tenNguoiMap(c.env.DB, rows.map((r) => r.nguoi_tao));
  return c.json({
    thang_hien_tai: nowVN().slice(0, 7),
    items: rows.map((r) => ({ ...r, nguoi_tao: ten.get(r.nguoi_tao) ?? r.nguoi_tao, tom_tat: JSON.parse(r.tom_tat) })),
  });
});

// GET /?thang=YYYY-MM — tra ban chup; CHUA co (hoac ban tam tinh da qua han chot ngay 10 - canTuTinhLai) thi tinh + luu ngay (lan tai dau tien), "moi_tinh": true.
bcKpiThang.get("/", async (c) => {
  const thang = c.req.query("thang");
  if (!hopLe(thang)) return c.json({ error: "THANG_KHONG_HOP_LE" }, 400);
  if (!mocChotThang(thang)) return c.json({ error: "THANG_TUONG_LAI" }, 400);
  const daCo = await docBanChup(c.env.DB, thang);
  if (daCo && !canTuTinhLai(daCo)) return c.json({ ...daCo, moi_tinh: false });
  const moi = await tinhVaLuu(c.env.DB, thang, c.get("user").email);
  return c.json({ ...moi, moi_tinh: true });
});

// POST /tinh-lai { thang } — tinh lai theo moc chot MOI (thang dang chay: 00:00 hom nay; thang cu: het thang) va ghi de ban chup.
bcKpiThang.post("/tinh-lai", async (c) => {
  const body = await c.req.json<{ thang?: string }>().catch(() => ({}) as { thang?: string });
  if (!hopLe(body.thang)) return c.json({ error: "THANG_KHONG_HOP_LE" }, 400);
  if (!mocChotThang(body.thang)) return c.json({ error: "THANG_TUONG_LAI" }, 400);
  const moi = await tinhVaLuu(c.env.DB, body.thang, c.get("user").email);
  return c.json({ ...moi, moi_tinh: true });
});

// GET /nang-suat?thang=YYYY-MM — tab "Năng suất theo vai trò" (v1.615): luot xu ly tung buoc SLA trong thang, tinh truc tiep (lib/nangSuatVaiTro.ts).
bcKpiThang.get("/nang-suat", async (c) => {
  const thang = c.req.query("thang");
  if (!hopLe(thang)) return c.json({ error: "THANG_KHONG_HOP_LE" }, 400);
  if (!mocChotThang(thang)) return c.json({ error: "THANG_TUONG_LAI" }, 400);
  return c.json(await tinhNangSuat(c.env.DB, thang));
});

export default bcKpiThang;
