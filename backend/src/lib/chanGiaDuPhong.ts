import { computeMocDuPhongHienTai } from "./duPhongKtv";
import { tinhToanPxk } from "./pxkRecalculate";

// CHAN NHAP TAY GIA DU PHONG (v1.643, TDH-071 / 3TNV-2601368, BRD thiet-ke/chan-gia-du-phong.html). Gia chot luon thang gia he thong va truoc day khong kiem
// han muc -> KTV het han muc van duoc gia du phong ma khong ai ghi ly do. 2 truong hop phai GHI LY DO moi luu duoc (nguoi nhap tu ghi la qua, khong can duyet):
//   vuot_han_muc: don MUA DỰ TRỮ, KTV khong con du han muc cho CA PHIEU, gia nhap < gia he thong tinh.
//   mua_hang:     don MUA HÀNG / MUA HÀNG CÓ ID, gia nhap <= gia du phong cua LK va < gia he thong tinh (du con han muc).
// Goi o MOI cho ghi gia_chot bang tay: PATCH /dat-mua-lk/don-hang/:id, PATCH /phieu-xuat-kho/:id/dong/:donId/tien.

export interface ChanGia {
  loai: "vuot_han_muc" | "mua_hang";
  ma_lk: string;
  ten_lk: string | null;
  so_luong: number;
  gia_he_thong: number;
  gia_moi: number;
  gia_du_phong: number | null;
  // Chi vuot_han_muc: han muc / da dung (khong tinh chinh phieu nay) / con lai / gia tri du phong ca phieu / vuot.
  han_muc?: number;
  da_dung?: number;
  con_lai?: number;
  phieu_nay?: number;
  vuot?: number;
}

const khoa = (v: string | null | undefined) => (v ?? "").normalize("NFC").trim().replace(/\s+/g, " ").toUpperCase();
const laMuaHangThuong = (lde: string) => lde === "MUA HÀNG" || lde === "MUA HÀNG CÓ ID";

/** `moi` = gia tri SAU khi luu (chua ghi DB). null = khong bi chan. */
export async function kiemTraGiaNhapTay(
  db: D1Database,
  donId: string,
  moi: { gia_chot: number | null; ma_lk: string; loai_de_xuat: string | null; so_luong: number; yeu_cau_hoa_don?: string | null; kh_chuyen_khoan?: number },
): Promise<ChanGia | null> {
  const lde = khoa(moi.loai_de_xuat);
  if (moi.gia_chot == null || moi.so_luong <= 0 || (lde !== "MUA DỰ TRỮ" && !laMuaHangThuong(lde))) return null;

  const lk = await db.prepare("SELECT ten_linh_kien, gia_ban, gia_tri_cong_no, gia_du_phong, gia_eu, don_vi, nhom_lk FROM linh_kien WHERE ma_linh_kien = ?").bind(moi.ma_lk).first<{
    ten_linh_kien: string; gia_ban: number | null; gia_tri_cong_no: number | null; gia_du_phong: number | null; gia_eu: number | null; don_vi: string | null; nhom_lk: string | null;
  }>();
  if (!lk) return null;
  const giaDp = lk.gia_du_phong ?? 0;
  if (laMuaHangThuong(lde) && !(giaDp > 0 && moi.gia_chot <= giaDp)) return null;

  // Gia he thong = cung tinhToanPxk (ca phieu, vi gia du phong xet tat-ca-hoac-khong), chi bo gia chot cua dong nay.
  const { results: cungPhieu } = await db.prepare(
    `SELECT pd2.dat_don_hang_id AS id FROM phieu_xuat_kho_dong pd JOIN phieu_xuat_kho p ON p.id = pd.phieu_xuat_kho_id AND p.trang_thai_hien_tai <> 'Ke toan huy'
     JOIN phieu_xuat_kho_dong pd2 ON pd2.phieu_xuat_kho_id = p.id WHERE pd.dat_don_hang_id = ?`,
  ).bind(donId).all<{ id: string }>();
  const ids = [...new Set([donId, ...cungPhieu.map((r) => r.id)])];
  const tinh = await tinhToanPxk(db, ids, new Map([[donId, {
    gia_khoa: null, gia_chot: null, loai_de_xuat: moi.loai_de_xuat, so_luong_de_xuat: moi.so_luong, so_luong_thuc_xuat: moi.so_luong,
    gia_ban: lk.gia_ban, gia_tri_cong_no: lk.gia_tri_cong_no, gia_du_phong: lk.gia_du_phong, gia_eu: lk.gia_eu, don_vi: lk.don_vi, nhom_lk: lk.nhom_lk,
    ...(moi.yeu_cau_hoa_don !== undefined ? { yeu_cau_hoa_don: moi.yeu_cau_hoa_don } : {}),
    ...(moi.kh_chuyen_khoan !== undefined ? { kh_chuyen_khoan: moi.kh_chuyen_khoan } : {}),
  }]]));
  const tienHeThong = tinh.tienUocTinhTheoDong.get(donId) ?? 0;
  if (Math.round(moi.gia_chot * moi.so_luong) >= tienHeThong) return null;
  const chung = { ma_lk: moi.ma_lk, ten_lk: lk.ten_linh_kien, so_luong: moi.so_luong, gia_he_thong: Math.round(tienHeThong / moi.so_luong), gia_moi: moi.gia_chot, gia_du_phong: lk.gia_du_phong };
  if (laMuaHangThuong(lde)) return { loai: "mua_hang", ...chung };

  const { results: cacDon } = await db.prepare(
    `SELECT d.id, d.loai_de_xuat, COALESCE(d.so_luong_thuc_xuat, d.so_luong_de_xuat) AS sl, COALESCE(l.gia_du_phong, 0) AS gdp, d.nguoi_nhan_hang
     FROM dat_don_hang d LEFT JOIN linh_kien l ON l.ma_linh_kien = d.ma_lk WHERE d.id IN (SELECT value FROM json_each(?))`,
  ).bind(JSON.stringify(ids)).all<{ id: string; loai_de_xuat: string | null; sl: number; gdp: number; nguoi_nhan_hang: string | null }>();
  const duTru = cacDon.filter((r) => r.id === donId || khoa(r.loai_de_xuat) === "MUA DỰ TRỮ");
  const phieuNay = duTru.reduce((s, r) => s + (r.id === donId ? giaDp * moi.so_luong : r.gdp * r.sl), 0);
  const email = cacDon.find((r) => r.id === donId)?.nguoi_nhan_hang;
  const ktv = email
    ? await db.prepare("SELECT ma_ktv, han_muc_du_phong FROM ktv_lien_he WHERE email_dang_nhap = ?").bind(email).first<{ ma_ktv: string; han_muc_du_phong: number | null }>()
    : null;
  const conLai = ktv ? await computeMocDuPhongHienTai(db, ktv.ma_ktv, duTru.map((r) => r.id)) : 0;
  if (conLai >= phieuNay) return null;
  const hanMuc = ktv?.han_muc_du_phong ?? 0;
  return { loai: "vuot_han_muc", ...chung, han_muc: hanMuc, da_dung: hanMuc - conLai, con_lai: conLai, phieu_nay: phieuNay, vuot: phieuNay - conLai };
}

export const gonLyDoGia = (v: unknown): string => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, 500) : "");

export function lenhGhiNgoaiLe(db: D1Database, donId: string, ct: ChanGia, lyDo: string, nguoi: string, luc: string): D1PreparedStatement {
  return db.prepare("INSERT INTO gia_ngoai_le (dat_don_hang_id, loai, gia_he_thong, gia_moi, so_luong, vuot, ly_do, nguoi, luc) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(donId, ct.loai, ct.gia_he_thong, ct.gia_moi, ct.so_luong, ct.vuot ?? null, lyDo, nguoi, luc);
}

/** Gia chot vua doi -> ly do cu het hieu luc (dat TRUOC lenhGhiNgoaiLe trong cung batch). */
export const lenhHetNgoaiLe = (db: D1Database, donId: string, luc: string): D1PreparedStatement =>
  db.prepare("UPDATE gia_ngoai_le SET het_luc = ? WHERE dat_don_hang_id = ? AND het_luc IS NULL").bind(luc, donId);

/** Don tach (lib/tachDon.ts) giu nguyen gia chot -> chep luon ly do sang don moi. */
export function lenhChepNgoaiLe(db: D1Database, tuDon: string, sangDon: string): D1PreparedStatement {
  return db.prepare(
    `INSERT INTO gia_ngoai_le (dat_don_hang_id, loai, gia_he_thong, gia_moi, so_luong, vuot, ly_do, nguoi, luc)
     SELECT ?, loai, gia_he_thong, gia_moi, so_luong, vuot, ly_do, nguoi, luc FROM gia_ngoai_le WHERE dat_don_hang_id = ? AND het_luc IS NULL ORDER BY id`,
  ).bind(sangDon, tuDon);
}

const vnd = (n: number) => `${Math.round(n).toLocaleString("vi-VN")}đ`;
export const NHAN_NGOAI_LE = { vuot_han_muc: "Giá ngoại lệ hạn mức", mua_hang: "Giá dự phòng nhập tay" } as const;
/** Cau ghi vao nhat ky don / phieu - KTV xem duoc nhat ky nen KHONG kem ly do. */
export const moTaNgoaiLe = (ct: ChanGia): string =>
  `⚠ ${NHAN_NGOAI_LE[ct.loai]}: ${vnd(ct.gia_he_thong)} → ${vnd(ct.gia_moi)} / chiếc × ${ct.so_luong}${ct.vuot != null ? `, vượt hạn mức ${vnd(ct.vuot)}` : ""} (đã ghi lý do nội bộ)`;

export interface NgoaiLe { dat_don_hang_id: string; loai: ChanGia["loai"]; gia_he_thong: number; gia_moi: number; so_luong: number; vuot: number | null; ly_do: string; nguoi: string; luc: string }
/** Lan ghi ly do MOI NHAT con hieu luc (dung gia chot dang ap) cua tung don. Noi goi phai tu chan nguoi khong thuoc van phong. */
export async function ngoaiLeCuaCacDon(db: D1Database, donIds: string[]): Promise<Map<string, NgoaiLe>> {
  if (!donIds.length) return new Map();
  const { results } = await db.prepare(
    `SELECT g.dat_don_hang_id, g.loai, g.gia_he_thong, g.gia_moi, g.so_luong, g.vuot, g.ly_do, g.nguoi, g.luc
     FROM gia_ngoai_le g JOIN dat_don_hang d ON d.id = g.dat_don_hang_id AND d.gia_chot = g.gia_moi
     WHERE g.dat_don_hang_id IN (SELECT value FROM json_each(?)) AND g.het_luc IS NULL ORDER BY g.id`,
  ).bind(JSON.stringify(donIds)).all<NgoaiLe>();
  return new Map(results.map((r) => [r.dat_don_hang_id, r]));
}
