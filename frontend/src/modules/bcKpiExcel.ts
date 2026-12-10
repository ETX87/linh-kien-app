// Bo dinh dang Excel + ham hien thi dung chung cua "BC KPIs tháng" (tach tu BcKpisThangModule.tsx o v1.615 de tab "Năng suất theo vai trò" dung lai).
// Dinh dang (mau, vien, chu dam) can "xlsx-js-style" (ban fork SheetJS ghi duoc style). Mau theo token giao dien Apple.

export const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${(v * 100).toFixed(2)}%`);
/** "2026-12-01 00:00:00" -> "00:00 01/12/2026" */
export const gioNgay = (s: string) => `${s.slice(11, 16)} ${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
export const nhanThang = (t: string) => `${t.slice(5)}/${t.slice(0, 4)}`;

export type St = Record<string, unknown>;
export type Cell = { t: "s" | "n"; v: string | number; f?: string; z?: string; s?: St } | null;
export const s = (v: string | null | undefined): Cell => (v === null || v === undefined || v === "" ? null : { t: "s", v });
export const n = (v: number | null | undefined, z?: string): Cell => (v === null || v === undefined ? null : { t: "n", v, ...(z ? { z } : {}) });
// O so trong ghi bang chuoi rong "" (de giu vien) -> cong thuc phai dung SUM() (bo qua chu), KHONG dung "A+B" / "A/B" truc tiep (loi v1.591: #VALUE!).
// Khong co mau so -> o ty le de TRONG (khong phai 0,00%).
export const fPct = (f: string, v: number | null): Cell => (v === null ? { t: "s", v: "", f, z: "0.00%" } : { t: "n", v, f, z: "0.00%" });

export const MAU = {
  xanh: "0071E3", xanhNhat: "E8F1FC", xanhChu: "0058B0",
  xamNhat: "F5F5F7", xamVua: "E8E8ED", vien: "C7C7CC", chu: "1D1D1F", chuPhu: "6E6E73",
  datNen: "E2F6E7", datChu: "1D8A3C", truotNen: "FFE7E5", truotChu: "D70015",
};
export const FONT = "Calibri";
export const VIEN = { style: "thin", color: { rgb: MAU.vien } };
export const VIEN_DU = { top: VIEN, bottom: VIEN, left: VIEN, right: VIEN };
export const ST = {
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
export const cs = (st: St): St => structuredClone(st);
/** Gop style: style sau ghi de font / fill cua style truoc (giu vien, can le). */
export const gop = (...ds: St[]): St =>
  ds.reduce<St>((a, b) => ({
    ...a, ...b,
    font: { ...(a.font as St | undefined), ...(b.font as St | undefined) },
    fill: (b.fill as St | undefined) ?? (a.fill as St | undefined),
  }), {});

/** "YYYY-MM-DD HH:MM:SS" (gio VN) -> o ngay gio Excel that (loc / sap xep theo ngay duoc). */
export function ngayExcel(v: string | null | undefined): Cell {
  if (!v) return null;
  const [y, mo, da] = v.slice(0, 10).split("-").map(Number);
  const [h, mi, se] = (v.slice(11, 19) || "00:00:00").split(":").map(Number);
  return { t: "n", v: (Date.UTC(y, mo - 1, da, h || 0, mi || 0, se || 0) - Date.UTC(1899, 11, 30)) / 86_400_000, z: "dd/mm/yyyy hh:mm" };
}
