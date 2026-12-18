import { gioLamViecGiua, parseGioVn } from "./gioLamViec";

// Ham / hang dung chung cho "BC KPIs tháng" (routes/bcKpiThang.ts). Tach tu routes/baoCaoKpi.ts (menu "BC KPIs" cu, v1.562) khi bo menu cu
// o v1.588 (chu he thong 03/12/2026: "BC KPIs và BC tháng KPIs là trùng nhau, bỏ BC KPIs cũ").

export const MUC_TIEU_THIEU: Record<string, number> = { MB: 0.015, MN: 0.02 };
export const MUC_TIEU_TOC_DO_GIO = 24;
export const MUC_TIEU_TOC_DO_GIO_LV = 8;

/** Tuan cua ngay theo KY THU 6 -> THU 5 (v1.638, chot 2026-12-18 - chu he thong "Đổi luôn" cot tuan BC KPIs thang theo ky bao cao tuan
 * "tính từ thú 6 tuần trước đến hết thứ 5"; truoc: WEEKNUM Excel, tuan bat dau Chu nhat). Nhan "wNN" = tuan ISO chua ngay THU 5 ket thuc ky
 * = tuan ISO cua (ngay + 3) - CUNG cach danh so bao cao Toc do xu ly (lib/slaMetrics.ts weekRange). */
export function tuanKpi(ngay: string): string {
  const [y, m, d] = ngay.slice(0, 10).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + 3));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); // thu 5 cung tuan ISO
  const dauNam = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return "w" + String(Math.ceil(((t.getTime() - dauNam.getTime()) / 86_400_000 + 1) / 7)).padStart(2, "0");
}

/** Khoa sap xep nhan "wNN" trong 1 thang: thang 12 co "w01" (ky giao nam) xep CUOI, thang 1 co "w52"/"w53" xep DAU. */
export function thuTuTuan(tuan: string, thang: string): number {
  const n = Number(tuan.slice(1));
  const t = Number(thang.slice(5, 7));
  return t === 12 && n <= 1 ? n + 100 : t === 1 && n >= 52 ? n - 100 : n;
}

export function mienCuaKhuVuc(kv: string | null): string {
  if (!kv) return "Khác";
  if (kv.includes("MB")) return "MB";
  if (kv.includes("MN")) return "MN";
  return "Khác";
}

export function gioGiua(tu: string | null, den: string | null): number | null {
  if (!tu || !den) return null;
  return Math.round(((parseGioVn(den).getTime() - parseGioVn(tu).getTime()) / 3_600_000) * 100) / 100;
}
export function gioLv(tu: string | null, den: string | null): number | null {
  if (!tu || !den) return null;
  return Math.round(gioLamViecGiua(parseGioVn(tu), parseGioVn(den)) * 100) / 100;
}

/** Ma nguoi dung go that (khong phai gia tri rac "Ko", "k", "0", "-", "không"...).  */
export function coMaThat(v: string | null): boolean {
  const s = (v ?? "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
  // + v1.587: so lap 1 chu so (1111), day 1234..., va chu thay cho ma ("Np", "Dự phòng", "Dự trù", "Công nợ", "Mua hàng") - gap that trong file BC thang 10.
  return (
    s.length > 0 &&
    !/^(k|ko|khong|kco|0|o|np|-+|\.+|x|n\/?a|none|chua co|du phong|du tru|cong no|mua hang)$/.test(s) &&
    !/^(\d)\1+$/.test(s) &&
    !/^12345?\d{0,2}$/.test(s)
  );
}

export function thangRange(thang: string): { tu: string; den: string } {
  const [y, m] = thang.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return { tu: `${thang}-01`, den: `${next}-01` };
}
