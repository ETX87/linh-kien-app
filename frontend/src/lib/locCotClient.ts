import type { LocCotGiaTri, LocCotState, SapXepCot } from "../components/ui/LocCot";
import { khopTim } from "./boDau";

// Loc cot kieu Excel PHIA CLIENT (them v1.601, man "Công nợ" -> Xem chi tiết): dung cho danh sach da tai HET ve may
// (khong phan trang server) - cung kieu state voi LocCot.tsx (useLocCot) nhung loc/sap xep/dem gia tri ngay tren mang.
// Danh sach phan trang server thi KHONG dung file nay (dung backend/src/lib/locCot.ts qua query cf/cs/cd).

export interface CotClient<R> {
  k: string;
  /** Gia tri de loc / sap xep (so cho cot kieu so). */
  v: (r: R) => string | number | null | undefined;
  so?: boolean;
}

const chuoi = (x: string | number | null | undefined) => (x == null ? "" : String(x));

function khopGiaTri(x: string | number | null | undefined, g: LocCotGiaTri): boolean {
  if (g.tu != null || g.den != null) {
    const n = typeof x === "number" ? x : Number(x ?? 0);
    if (!Number.isFinite(n)) return false;
    if (g.tu != null && n < g.tu) return false;
    if (g.den != null && n > g.den) return false;
    return true;
  }
  const co = g.v.includes(chuoi(x));
  return g.not ? !co : co;
}

/** Dong co khop moi bo loc cot (VA giua cac cot, HOAC giua cac gia tri trong 1 cot)? `boQua` = bo qua bo loc cua 1 cot. */
export function khopLocCot<R>(r: R, cots: CotClient<R>[], loc: LocCotState, boQua?: string): boolean {
  for (const [k, g] of Object.entries(loc)) {
    if (k === boQua) continue;
    const c = cots.find((x) => x.k === k);
    if (c && !khopGiaTri(c.v(r), g)) return false;
  }
  return true;
}

/** Loc theo o tim (khong dau / hoa thuong tren cac truong `timTrong`) + loc cot + sap xep. */
export function locVaSapXep<R>(
  rows: R[],
  cots: CotClient<R>[],
  loc: LocCotState,
  sapXep: SapXepCot,
  tim: string,
  timTrong: (r: R) => (string | null | undefined)[],
): R[] {
  const q = tim.trim();
  const ra = rows.filter((r) => (!q || timTrong(r).some((s) => khopTim(s, q))) && khopLocCot(r, cots, loc));
  const c = sapXep ? cots.find((x) => x.k === sapXep.cot) : undefined;
  if (!c || !sapXep) return ra;
  const huong = sapXep.dir === "asc" ? 1 : -1;
  return [...ra].sort((a, b) => {
    const x = c.v(a), y = c.v(b);
    if (c.so) return (Number(x ?? 0) - Number(y ?? 0)) * huong;
    return chuoi(x).localeCompare(chuoi(y), "vi", { numeric: true }) * huong;
  });
}

/** Gia tri + so dong cua 1 cot, tinh tren tap dong khop CAC bo loc khac (giong Excel) - cho LocCotCfg.giaTriClient. */
export function giaTriCotClient<R>(rows: R[], cots: CotClient<R>[], loc: LocCotState, cot: string): { v: string; n: number }[] {
  const c = cots.find((x) => x.k === cot);
  if (!c) return [];
  const dem = new Map<string, number>();
  for (const r of rows) {
    if (!khopLocCot(r, cots, loc, cot)) continue;
    const v = chuoi(c.v(r));
    dem.set(v, (dem.get(v) ?? 0) + 1);
  }
  return [...dem].map(([v, n]) => ({ v, n }));
}
