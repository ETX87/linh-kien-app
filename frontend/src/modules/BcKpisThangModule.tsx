import { useMemo, useState } from "react";
import { xacNhan } from "../components/ui/XacNhan";
import { LenDay, LenTren, MoTa } from "../gd/oDich";
import { useLocClient } from "../lib/useLocClient";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, buildQuery } from "../api/client";
import { Card } from "../components/ui/Card";
import { Btn } from "../components/ui/Btn";
import { useToast } from "../components/ui/Toast";

// "BC KPIs tháng" (2026-12-03, v1.587) — ban chup KPIs theo thang, luu tren server (backend/src/routes/bcKpiThang.ts):
// lan dau co nguoi mo thang -> tinh + luu; lan sau tra nguyen ban chup; chi "Tính lại" moi doi so. Excel 3 sheet:
// "1. KPIs KHO" (bo cuc file "BC mua hang 2610.xlsx"), "Data chi tiết" (v1.588: chi ID + ma su co CRM/Lada + gio xu ly), "Hướng dẫn"; to mau + vien.

type LoaiThieu = "B2B" | "KH lẻ" | "Khách quan" | "Có đơn thiếu" | "Có đơn thiếu - Đã về hàng" | "Bình thường" | "Không xét";
/** kh_le: tu v1.590 (ban chup cu khong co -> coi la 0). */
interface ThieuRow { mien: string; tuan: string; b2b: number; kh_le?: number; khach_quan: number; thieu: number; binh_thuong: number; da_ve: number; so_don: number }
interface TocDoRow { mien: string; tuan: string; dat: number; khong_dat: number; dang_xu_ly: number; dat_lv: number; xet_lv: number; tong_gio: number; so_da_xuat: number }
interface DonRow {
  id: string; phieu_dat_id: string; nhom: string; tuan: string; mien: string; khu_vuc: string | null; loai_don: string; ma_lk: string;
  ten_lk: string | null; nhom_lk: string | null; loai_de_xuat: string | null; sl: number; nguoi_tao: string; ngay_tao: string;
  trang_thai_hien_tai: string | null; ma_crm: string | null; ma_ca_dvbh: string | null; ma_lada: string | null; ma_eo: string | null;
  ma_don_sua_chua: string | null; co_ma_id: boolean; loai_thieu: LoaiThieu; tlk_id: string | null; tlk_trang_thai: string | null;
  tlk_ly_do: string | null; ma_xuat_kho: string | null; ke_toan_chot_luc: string | null; kho_xuat_luc: string | null;
  gio_xu_ly: number | null; gio_kho_xu_ly: number | null; ket_qua_toc_do: string | null;
}
interface KpiThang {
  thang: string; chot_den: string; tao_luc: string; nguoi_tao: string; moi_tinh: boolean; so_phieu: number;
  muc_tieu: { thieu: Record<string, number>; toc_do_gio: number; toc_do_gio_lv: number };
  thieu_hang: ThieuRow[]; toc_do_kho: TocDoRow[]; don: DonRow[];
}
interface BanChup {
  thang: string; chot_den: string; tao_luc: string; nguoi_tao: string;
  tom_tat: { so_don: number; so_don_co_ma: number; so_phieu: number; ty_le_thieu: Record<string, number | null>; toc_do_kho: Record<string, number | null> };
}

const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${(v * 100).toFixed(2)}%`);
/** "2026-12-01 00:00:00" -> "00:00 01/12/2026" */
const gioNgay = (s: string) => `${s.slice(11, 16)} ${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
const nhanThang = (t: string) => `${t.slice(5)}/${t.slice(0, 4)}`;
const tyLeThieu = (r: Pick<ThieuRow, "thieu" | "binh_thuong" | "da_ve">) => {
  const mau = r.thieu + r.binh_thuong + r.da_ve;
  return mau > 0 ? r.thieu / mau : null;
};
const tyLeTocDo = (r: Pick<TocDoRow, "dat" | "khong_dat">) => (r.dat + r.khong_dat > 0 ? r.dat / (r.dat + r.khong_dat) : null);
const tyLeTocDoLv = (r: Pick<TocDoRow, "dat_lv" | "xet_lv">) => (r.xet_lv > 0 ? r.dat_lv / r.xet_lv : null);
const tbGio = (r: Pick<TocDoRow, "tong_gio" | "so_da_xuat">) => (r.so_da_xuat ? r.tong_gio / r.so_da_xuat : null);

/** Ban chup chot giua thang ma thang da qua -> nen "Tính lại" de chot du den 24h ngay cuoi thang. */
function chotThieu(thang: string, chotDen: string, thangHienTai: string) {
  if (thang >= thangHienTai) return false;
  const [y, m] = thang.split("-").map(Number);
  const cuoi = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return chotDen.slice(0, 10) < cuoi;
}

function thangHienTaiVN(): string {
  return new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 7);
}

/** Gom theo mien: tung tuan + dong "<Miền> Total" (giong pivot file Excel), thu tu MB, MN, Khac. */
function nhomTheoMien<T extends { mien: string; tuan: string }>(rows: T[], cong: (a: T, b: T) => T) {
  const out: { mien: string; rows: T[]; tong: T }[] = [];
  for (const r of rows) {
    const g = out.find((x) => x.mien === r.mien);
    if (g) { g.rows.push(r); g.tong = cong(g.tong, r); } else out.push({ mien: r.mien, rows: [r], tong: { ...r, tuan: "" } });
  }
  const thuTu = (m: string) => (m === "MB" ? 0 : m === "MN" ? 1 : 2);
  return out.sort((a, b) => thuTu(a.mien) - thuTu(b.mien));
}
const congThieu = (a: ThieuRow, b: ThieuRow): ThieuRow => ({
  ...a, b2b: a.b2b + b.b2b, kh_le: (a.kh_le ?? 0) + (b.kh_le ?? 0), khach_quan: a.khach_quan + b.khach_quan, thieu: a.thieu + b.thieu, binh_thuong: a.binh_thuong + b.binh_thuong,
  da_ve: a.da_ve + b.da_ve, so_don: a.so_don + b.so_don,
});
const congTocDo = (a: TocDoRow, b: TocDoRow): TocDoRow => ({
  ...a, dat: a.dat + b.dat, khong_dat: a.khong_dat + b.khong_dat, dang_xu_ly: a.dang_xu_ly + b.dang_xu_ly, dat_lv: a.dat_lv + b.dat_lv,
  xet_lv: a.xet_lv + b.xet_lv, tong_gio: a.tong_gio + b.tong_gio, so_da_xuat: a.so_da_xuat + b.so_da_xuat,
});
function tongToanBo<T extends { mien: string; tuan: string }>(groups: { tong: T }[], cong: (a: T, b: T) => T): T | null {
  if (!groups.length) return null;
  return groups.slice(1).reduce((s, g) => cong(s, g.tong), { ...groups[0].tong, mien: "Tổng cộng", tuan: "" });
}

// ======================= Excel =======================
// Dinh dang (mau, vien, chu dam) can "xlsx-js-style" (ban fork SheetJS ghi duoc style) — SheetJS ban cong dong "xlsx" khong ghi style (v1.588).
// Mau theo bang token giao dien Apple (xanh #0071E3 = tieu de, xanh la = dat, do = khong dat, xam = dong tong).

type St = Record<string, unknown>;
type Cell = { t: "s" | "n"; v: string | number; f?: string; z?: string; s?: St } | null;
const s = (v: string | null | undefined): Cell => (v === null || v === undefined || v === "" ? null : { t: "s", v });
const n = (v: number | null | undefined, z?: string): Cell => (v === null || v === undefined ? null : { t: "n", v, ...(z ? { z } : {}) });
// O so trong ghi bang chuoi rong "" (de giu vien) -> cong thuc phai dung SUM() (bo qua chu), KHONG dung "A+B" / "A/B" truc tiep (loi v1.591: #VALUE!).
// Khong co mau so -> o ty le de TRONG (khong phai 0,00%).
const fPct = (f: string, v: number | null): Cell => (v === null ? { t: "s", v: "", f, z: "0.00%" } : { t: "n", v, f, z: "0.00%" });

const MAU = {
  xanh: "0071E3", xanhNhat: "E8F1FC", xanhChu: "0058B0",
  xamNhat: "F5F5F7", xamVua: "E8E8ED", vien: "C7C7CC", chu: "1D1D1F", chuPhu: "6E6E73",
  datNen: "E2F6E7", datChu: "1D8A3C", truotNen: "FFE7E5", truotChu: "D70015",
};
const FONT = "Calibri";
const VIEN = { style: "thin", color: { rgb: MAU.vien } };
const VIEN_DU = { top: VIEN, bottom: VIEN, left: VIEN, right: VIEN };
const ST = {
  tieuDe: { font: { name: FONT, sz: 14, bold: true, color: { rgb: MAU.xanhChu } } },
  nhan: { font: { name: FONT, sz: 10, bold: true, color: { rgb: MAU.chuPhu } } },
  giaTri: { font: { name: FONT, sz: 11, bold: true, color: { rgb: MAU.chu } } },
  ghiChu: { font: { name: FONT, sz: 10, italic: true, color: { rgb: MAU.chuPhu } } },
  nhomCot: { font: { name: FONT, sz: 10, bold: true, color: { rgb: MAU.xanhChu } }, fill: { fgColor: { rgb: MAU.xanhNhat } }, border: VIEN_DU, alignment: { vertical: "center" } },
  dauCot: { font: { name: FONT, sz: 10, bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: MAU.xanh } }, border: VIEN_DU, alignment: { horizontal: "center", vertical: "center", wrapText: true } },
  o: { font: { name: FONT, sz: 10, color: { rgb: MAU.chu } }, border: VIEN_DU, alignment: { vertical: "center" } },
  tongMien: { font: { name: FONT, sz: 10, bold: true, color: { rgb: MAU.chu } }, fill: { fgColor: { rgb: MAU.xamNhat } }, border: VIEN_DU },
  tongCong: { font: { name: FONT, sz: 10.5, bold: true, color: { rgb: MAU.chu } }, fill: { fgColor: { rgb: MAU.xamVua } }, border: VIEN_DU },
  dat: { font: { bold: true, color: { rgb: MAU.datChu } }, fill: { fgColor: { rgb: MAU.datNen } } },
  truot: { font: { bold: true, color: { rgb: MAU.truotChu } }, fill: { fgColor: { rgb: MAU.truotNen } } },
  hdMuc: { font: { name: FONT, sz: 11, bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: MAU.xanh } }, border: VIEN_DU },
  hdKhoa: { font: { name: FONT, sz: 10, bold: true, color: { rgb: MAU.chu } }, fill: { fgColor: { rgb: MAU.xamNhat } }, border: VIEN_DU, alignment: { vertical: "top", wrapText: true } },
  hdNoiDung: { font: { name: FONT, sz: 10, color: { rgb: MAU.chu } }, border: VIEN_DU, alignment: { vertical: "top", wrapText: true } },
} satisfies Record<string, St>;
/** Ban sao style cho TUNG o: xlsx-js-style ghi numFmt (tu cell.z) vao CHINH object style -> dung chung 1 object la dinh dang so lay sang o khac
 * (loi v1.590: SL hien "2.00", o tong hien "6200.0%"). */
const cs = (st: St): St => structuredClone(st);
/** Gop style: style sau ghi de font / fill cua style truoc (giu vien, can le). */
const gop = (...ds: St[]): St =>
  ds.reduce<St>((a, b) => ({
    ...a, ...b,
    font: { ...(a.font as St | undefined), ...(b.font as St | undefined) },
    fill: (b.fill as St | undefined) ?? (a.fill as St | undefined),
  }), {});

/** Ma su co gop: ma yeu cau su co CRM + ma Lada (co ca 2 thi noi " / "). */
const maSuCo = (r: Pick<DonRow, "ma_crm" | "ma_lada">) => [r.ma_crm, r.ma_lada].filter(Boolean).join(" / ");

const COT_DATA: { nhan: string; rong: number; lay: (r: DonRow) => Cell; mo_ta: string }[] = [
  { nhan: "ID", rong: 16, lay: (r) => s(r.id), mo_ta: "Mã đơn đặt linh kiện trên app (DDH-…). Mỗi dòng = 1 đơn (1 linh kiện)." },
  { nhan: "Mã sự cố (CRM / Lada)", rong: 34, lay: (r) => s(maSuCo(r)), mo_ta: "Gộp mã yêu cầu sự cố CRM và mã Lada nhập trên đơn; có cả hai thì ghi \"CRM / Lada\". Giá trị rác (\"Ko\", \"k\", \"0\", \".\", \"123456\", \"Dự phòng\"…) coi như không có mã." },
  { nhan: "Thời gian xử lý (giờ)", rong: 20, lay: (r) => n(r.gio_xu_ly, "#,##0.00"), mo_ta: "Giờ từ lúc tạo đơn → Kho xuất; đơn chưa xuất (tồn) tính đến giờ chốt. Giờ lịch, 24h/ngày." },
];

/** "YYYY-MM-DD HH:MM:SS" (gio VN) -> o ngay gio Excel that (loc / sap xep theo ngay duoc). */
function ngayExcel(v: string | null | undefined): Cell {
  if (!v) return null;
  const [y, mo, da] = v.slice(0, 10).split("-").map(Number);
  const [h, mi, se] = (v.slice(11, 19) || "00:00:00").split(":").map(Number);
  return { t: "n", v: (Date.UTC(y, mo - 1, da, h || 0, mi || 0, se || 0) - Date.UTC(1899, 11, 30)) / 86_400_000, z: "dd/mm/yyyy hh:mm" };
}

// Sheet "Đơn thiếu LK" (v1.591, chu he thong: "thêm 1 sheet danh sách đơn đang bị tính thiếu linh kiện") = dung cac don "Có đơn thiếu" (tu so ty le).
const COT_THIEU: { nhan: string; rong: number; lay: (r: DonRow) => Cell; mo_ta: string }[] = [
  { nhan: "ID", rong: 13, lay: (r) => s(r.id), mo_ta: "Mã đơn đặt linh kiện." },
  { nhan: "Miền", rong: 7, lay: (r) => s(r.mien), mo_ta: "MB / MN / Khác theo khu vực của đơn." },
  { nhan: "Khu vực", rong: 11, lay: (r) => s(r.khu_vuc), mo_ta: "Khu vực của đơn." },
  { nhan: "Nhóm", rong: 18, lay: (r) => s(r.nhom), mo_ta: "\"Tồn cuối kỳ\" (chưa Kho xuất tại giờ chốt) — đơn còn thiếu hàng gần như luôn là tồn." },
  { nhan: "Mã LK", rong: 13, lay: (r) => s(r.ma_lk), mo_ta: "Mã linh kiện." },
  { nhan: "Tên LK", rong: 36, lay: (r) => s(r.ten_lk), mo_ta: "Tên linh kiện lúc đặt." },
  { nhan: "SL xuất", rong: 8, lay: (r) => n(r.sl), mo_ta: "SL được cộng vào cột \"Có đơn thiếu\" ở sheet 1 (SL thực xuất, chưa có thì SL đề xuất)." },
  { nhan: "Loại đề xuất", rong: 20, lay: (r) => s(r.loai_de_xuat), mo_ta: "Loại đề xuất của đơn." },
  { nhan: "Người tạo", rong: 28, lay: (r) => s(r.nguoi_tao), mo_ta: "Người đặt đơn." },
  { nhan: "Ngày tạo", rong: 16, lay: (r) => ngayExcel(r.ngay_tao), mo_ta: "Lúc tạo đơn (giờ Việt Nam)." },
  { nhan: "Mã thiếu LK", rong: 12, lay: (r) => s(r.tlk_id), mo_ta: "Phiếu thiếu linh kiện mới nhất của đơn tạo trước giờ chốt." },
  { nhan: "Trạng thái thiếu LK (tại giờ chốt)", rong: 22, lay: (r) => s(r.tlk_trang_thai), mo_ta: "Trạng thái phiếu thiếu ở lần ghi nhận cuối trước giờ chốt (chưa tới \"Kho xác nhận hàng đã về\" / \"Đã kết thúc\")." },
  { nhan: "Lý do thiếu", rong: 22, lay: (r) => s(r.tlk_ly_do), mo_ta: "Lý do thiếu hàng ghi trên phiếu thiếu." },
  { nhan: "Trạng thái đơn hiện tại", rong: 18, lay: (r) => s(r.trang_thai_hien_tai), mo_ta: "Trạng thái đơn LÚC TÍNH báo cáo (tham khảo — đơn có thể đã về hàng sau giờ chốt)." },
  { nhan: "Mã sự cố (CRM / Lada)", rong: 22, lay: (r) => s(maSuCo(r)), mo_ta: "Mã CRM và mã Lada gộp." },
  { nhan: "Thời gian xử lý (giờ)", rong: 12, lay: (r) => n(r.gio_xu_ly, "#,##0.00"), mo_ta: "Giờ từ lúc tạo đơn đến giờ chốt (đơn chưa xuất)." },
];

async function taiExcel(data: KpiThang) {
  const XLSX = await import("xlsx-js-style");
  const wb = XLSX.utils.book_new();
  const ma = `Y${data.thang.slice(2, 4)}${data.thang.slice(5, 7)}`;
  const mt = data.muc_tieu;

  // ---------- Sheet 1: KPIs KHO (bo cuc file mau) ----------
  const aoa: Cell[][] = [];
  const dat = (r: number, c: number, v: Cell, st?: St) => {
    while (aoa.length <= r) aoa.push([]);
    const o = v ?? { t: "s" as const, v: "" };
    aoa[r][c] = st ? { ...o, s: cs(st) } : o;
  };
  dat(0, 0, s(`BÁO CÁO KPIs KHO THÁNG ${nhanThang(data.thang)}`), ST.tieuDe);
  dat(1, 0, s("Tháng"), ST.nhan); dat(1, 1, s(ma), ST.giaTri);
  dat(1, 3, s("Chốt số liệu đến"), ST.nhan); dat(1, 4, s(`${gioNgay(data.chot_den)} (không bao gồm)`), ST.giaTri);
  dat(1, 12, s("Báo cáo tạo lúc"), ST.nhan); dat(1, 14, s(`${gioNgay(data.tao_luc)} · ${data.nguoi_tao}`), ST.giaTri);
  dat(2, 0, s("ĐƠN B2B, ĐƠN KH LẺ và lý do \"Do nhà máy hết hàng\" (khách quan) không tính vào tỷ lệ thiếu hàng"), ST.ghiChu);

  const R_NHOM = 4, R_DAU = 5;
  for (let c = 0; c <= 10; c++) dat(R_NHOM, c, null, ST.nhomCot);
  for (let c = 12; c <= 20; c++) dat(R_NHOM, c, null, ST.nhomCot);
  dat(R_NHOM, 0, s("1. TỶ LỆ THIẾU HÀNG — Sum of SL xuất"), ST.nhomCot);
  dat(R_NHOM, 6, s("* Tỷ lệ = Có đơn thiếu /(có đơn thiếu + bình thường + Đã về hàng)"), ST.nhomCot);
  dat(R_NHOM, 12, s(`2. TỐC ĐỘ KHO XỬ LÝ — Count of PXK (đạt ≤ ${mt.toc_do_gio}h)`), ST.nhomCot);
  ["Miền", "Tuần", "B2B", "KH lẻ", "Khách quan", "Có đơn thiếu", "Bình thường", "Có đơn thiếu-Đã về hàng", "Tỷ lệ thiếu hàng", "MỤC TIÊU MB", "MỤC TIÊU MN"]
    .forEach((h, i) => dat(R_DAU, i, s(h), ST.dauCot));
  ["Miền", "Tuần", "FALSE (Không đạt)", "TRUE (Đạt)", "Đang xử lý", "Tổng", "Tỷ lệ tốc độ xử lý", `Tỷ lệ ≤${mt.toc_do_gio_lv}h làm việc`, "TB giờ Kho xử lý"]
    .forEach((h, i) => dat(R_DAU, 12 + i, s(h), ST.dauCot));

  type Kieu = "dong" | "tongMien" | "tongCong";
  const nen = (k: Kieu) => (k === "dong" ? ST.o : k === "tongMien" ? ST.tongMien : ST.tongCong);

  let r = R_DAU + 1;
  const dongThieu = (row: ThieuRow, nhanMien: string, tuan: string, mien: string, k: Kieu) => {
    const x = r + 1; // so dong Excel
    const b = nen(k);
    const tl = tyLeThieu(row);
    const mtMien = data.muc_tieu.thieu[mien] ?? null;
    const stTl = tl === null || mtMien === null ? b : gop(b, tl <= mtMien ? ST.dat : ST.truot);
    dat(r, 0, s(nhanMien), b); dat(r, 1, s(tuan), b);
    dat(r, 2, n(row.b2b || null), b); dat(r, 3, n(row.kh_le || null), b); dat(r, 4, n(row.khach_quan || null), b);
    dat(r, 5, n(row.thieu || null), b); dat(r, 6, n(row.binh_thuong || null), b); dat(r, 7, n(row.da_ve || null), b);
    dat(r, 8, fPct(`IF(SUM(F${x}:H${x})=0,"",SUM(F${x})/SUM(F${x}:H${x}))`, tl), stTl);
    dat(r, 9, n(mt.thieu.MB ?? null, "0.0%"), b); dat(r, 10, n(mt.thieu.MN ?? null, "0.0%"), b);
    r++;
  };
  const thieu = nhomTheoMien(data.thieu_hang, congThieu);
  for (const g of thieu) {
    for (const row of g.rows) dongThieu(row, g.mien, row.tuan, g.mien, "dong");
    dongThieu(g.tong, `${g.mien} Total`, "", g.mien, "tongMien");
  }
  const tongThieu = tongToanBo(thieu, congThieu);
  if (tongThieu) dongThieu(tongThieu, "Tổng cộng", "", "", "tongCong");

  let r2 = R_DAU + 1;
  const dongTocDo = (row: TocDoRow, nhanMien: string, tuan: string, k: Kieu) => {
    const x = r2 + 1;
    const b = nen(k);
    dat(r2, 12, s(nhanMien), b); dat(r2, 13, s(tuan), b);
    dat(r2, 14, n(row.khong_dat || null), row.khong_dat ? gop(b, { font: { color: { rgb: MAU.truotChu } } }) : b);
    dat(r2, 15, n(row.dat || null), b); dat(r2, 16, n(row.dang_xu_ly || null), b);
    dat(r2, 17, { t: "n", v: row.dat + row.khong_dat, f: `SUM(O${x}:P${x})` }, b);
    dat(r2, 18, fPct(`IF(SUM(R${x})=0,"",SUM(P${x})/SUM(R${x}))`, tyLeTocDo(row)), gop(b, { font: { bold: true } }));
    dat(r2, 19, n(tyLeTocDoLv(row), "0.00%"), b);
    dat(r2, 20, n(tbGio(row) === null ? null : Math.round(tbGio(row)! * 100) / 100, "0.00"), b);
    r2++;
  };
  const tocDo = nhomTheoMien(data.toc_do_kho, congTocDo);
  for (const g of tocDo) {
    for (const row of g.rows) dongTocDo(row, g.mien, row.tuan, "dong");
    dongTocDo(g.tong, `${g.mien} Total`, "", "tongMien");
  }
  const tongTocDo = tongToanBo(tocDo, congTocDo);
  if (tongTocDo) dongTocDo(tongTocDo, "Tổng cộng", "", "tongCong");

  const ws1 = XLSX.utils.aoa_to_sheet(aoa as unknown as unknown[][]);
  ws1["!cols"] = [12, 8, 9, 9, 11, 12, 12, 16, 13, 12, 12, 3, 12, 8, 13, 11, 11, 9, 14, 14, 13].map((w) => ({ wch: w }));
  ws1["!rows"] = [{ hpt: 24 }, { hpt: 18 }, { hpt: 16 }, { hpt: 8 }, { hpt: 20 }, { hpt: 32 }];
  ws1["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 10 } },
    { s: { r: R_NHOM, c: 0 }, e: { r: R_NHOM, c: 5 } },
    { s: { r: R_NHOM, c: 6 }, e: { r: R_NHOM, c: 10 } },
    { s: { r: R_NHOM, c: 12 }, e: { r: R_NHOM, c: 20 } },
  ];
  XLSX.utils.book_append_sheet(wb, ws1, "1. KPIs KHO");

  // ---------- Sheet 2: Data chi tiết — chi don co ma su co (CRM / Lada) ----------
  const donCoMa = data.don.filter((d) => d.ma_crm || d.ma_lada);
  const rows: Cell[][] = [
    COT_DATA.map((c) => ({ ...s(c.nhan)!, s: cs(ST.dauCot) })),
    ...donCoMa.map((dn) => COT_DATA.map((c) => ({ ...(c.lay(dn) ?? { t: "s" as const, v: "" }), s: cs(ST.o) }))),
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(rows as unknown as unknown[][]);
  ws2["!cols"] = COT_DATA.map((c) => ({ wch: c.rong }));
  ws2["!rows"] = [{ hpt: 22 }];
  ws2["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rows.length - 1, 1), c: COT_DATA.length - 1 } }) };
  XLSX.utils.book_append_sheet(wb, ws2, "Data chi tiết");

  // ---------- Sheet 3: Đơn thiếu LK — cac don dang tinh "Có đơn thiếu" (MB, MN, Khac; SL lon truoc) ----------
  const thuTuMien = (m: string) => (m === "MB" ? 0 : m === "MN" ? 1 : 2);
  const donThieu = data.don
    .filter((d) => d.loai_thieu === "Có đơn thiếu")
    .sort((a, b) => thuTuMien(a.mien) - thuTuMien(b.mien) || b.sl - a.sl || a.ngay_tao.localeCompare(b.ngay_tao));
  const cotSl = COT_THIEU.findIndex((c) => c.nhan === "SL xuất");
  const rowsThieu: Cell[][] = [
    COT_THIEU.map((c) => ({ ...s(c.nhan)!, s: cs(ST.dauCot) })),
    ...donThieu.map((dn) => COT_THIEU.map((c) => ({ ...(c.lay(dn) ?? { t: "s" as const, v: "" }), s: cs(ST.o) }))),
  ];
  // Dong tong cuoi: SUBTOTAL(9) -> tu cong lai theo bo loc dang ap (loc 1 mien la ra dung SL thieu cua mien do o sheet 1).
  const chuSl = XLSX.utils.encode_col(cotSl);
  rowsThieu.push(COT_THIEU.map((_, i) =>
    i === 0 ? { t: "s" as const, v: `Tổng (${donThieu.length} đơn)`, s: cs(ST.tongCong) }
    : i === cotSl ? { t: "n" as const, v: donThieu.reduce((t, d) => t + d.sl, 0), f: `SUBTOTAL(9,${chuSl}2:${chuSl}${donThieu.length + 1})`, s: cs(ST.tongCong) }
    : { t: "s" as const, v: "", s: cs(ST.tongCong) }));
  const ws3t = XLSX.utils.aoa_to_sheet(rowsThieu as unknown as unknown[][]);
  ws3t["!cols"] = COT_THIEU.map((c) => ({ wch: c.rong }));
  ws3t["!rows"] = [{ hpt: 30 }];
  ws3t["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(donThieu.length, 1), c: COT_THIEU.length - 1 } }) };
  XLSX.utils.book_append_sheet(wb, ws3t, "Đơn thiếu LK");

  // ---------- Sheet 4: Hướng dẫn ----------
  type DongHd = [string, string | number] | [string];
  const hd: DongHd[] = [
    ["THÔNG TIN BẢN BÁO CÁO"],
    ["Tháng báo cáo", nhanThang(data.thang)],
    ["Số liệu chốt đến", `${gioNgay(data.chot_den)} (không bao gồm mốc này)`],
    ["Báo cáo tạo lúc", `${gioNgay(data.tao_luc)} — bởi ${data.nguoi_tao}`],
    ["Số đơn tính KPI", data.don.length],
    ["Số đơn có mã sự cố (sheet Data chi tiết)", donCoMa.length],
    ["Số đơn đang tính thiếu LK (sheet Đơn thiếu LK)", donThieu.length],
    ["Số phiếu xuất kho xét tốc độ", data.so_phieu],
    ["MỐC CHỐT & CÁCH LƯU"],
    ["Mốc chốt", "Tải tháng ĐANG CHẠY: tính đến 00:00 ngày bấm tải (tức hết ngày hôm trước). Tải tháng ĐÃ QUA: tính đến 24:00 ngày cuối tháng."],
    ["Bản chụp", "Lần đầu có người mở / tải tháng nào thì hệ thống tính và LƯU lại. Các lần sau trả đúng bản đã lưu, KHÔNG tự tính lại. Chỉ khi có người bấm \"Tính lại\" mới tính lại theo mốc chốt mới (giờ tạo báo cáo cũng đổi theo)."],
    ["Trạng thái tại giờ chốt", "Mọi phân loại (đã xuất / tồn / đã về hàng / đã hủy) dựng lại TẠI giờ chốt từ nhật ký hệ thống, không lấy trạng thái lúc bấm tính. Vì vậy tính lại tháng cũ ra cùng kết quả, trừ khi dữ liệu gốc bị sửa."],
    ["PHẠM VI DỮ LIỆU"],
    ["Kho xuất trong tháng", "Đơn / phiếu được Kho xuất từ 00:00 ngày 1 của tháng đến trước giờ chốt (dù đơn tạo từ tháng trước)."],
    ["Tồn cuối kỳ", "Đơn đã tạo trước giờ chốt, chưa hủy / từ chối trước giờ chốt, chưa được Kho xuất trước giờ chốt. Ví dụ: đơn tạo 30/11, Kho xuất 01/12 → tính là tồn của tháng 11 (và là đơn xuất của tháng 12)."],
    ["Phiếu tính tốc độ", "PXK đã được Kế toán chốt trước giờ chốt và: Kho xuất trong tháng, hoặc vẫn chưa xuất tại giờ chốt (bỏ phiếu Kế toán hủy trước giờ chốt)."],
    ["KPI 1 — TỶ LỆ THIẾU HÀNG (bảng trái sheet 1)"],
    ["Đơn vị đếm", "Cộng SL xuất (SL thực xuất, chưa có thì SL đề xuất) của đơn mua + công nợ. Đơn trả hàng không xét."],
    ["Bình thường", "Đơn (không phải B2B / KH lẻ) không có phiếu thiếu linh kiện tạo trước giờ chốt."],
    ["B2B", "Đơn linh kiện nhóm b2b (dù thiếu hay không) — KHÔNG tính vào tỷ lệ (không có trong kế hoạch)."],
    ["KH lẻ", "Đơn có người nhận là khách lẻ / tài khoản nhóm KH lẻ (đơn bán ngoài, đơn kế hoạch cho doanh nghiệp…), dù thiếu hay không — KHÔNG tính vào tỷ lệ."],
    ["Khách quan", "Đơn có phiếu thiếu, lý do \"Do nhà máy hết hàng\" — KHÔNG tính vào tỷ lệ."],
    ["Có đơn thiếu-Đã về hàng", "Đơn có phiếu thiếu nhưng tại giờ chốt hàng đã về: đơn đã được Kho xuất, HOẶC phiếu thiếu đã \"Kho xác nhận hàng đã về\" / \"Đã kết thúc\", HOẶC có ngày hàng về thực tế, HOẶC đơn đã vào phiếu xuất kho."],
    ["Có đơn thiếu", "Đơn có phiếu thiếu và tại giờ chốt hàng vẫn chưa về (thường là đơn tồn cuối kỳ)."],
    ["Tỷ lệ thiếu hàng", `= Có đơn thiếu ÷ (Có đơn thiếu + Bình thường + Có đơn thiếu-Đã về hàng). Đạt khi ≤ mục tiêu: MB ${pct(mt.thieu.MB)}, MN ${pct(mt.thieu.MN)}. Ô tô xanh = đạt, đỏ = chưa đạt.`],
    ["Tuần", "Tuần của ngày Kho xuất (WEEKNUM Excel, tuần bắt đầu Chủ nhật). Đơn tồn nằm ở dòng \"Tồn\". Dòng \"<Miền> Total\" (nền xám) = cả tháng của miền; \"Tổng cộng\" = toàn quốc."],
    ["KPI 2 — TỐC ĐỘ KHO XỬ LÝ (bảng phải sheet 1)"],
    ["Cách đo", "Giờ từ lúc Kế toán chốt PXK → Kho xuất lần đầu (Đang gửi KTV / Hàng trừ kho / Kho đã kết thúc / Kho đã nhận hàng trả). Phiếu chưa xuất tính đến giờ chốt. Giờ lịch, 24h/ngày."],
    ["TRUE (Đạt)", `Đã xuất và ≤ ${mt.toc_do_gio} giờ.`],
    ["FALSE (Không đạt)", `Quá ${mt.toc_do_gio} giờ (đã xuất muộn, hoặc chưa xuất mà đã quá ${mt.toc_do_gio} giờ tại giờ chốt).`],
    ["Đang xử lý", `Chưa xuất tại giờ chốt nhưng chưa quá ${mt.toc_do_gio} giờ — không tính vào tỷ lệ.`],
    ["Tỷ lệ tốc độ xử lý", "= TRUE ÷ (TRUE + FALSE)."],
    [`Tỷ lệ ≤${mt.toc_do_gio_lv}h làm việc`, `Tham khảo theo luật SLA hệ thống: ≤ ${mt.toc_do_gio_lv} giờ làm việc (trừ giờ nghỉ, ngày nghỉ).`],
    ["TB giờ Kho xử lý", "Trung bình giờ của các phiếu đã xuất."],
    ["Tuần", "Tuần của ngày Kho xuất; phiếu chưa xuất nằm ở dòng \"Tồn\"."],
    ["Khác file Excel cũ", "File \"BC mua hang\" cũ tính (chốt − xuất) nên gần như phiếu nào cũng \"TRUE\"; báo cáo này tính đúng chiều (xuất − chốt)."],
    ["SHEET \"Data chi tiết\""],
    ["Phạm vi", "Chỉ các đơn trong phạm vi báo cáo có mã sự cố (CRM hoặc Lada)."],
    ...COT_DATA.map((c): DongHd => [c.nhan, c.mo_ta]),
    ["SHEET \"Đơn thiếu LK\""],
    ["Phạm vi", "Đúng các đơn đang được tính là \"Có đơn thiếu\" ở sheet 1 (tử số tỷ lệ thiếu hàng): đơn mua / công nợ, không phải B2B / KH lẻ / khách quan, có phiếu thiếu tạo trước giờ chốt và tại giờ chốt hàng chưa về. Xếp MB → MN → Khác, SL lớn trước. Dòng Tổng cộng theo bộ lọc đang áp."],
    ...COT_THIEU.map((c): DongHd => [c.nhan, c.mo_ta]),
  ];
  const hdAoa: Cell[][] = [[{ ...s(`HƯỚNG DẪN — BÁO CÁO KPIs KHO THÁNG ${nhanThang(data.thang)}`)!, s: cs(ST.tieuDe) }], []];
  const hdMerges: { s: { r: number; c: number }; e: { r: number; c: number } }[] = [];
  for (const dong of hd) {
    if (dong.length === 1) {
      hdMerges.push({ s: { r: hdAoa.length, c: 0 }, e: { r: hdAoa.length, c: 1 } });
      hdAoa.push([{ ...s(dong[0])!, s: cs(ST.hdMuc) }, { t: "s", v: "", s: cs(ST.hdMuc) }]);
    } else {
      hdAoa.push([{ ...s(dong[0])!, s: cs(ST.hdKhoa) }, { ...(typeof dong[1] === "number" ? n(dong[1])! : s(dong[1])!), s: cs(ST.hdNoiDung) }]);
    }
  }
  const ws3 = XLSX.utils.aoa_to_sheet(hdAoa as unknown as unknown[][]);
  ws3["!cols"] = [{ wch: 34 }, { wch: 110 }];
  ws3["!merges"] = hdMerges;
  XLSX.utils.book_append_sheet(wb, ws3, "Hướng dẫn");

  XLSX.writeFile(wb, `BC_KPIs_thang_${data.thang}_chot_${data.chot_den.slice(0, 10)}.xlsx`);
}

// ======================= Giao dien =======================

function KpiTile({ label, value, sub, dat }: { label: string; value: string; sub: string; dat: boolean | null }) {
  const mau = dat === null ? "var(--ink-700)" : dat ? "var(--color-success-strong)" : "var(--color-danger-strong)";
  return (
    <Card className="p-3">
      <div className="text-xs text-[var(--ink-500)]">{label}</div>
      <div className="font-display text-xl font-bold tabular-nums" style={{ color: mau }}>{value}</div>
      <div className="text-xs text-[var(--ink-500)]">{sub}</div>
    </Card>
  );
}

function BangThieu({ data }: { data: KpiThang }) {
  const groups = nhomTheoMien(data.thieu_hang, congThieu);
  const tong = tongToanBo(groups, congThieu);
  const Dong = ({ r, mien, nhan, dam }: { r: ThieuRow; mien: string; nhan: string; dam?: boolean }) => {
    const tl = tyLeThieu(r);
    const mt = data.muc_tieu.thieu[mien] ?? null;
    const dat = tl === null || mt === null ? null : tl <= mt;
    return (
      <tr className={dam ? "font-semibold bg-[var(--color-surface-soft)]" : ""}>
        <td>{nhan}</td>
        <td>{dam ? "" : r.tuan}</td>
        <td className="text-right tabular-nums">{r.b2b || ""}</td>
        <td className="text-right tabular-nums">{r.kh_le || ""}</td>
        <td className="text-right tabular-nums">{r.khach_quan || ""}</td>
        <td className="text-right tabular-nums">{r.thieu || ""}</td>
        <td className="text-right tabular-nums">{r.binh_thuong || ""}</td>
        <td className="text-right tabular-nums">{r.da_ve || ""}</td>
        <td className="text-right tabular-nums" style={{ color: dat === null ? undefined : dat ? "var(--color-success-strong)" : "var(--color-danger-strong)" }}>{pct(tl)}</td>
        <td className="text-right tabular-nums">{mt === null ? "—" : pct(mt)}</td>
      </tr>
    );
  };
  return (
    <Card className="p-3 space-y-2">
      <div className="font-semibold text-sm">1. Tỷ lệ thiếu hàng (Sum SL xuất)</div>
      <div className="text-xs text-[var(--ink-500)]">
        Tỷ lệ = Có đơn thiếu ÷ (Có đơn thiếu + Bình thường + Đã về hàng), trạng thái tại giờ chốt. Đơn B2B, đơn KH lẻ và lý do "Do nhà máy hết hàng" không tính. Tuần = tuần Kho xuất; "Tồn" = đơn chưa xuất tại giờ chốt.
      </div>
      <div className="overflow-x-auto">
        <table className="tbl w-full text-sm">
          <thead>
            <tr><th>Miền</th><th>Tuần</th><th className="text-right">B2B</th><th className="text-right">KH lẻ</th><th className="text-right">Khách quan</th><th className="text-right">Có đơn thiếu</th><th className="text-right">Bình thường</th><th className="text-right">Đã về hàng</th><th className="text-right">Tỷ lệ thiếu</th><th className="text-right">Mục tiêu</th></tr>
          </thead>
          <tbody>
            {groups.map((g) => [
              ...g.rows.map((r) => <Dong key={g.mien + r.tuan} r={r} mien={g.mien} nhan={g.mien} />),
              <Dong key={g.mien + "tong"} r={g.tong} mien={g.mien} nhan={`${g.mien} Total`} dam />,
            ])}
            {tong && <Dong r={tong} mien="" nhan="Tổng cộng" dam />}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function BangTocDo({ data }: { data: KpiThang }) {
  const groups = nhomTheoMien(data.toc_do_kho, congTocDo);
  const tong = tongToanBo(groups, congTocDo);
  const Dong = ({ r, nhan, dam }: { r: TocDoRow; nhan: string; dam?: boolean }) => (
    <tr className={dam ? "font-semibold bg-[var(--color-surface-soft)]" : ""}>
      <td>{nhan}</td>
      <td>{dam ? "" : r.tuan}</td>
      <td className="text-right tabular-nums">{r.khong_dat || ""}</td>
      <td className="text-right tabular-nums">{r.dat || ""}</td>
      <td className="text-right tabular-nums">{r.dang_xu_ly || ""}</td>
      <td className="text-right tabular-nums">{r.dat + r.khong_dat}</td>
      <td className="text-right tabular-nums font-semibold">{pct(tyLeTocDo(r))}</td>
      <td className="text-right tabular-nums">{pct(tyLeTocDoLv(r))}</td>
      <td className="text-right tabular-nums">{tbGio(r) === null ? "—" : tbGio(r)!.toFixed(1)}</td>
    </tr>
  );
  return (
    <Card className="p-3 space-y-2">
      <div className="font-semibold text-sm">2. Tốc độ Kho xử lý phiếu xuất (Count PXK)</div>
      <div className="text-xs text-[var(--ink-500)]">
        Giờ từ Kế toán chốt PXK → Kho xuất (chưa xuất: tính đến giờ chốt). Đạt ≤ {data.muc_tieu.toc_do_gio} giờ; chưa xuất và chưa quá hạn = "Đang xử lý" (không tính tỷ lệ).
      </div>
      <div className="overflow-x-auto">
        <table className="tbl w-full text-sm">
          <thead>
            <tr><th>Miền</th><th>Tuần</th><th className="text-right">Không đạt</th><th className="text-right">Đạt</th><th className="text-right">Đang xử lý</th><th className="text-right">Tổng</th><th className="text-right">Tỷ lệ ≤{data.muc_tieu.toc_do_gio}h</th><th className="text-right">≤{data.muc_tieu.toc_do_gio_lv}h làm việc</th><th className="text-right">TB giờ</th></tr>
          </thead>
          <tbody>
            {groups.map((g) => [...g.rows.map((r) => <Dong key={g.mien + r.tuan} r={r} nhan={g.mien} />), <Dong key={g.mien + "tong"} r={g.tong} nhan={`${g.mien} Total`} dam />])}
            {tong && <Dong r={tong} nhan="Tổng cộng" dam />}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

type CotSapXep = "thang" | "chot_den" | "tao_luc" | "so_don";

function DanhSachBanChup({ items, thangHienTai, onChon }: { items: BanChup[]; thangHienTai: string; onChon: (t: string) => void }) {
  // v1.604: loc + sap xep kieu Excel tren MOI tieu de (thay sap xep 4 cot cu) - mac dinh thang moi nhat len dau.
  const macDinh = useMemo(() => [...items].sort((a, b) => b.thang.localeCompare(a.thang)), [items]);
  const locBc = useLocClient(macDinh, [
    { k: "thang", l: "Tháng", v: (b) => b.thang },
    { k: "chot_den", l: "Chốt số liệu đến", v: (b) => b.chot_den },
    { k: "tao_luc", l: "Tạo lúc", v: (b) => b.tao_luc },
    { k: "nguoi_tao", l: "Người tạo", v: (b) => b.nguoi_tao },
    { k: "so_don", l: "Số đơn", v: (b) => b.tom_tat.so_don, so: true },
    { k: "co_ma", l: "Có mã sự cố", v: (b) => b.tom_tat.so_don_co_ma, so: true },
    { k: "so_pxk", l: "Số PXK", v: (b) => b.tom_tat.so_phieu, so: true },
  ]);
  const ds = locBc.dong;
  const Th = ({ cot, children, phai }: { cot: CotSapXep | "nguoi_tao" | "co_ma" | "so_pxk"; children: string; phai?: boolean }) => (
    <th className={phai ? "text-right" : ""}>
      {children}
      {locBc.nut(cot)}
    </th>
  );
  return (
    <Card className="p-3 space-y-2">
      <div className="font-semibold text-sm">Các tháng đã có bản chụp</div>
      {locBc.thanh}
      <div className="overflow-x-auto">
        <table className="tbl w-full text-sm">
          <thead>
            <tr>
              <Th cot="thang">Tháng</Th><Th cot="chot_den">Chốt số liệu đến</Th><Th cot="tao_luc">Tạo lúc</Th><Th cot="nguoi_tao">Người tạo</Th>
              <Th cot="so_don" phai>Số đơn</Th><Th cot="co_ma" phai>Có mã sự cố</Th><Th cot="so_pxk" phai>Số PXK</Th>
              <th className="text-right">Thiếu MB</th><th className="text-right">Thiếu MN</th><th className="text-right">Tốc độ MB</th><th className="text-right">Tốc độ MN</th><th />
            </tr>
          </thead>
          <tbody>
            {ds.map((b) => (
              <tr key={b.thang}>
                <td className="font-semibold">{nhanThang(b.thang)}</td>
                <td>
                  {gioNgay(b.chot_den)}
                  {chotThieu(b.thang, b.chot_den, thangHienTai) && <span className="ml-1.5 text-xs text-[var(--color-warning-strong)]">· chốt giữa tháng</span>}
                </td>
                <td>{gioNgay(b.tao_luc)}</td>
                <td>{b.nguoi_tao}</td>
                <td className="text-right tabular-nums">{b.tom_tat.so_don}</td>
                <td className="text-right tabular-nums">{b.tom_tat.so_don_co_ma}</td>
                <td className="text-right tabular-nums">{b.tom_tat.so_phieu}</td>
                <td className="text-right tabular-nums">{pct(b.tom_tat.ty_le_thieu.MB)}</td>
                <td className="text-right tabular-nums">{pct(b.tom_tat.ty_le_thieu.MN)}</td>
                <td className="text-right tabular-nums">{pct(b.tom_tat.toc_do_kho.MB)}</td>
                <td className="text-right tabular-nums">{pct(b.tom_tat.toc_do_kho.MN)}</td>
                <td><button className="text-[var(--color-primary)] font-semibold text-xs" onClick={() => onChon(b.thang)}>Xem ›</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function BcKpisThangModule() {
  const addToast = useToast();
  const qc = useQueryClient();
  const thangHienTai = thangHienTaiVN();
  const [thang, setThang] = useState(thangHienTai);
  const [data, setData] = useState<KpiThang | null>(null);
  const [dangXuat, setDangXuat] = useState(false);

  const danhSach = useQuery({
    queryKey: ["bc-kpi-thang", "danh-sach"],
    queryFn: () => api.get<{ thang_hien_tai: string; items: BanChup[] }>("/bc-kpi-thang/danh-sach"),
  });
  const loi = (err: unknown) => addToast("Lỗi: " + (err instanceof Error ? err.message : String(err)));
  const xem = useMutation({
    mutationFn: (t: string) => api.get<KpiThang>(`/bc-kpi-thang${buildQuery({ thang: t })}`),
    onSuccess: (d) => {
      setData(d);
      if (d.moi_tinh) {
        addToast(`Đã tính và lưu bản chụp tháng ${nhanThang(d.thang)}`);
        void qc.invalidateQueries({ queryKey: ["bc-kpi-thang", "danh-sach"] });
      }
    },
    onError: loi,
  });
  const tinhLai = useMutation({
    mutationFn: (t: string) => api.post<KpiThang>("/bc-kpi-thang/tinh-lai", { thang: t }),
    onSuccess: (d) => {
      setData(d);
      addToast(`Đã tính lại tháng ${nhanThang(d.thang)} — chốt đến ${gioNgay(d.chot_den)}`);
      void qc.invalidateQueries({ queryKey: ["bc-kpi-thang", "danh-sach"] });
    },
    onError: loi,
  });

  async function xuatExcel(d: KpiThang) {
    setDangXuat(true);
    try {
      await taiExcel(d);
    } catch (err) {
      loi(err);
    } finally {
      setDangXuat(false);
    }
  }

  const xemThang = (t: string) => {
    setThang(t);
    xem.mutate(t);
  };
  const daCo = danhSach.data?.items.find((b) => b.thang === thang);
  const banDangXem = data && data.thang === thang ? data : null;
  const canhBaoChot = banDangXem && chotThieu(banDangXem.thang, banDangXem.chot_den, thangHienTai);
  const dangChay = xem.isPending || tinhLai.isPending;

  const thieuG = banDangXem ? nhomTheoMien(banDangXem.thieu_hang, congThieu).filter((g) => g.mien !== "Khác") : [];
  const tocDoG = banDangXem ? nhomTheoMien(banDangXem.toc_do_kho, congTocDo).filter((g) => g.mien !== "Khác") : [];
  const soCoMa = banDangXem ? banDangXem.don.filter((x) => x.ma_crm || x.ma_lada).length : 0;

  return (
    <div className="anim-in space-y-3">
      <Card className="p-3 flex items-end gap-3 flex-wrap">
        {/* Giao dien moi (v1.604): thang + tai Excel -> thanh tren; Mo / Tao bao cao + Tinh lai -> thanh day. */}
        <LenTren>
        <div>
          <div className="text-xs font-semibold text-[var(--ink-400)] uppercase tracking-wide mb-1 gdm-an-moi-tren">Tháng báo cáo</div>
          <input type="month" value={thang} max={thangHienTai} onChange={(e) => setThang(e.target.value)} className="focus-ring border border-[var(--line)] rounded-lg px-2.5 py-1.5 text-sm" />
        </div>
        <Btn size="sm" variant="ghost" onClick={() => banDangXem && void xuatExcel(banDangXem)} loading={dangXuat} disabled={!banDangXem}>⬇ Tải Excel</Btn>
        </LenTren>
        <LenDay chinh>
        <Btn size="sm" onClick={() => xem.mutate(thang)} loading={xem.isPending} disabled={!thang || thang > thangHienTai || tinhLai.isPending}>
          {daCo ? "Mở báo cáo" : "Tạo báo cáo"}
        </Btn>
        </LenDay>
        <LenDay>
        <Btn
          size="sm"
          variant="danger"
          loading={tinhLai.isPending}
          disabled={!daCo || dangChay}
          title="Tính lại theo mốc chốt mới và ghi đè bản chụp đang lưu"
          onClick={async () => {
            const moc = thang === thangHienTai ? "00:00 hôm nay" : "24:00 ngày cuối tháng";
            if (await xacNhan(`Tính lại BC KPIs tháng ${nhanThang(thang)}?\nSố liệu sẽ chốt đến ${moc} và ghi đè bản chụp đang lưu (tạo lúc ${daCo ? gioNgay(daCo.tao_luc) : ""}).`)) tinhLai.mutate(thang);
          }}
        >
          ↻ Tính lại
        </Btn>
        </LenDay>
        <span className="text-xs text-[var(--ink-500)] pb-1.5">
          {daCo
            ? `Đã có bản chụp · chốt đến ${gioNgay(daCo.chot_den)} · tạo lúc ${gioNgay(daCo.tao_luc)} bởi ${daCo.nguoi_tao}`
            : thang === thangHienTai
              ? "Chưa có bản chụp — bấm Tạo báo cáo: số liệu chốt đến 00:00 hôm nay."
              : "Chưa có bản chụp — bấm Tạo báo cáo: số liệu chốt đến 24:00 ngày cuối tháng."}
        </span>
      </Card>

      {dangChay && <div className="text-sm text-[var(--ink-500)] p-2">Đang tính số liệu… (vài giây)</div>}

      {banDangXem && (
        <>
          <Card className="p-3 text-sm flex flex-wrap gap-x-6 gap-y-1">
            <span>Tháng <b>{nhanThang(banDangXem.thang)}</b></span>
            <span>Chốt số liệu đến <b>{gioNgay(banDangXem.chot_den)}</b> <span className="text-[var(--ink-500)]">(không bao gồm)</span></span>
            <span>Báo cáo tạo lúc <b>{gioNgay(banDangXem.tao_luc)}</b> bởi {banDangXem.nguoi_tao}</span>
            <span>{banDangXem.don.length} đơn ({soCoMa} có mã sự cố) · {banDangXem.so_phieu} PXK</span>
          </Card>
          {canhBaoChot && (
            <div className="rounded-xl px-3 py-2 text-sm bg-[var(--color-warning-soft)] text-[var(--color-warning-strong)]">
              Bản chụp này chốt giữa tháng ({gioNgay(banDangXem.chot_den)}). Tháng đã kết thúc — bấm <b>Tính lại</b> để chốt đủ đến 24:00 ngày cuối tháng.
            </div>
          )}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {thieuG.map((g) => {
              const tl = tyLeThieu(g.tong);
              const mt = banDangXem.muc_tieu.thieu[g.mien] ?? null;
              return <KpiTile key={"t" + g.mien} label={`Tỷ lệ thiếu hàng ${g.mien}`} value={pct(tl)} sub={`Mục tiêu ≤ ${pct(mt)}`} dat={tl === null || mt === null ? null : tl <= mt} />;
            })}
            {tocDoG.map((g) => (
              <KpiTile key={"k" + g.mien} label={`Kho xuất ≤${banDangXem.muc_tieu.toc_do_gio}h ${g.mien}`} value={pct(tyLeTocDo(g.tong))} sub={`${g.tong.dat}/${g.tong.dat + g.tong.khong_dat} phiếu · ${g.tong.dang_xu_ly} đang xử lý`} dat={null} />
            ))}
          </div>
          <BangThieu data={banDangXem} />
          <BangTocDo data={banDangXem} />
        </>
      )}

      {!banDangXem && !dangChay && (
        <MoTa className="text-sm text-[var(--ink-500)] px-2">
          Chọn tháng rồi bấm <b>Mở báo cáo</b> / <b>Tạo báo cáo</b>. Lần đầu mở 1 tháng, hệ thống tính và lưu lại; các lần sau mở đúng bản đã lưu (không tự tính lại). Muốn cập nhật số thì bấm <b>Tính lại</b>.
        </MoTa>
      )}

      {danhSach.data && danhSach.data.items.length > 0 && <DanhSachBanChup items={danhSach.data.items} thangHienTai={thangHienTai} onChon={xemThang} />}
    </div>
  );
}
