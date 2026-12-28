import type { AppUser, Env } from "../types";
import { nowVN } from "./vnTime";
import { quyVeMaChuan } from "./linhKienXetDuyet";
import { computeTonKhoChot } from "./tonKhoCongTy";
import { khongTinhCongNo, laDonSuaChua, taiTinhPxk, taiTinhPxkMoCuaKtv } from "./pxkRecalculate";
import { lenhHetNgoaiLe } from "./chanGiaDuPhong";
import { danhDauVanPhongTacDong } from "./pxkTuHuy";
import { danhGiaLaiDonChoThanhToan } from "./tuDongDuyet";

// DOI MA LINH KIEN tren don CAP LK tao tu app Bao hanh doi tra (TDH-073, 28/12/2026 - "kế toán không sửa được mã linh kiện (do bị sai hoặc đổi
// hàng)" + "cho phép cả kho" + "Chỉ đơn đổi trả ... đơn thường vẫn do Kế toán đổi"). PATCH /don-hang/:id van chan sua noi dung don nay
// (DON_TAO_TU_APP_DOI_TRA); day la loi DUY NHAT mo, chi cho cot ma LK, khi phieu con "Dang tao phieu". Giu nguyen so DDH + phieu nen app doi tra
// tu nhan ma moi qua GET /suachua-partner/don-sc (cron 15 phut / luc mo don), khong phai goi sang.

const PXK_CUA_DON_SQL = `SELECT p.trang_thai_hien_tai FROM phieu_xuat_kho_dong x JOIN phieu_xuat_kho p ON p.id = x.phieu_xuat_kho_id
  WHERE x.dat_don_hang_id = ? AND p.trang_thai_hien_tai <> 'Ke toan huy' LIMIT 1`;

interface DonDoiMa {
  id: string; version: number; ma_lk: string; ten_lk_snapshot: string | null; loai_don: string; loai_de_xuat: string | null; sl: number; gia_chot: number | null;
  so_tien_cong_no: number | null; nguon_tao: string | null; nguon_tao_id: string | null; nguoi_nhan_hang: string | null; tt: string; kv: string | null;
  pxk_id: string | null; pxk_tt: string | null;
}

async function docDon(db: D1Database, id: string): Promise<DonDoiMa | null> {
  return db.prepare(
    `SELECT d.id, d.version, d.ma_lk, d.ten_lk_snapshot, d.loai_don, d.loai_de_xuat, COALESCE(d.so_luong_thuc_xuat, d.so_luong_de_xuat) AS sl, d.gia_chot,
       d.so_tien_cong_no, d.nguon_tao, d.nguon_tao_id, d.nguoi_nhan_hang, d.trang_thai_hien_tai AS tt, COALESCE(d.khu_vuc_chon, d.khu_vuc_ma) AS kv,
       p.id AS pxk_id, p.trang_thai_hien_tai AS pxk_tt
     FROM dat_don_hang d LEFT JOIN phieu_xuat_kho_dong x ON x.dat_don_hang_id = d.id
       LEFT JOIN phieu_xuat_kho p ON p.id = x.phieu_xuat_kho_id AND p.trang_thai_hien_tai <> 'Ke toan huy'
     WHERE d.id = ? ORDER BY p.id IS NULL LIMIT 1`,
  ).bind(id).first<DonDoiMa>();
}

/** Ke toan / TN / Kho / Admin. */
const duocVai = (u: AppUser) => !!(u.la_ke_toan || u.la_tac_nghiep || u.la_kho || u.vai_tro === "Admin");

/** Ly do khong doi duoc (null = doi duoc). Don TRỪ / TRẢ HÀNG sua chua cung co nguon_tao 'doitra' nhung ma phai khop don goc -> khong mo. */
function lyDoChan(d: DonDoiMa): string | null {
  if (d.nguon_tao !== "doitra" || !laDonSuaChua(d.loai_de_xuat) || d.loai_don === "tra_hang") return "KHONG_PHAI_DON_DOI_TRA";
  if (d.pxk_tt !== "Dang tao phieu" || ["Da huy", "TN tu choi"].includes(d.tt)) return "DOI_MA_CHI_KHI_DANG_TAO_PHIEU";
  return null;
}

/** Co `duoc_doi_ma_lk` o chi tiet don -> FE hien nut "Đổi mã LK". */
export async function duocDoiMaDon(db: D1Database, user: AppUser, id: string): Promise<boolean> {
  if (!duocVai(user)) return false;
  const d = await docDon(db, id);
  return !!d && !lyDoChan(d);
}

type Loi = { error: string; status: 400 | 403 | 404 | 409; message?: string; ton?: number; can?: number };

async function chuanBi(db: D1Database, user: AppUser, id: string, maGui: string) {
  if (!duocVai(user)) return { error: "FORBIDDEN_ROLE", status: 403 } as Loi;
  const d = await docDon(db, id);
  if (!d) return { error: "NOT_FOUND", status: 404 } as Loi;
  const chan = lyDoChan(d);
  if (chan) return { error: chan, status: 409 } as Loi;
  const gui = maGui.trim();
  if (!gui) return { error: "MA_LK_NOT_FOUND", status: 400 } as Loi;
  const ma = (await quyVeMaChuan(db, [gui])).get(gui) ?? gui;
  if (ma === d.ma_lk) return { error: "MA_LK_KHONG_DOI", status: 400 } as Loi;
  const lk = await db.prepare("SELECT ten_linh_kien AS ten, gia_ban, gia_tri_cong_no, trang_thai_ma FROM linh_kien WHERE ma_linh_kien = ?").bind(ma)
    .first<{ ten: string; gia_ban: number | null; gia_tri_cong_no: number | null; trang_thai_ma: string | null }>();
  if (!lk || lk.trang_thai_ma === "Da doi ma") return { error: "MA_LK_NOT_FOUND", status: 400 } as Loi;
  // Don nay con mang ma cu nen khong bi tru vao ton cua ma moi.
  const ton = await computeTonKhoChot(db, d.kv, ma);
  return { d, ma, lk, ton };
}

/** Ton kho cong ty (khu vuc cua don) cua ma dang chon - form hien truoc khi luu. */
export async function xemTonMaMoi(db: D1Database, user: AppUser, id: string, ma: string): Promise<Loi | { ma_lk: string; ton: number; can: number; du: boolean }> {
  const x = await chuanBi(db, user, id, ma);
  if ("error" in x) return x;
  return { ma_lk: x.ma, ton: Math.max(0, x.ton), can: x.d.sl, du: x.ton >= x.d.sl };
}

export async function doiMaDonDoiTra(
  env: Env, user: AppUser, id: string, body: { ma_lk?: unknown; ly_do?: unknown; xac_nhan_thieu_ton?: unknown },
): Promise<Loi | { ok: true; ma_cu: string; ma_lk: string; du_ton: boolean }> {
  const db = env.DB;
  const x = await chuanBi(db, user, id, String(body.ma_lk ?? ""));
  if ("error" in x) return x;
  const { d, ma, lk, ton } = x;
  const lyDo = String(body.ly_do ?? "").trim().slice(0, 500);
  if (!lyDo) return { error: "THIEU_LY_DO_DOI_MA", status: 400 };
  const du = ton >= d.sl;
  // Chot 28/12/2026: thieu ton thi canh bao, van cho luu -> client phai xac nhan (ton co the vua doi sau luc form hien).
  if (!du && body.xac_nhan_thieu_ton !== true) return { error: "MA_MOI_THIEU_TON", status: 409, ton: Math.max(0, ton), can: d.sl };

  const congNo = d.loai_don === "cong_no" && !khongTinhCongNo(d.loai_de_xuat) ? (lk.gia_tri_cong_no ?? 0) * d.sl : d.so_tien_cong_no;
  const tien = (v: number | null) => `${Math.round(v ?? 0).toLocaleString("vi-VN")}đ`;
  const ghiChu = [
    `Sửa: Mã LK ${d.ma_lk} → ${ma}`,
    ...(d.gia_chot != null ? [`bỏ giá chốt ${tien(d.gia_chot)} của mã cũ`] : []),
    ...(congNo !== d.so_tien_cong_no ? [`Công nợ ${tien(d.so_tien_cong_no)} → ${tien(congNo)}`] : []),
    ...(!du ? [`Kho khu vực còn ${Math.max(0, ton)}, đơn cần ${d.sl} — đã xác nhận vẫn đổi`] : []),
    `Lý do: ${lyDo}`,
  ].join(" | ");
  const now = nowVN();
  try {
    await db.batch([
      // CAS: don hoac phieu vua doi giua luc doc va luc ghi -> INSERT vi pham CHECK x=0 -> rollback ca batch.
      db.prepare(`INSERT INTO quy_cas_guard (x) SELECT 1 WHERE (SELECT ma_lk FROM dat_don_hang WHERE id = ? AND version = ?) IS NOT ? OR (${PXK_CUA_DON_SQL}) IS NOT 'Dang tao phieu'`)
        .bind(id, d.version, d.ma_lk, id),
      db.prepare(
        `UPDATE dat_don_hang SET ma_lk = ?, ten_lk_snapshot = ?, gia_de_xuat = ?, gia_chot = NULL, gia_khoa = NULL, so_tien_cong_no = ?,
           version = version + 1, updated_at = ? WHERE id = ?`,
      ).bind(ma, lk.ten, lk.gia_ban, congNo, now, id),
      ...(d.gia_chot != null ? [lenhHetNgoaiLe(db, id, now)] : []),
      db.prepare("INSERT INTO dat_don_hang_log (dat_don_hang_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)")
        .bind(id, d.tt, user.email, now, ghiChu),
    ]);
  } catch (e) {
    if (String(e).includes("CHECK")) return { error: "STATE_CHANGED", status: 409 };
    throw e;
  }
  // Cung cac buoc sau khi doi ma o PATCH /don-hang/:id.
  await danhDauVanPhongTacDong(db, d.pxk_id!, user.email);
  await taiTinhPxk(db, d.pxk_id!, false, true, user.email);
  await taiTinhPxkMoCuaKtv(db, d.nguoi_nhan_hang, user.email, d.pxk_id!);
  await danhGiaLaiDonChoThanhToan(env, db, id, user.email, `đổi mã LK ${d.ma_lk} → ${ma}`);
  return { ok: true, ma_cu: d.ma_lk, ma_lk: ma, du_ton: du };
}
