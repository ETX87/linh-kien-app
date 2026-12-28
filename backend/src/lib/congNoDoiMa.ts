import { computeCongNoChot, getMocTinhCongNo } from "./congNoKtv";
import { khongTinhCongNo, laTruCongNo } from "./pxkRecalculate";
import { canDoiChieuCongNo, nguCanhNhan } from "./tuDongDuyet";

// CONG NO CUA DON KHI SUA MA LK / SL / LOAI DE XUAT (sua loi 28/12/2026): truoc day `so_tien_cong_no` chi tinh luc tao don nen doi ma van giu so cua ma cu
// -> cong no tam tinh cua KTV sai cho toi lan import MISA sau. Dung chung cho PATCH /don-hang/:id, Kho doi LK tuong duong (applyThieuLkLog) va
// lib/doiMaDonDoiTra.ts. Chu he thong chot: vuot tran thi "Cảnh báo, vẫn cho lưu ... đơn vẫn ở phiếu" -> khong doi trang thai don.

/** Cung cong thuc luc tao don (danhGiaPhieu): null = don khong mang cong no (mua / TRỪ CÔNG NỢ / tra hang). */
export function tinhCongNoDon(loaiDon: string, loaiDeXuat: string | null, giaCongNo: number | null, soLuong: number): number | null {
  if (loaiDon !== "cong_no" || laTruCongNo(loaiDeXuat)) return null;
  return khongTinhCongNo(loaiDeXuat) ? 0 : (giaCongNo ?? 0) * soLuong;
}

export interface VuotTran { tran: number; sau: number; vuot: number }
export interface CongNoSauSua { cu: number | null; moi: number | null; vuotTran: VuotTran | null }

/** Cong no cua don sau khi sua + canh bao vuot tran (chi khi cong no don TANG; loai / LK / nguoi nhan khong xet tran luc tao don thi cung khong canh bao). */
export async function congNoSauSua(
  db: D1Database, donId: string, sau: { ma_lk: string; loai_don?: string; loai_de_xuat?: string | null; so_luong?: number },
): Promise<CongNoSauSua> {
  const d = await db.prepare(
    `SELECT loai_don, loai_de_xuat, COALESCE(so_luong_thuc_xuat, so_luong_de_xuat) AS sl, so_tien_cong_no, trang_thai_hien_tai AS tt, updated_at, nguoi_tao, nguoi_nhan_hang
     FROM dat_don_hang WHERE id = ?`,
  ).bind(donId).first<{
    loai_don: string; loai_de_xuat: string | null; sl: number; so_tien_cong_no: number | null; tt: string | null; updated_at: string | null; nguoi_tao: string; nguoi_nhan_hang: string | null;
  }>();
  const lk = await db.prepare("SELECT gia_tri_cong_no, nhom_lk FROM linh_kien WHERE ma_linh_kien = ?").bind(sau.ma_lk).first<{ gia_tri_cong_no: number | null; nhom_lk: string | null }>();
  const loaiDon = sau.loai_don ?? d?.loai_don ?? "";
  const lde = sau.loai_de_xuat !== undefined ? sau.loai_de_xuat : d?.loai_de_xuat ?? null;
  const cu = d?.so_tien_cong_no ?? null;
  const moi = tinhCongNoDon(loaiDon, lde, lk?.gia_tri_cong_no ?? null, sau.so_luong ?? d?.sl ?? 0);
  if (!d?.nguoi_nhan_hang || (moi ?? 0) <= (cu ?? 0) || !canDoiChieuCongNo(loaiDon, lde ?? "") || lk?.nhom_lk === "b2b") return { cu, moi, vuotTran: null };
  const ctx = await nguCanhNhan(db, d.nguoi_nhan_hang, d.nguoi_tao);
  if (ctx.laGs || ctx.khongTran || !ctx.maKtv) return { cu, moi, vuotTran: null };
  // Cong no chot dang gom chinh don nay (don cong no "TN da duyet" sau moc import) -> bo ra truoc khi cong so moi (cung cach lib/doiLoaiDeXuat.ts).
  const moc = await getMocTinhCongNo(db);
  const dangTinh = d.loai_don === "cong_no" && !laTruCongNo(d.loai_de_xuat) && d.tt === "TN da duyet" && (moc == null || (d.updated_at ?? "") > moc) ? cu ?? 0 : 0;
  const tong = (await computeCongNoChot(db, ctx.maKtv)) - dangTinh + (moi ?? 0);
  const tran = ctx.tranCongNo ?? 0;
  return { cu, moi, vuotTran: tong > tran ? { tran, sau: tong, vuot: tong - tran } : null };
}

const tien = (n: number | null) => `${Math.round(n ?? 0).toLocaleString("vi-VN")}đ`;

/** Cac doan ghi vao nhat ky don. `xacNhan` = nguoi sua da bam "Vẫn lưu" o hop canh bao. */
export function moTaCongNoSua(k: CongNoSauSua, xacNhan: boolean): string[] {
  return [
    ...((k.cu ?? 0) !== (k.moi ?? 0) ? [`Công nợ ${tien(k.cu)} → ${tien(k.moi)}`] : []),
    ...(k.vuotTran ? [`Vượt trần công nợ ${tien(k.vuotTran.vuot)} (sau khi sửa ${tien(k.vuotTran.sau)} / trần ${tien(k.vuotTran.tran)})${xacNhan ? " — đã xác nhận vẫn lưu" : ""}`] : []),
  ];
}
