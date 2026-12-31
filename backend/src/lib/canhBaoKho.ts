import type { AppUser } from "../types";
import { khuVucHieuLucSql, mienTuKhuVucSql } from "./mienXuat";

// 2 CANH BAO TRUOC KHI KHO / KE TOAN THAO TAC (yeu cau 2026-12-30). May chu tra 409 kem du lieu, FE hien hop hoi (canhBaoKho.tsx), nguoi dung
// dong y thi gui lai kem `da_xac_nhan: ["<MA>"]`. KHONG chan cung: Kho van la nguoi quyet dinh, chi bat buoc nhin thay truoc khi bam.
//  - CO_DON_CHO_LAU_HON: xac nhan hang ve / gui KTV cho don dat SAU trong khi don khac cung ma, cung mien con "Chờ hàng".
//    Su co that: PO 3TDO-000890 ve cho DDH-010403 (dat 06/12) bi xac nhan cho DDH-013236 (dat 26/12).
//  - HUY_TRAI_VUNG: Kho / Ke toan huy don thieu hang cua KTV khu vuc khac. Su co that: DDH-010038 (MN1, da chuyen MB1) bi Kho MB tu choi -> don tu huy.
export const MA_DON_CHO_LAU_HON = "CO_DON_CHO_LAU_HON";
export const MA_HUY_TRAI_VUNG = "HUY_TRAI_VUNG";

export interface DonChoLauHon {
  id: string;
  ma_lk: string;
  ten_lk: string | null;
  so_luong: number;
  ngay_tao: string;
  so_ngay_som_hon: number; // dat som hon don dang xuat bao nhieu ngay
  khu_vuc: string | null;
  nguoi_nhan: string | null;
  khieu_nai: number;
  ticket_id: string | null;
  ticket_trang_thai: string | null;
  ma_po: string | null;
  po_ve_du: number;
  ngay_du_kien: string | null;
  so_voi_don: string; // don dang xuat
}

// So theo MIEN (chu he thong chot 31/12/2026), KHONG dung KV_CUNG_KHO_SQL: ham do chi tinh kho DANG CON TON ma (v1.650), ma luc hang vua ve file ton
// thuong van la 0 -> bo sot; kho Sanaky lai gan ca 2 mien -> nhac nham mien. Khu vuc khong suy ra mien (PTDV, CHUA_CO) -> so dung khu vuc do.
const mienHoacKv = (kv: string) => `COALESCE(${mienTuKhuVucSql(kv)}, ${kv})`;

/** Don "Cho hang" dat tu NGAY TRUOC, cung ma LK + CUNG MIEN voi cac don `donIds` sap xuat. Cung thu tu uu tien voi tu xac nhan hang ve
 * (tuDongHangVe.ts): don khieu nai duoc di truoc don thuong nen chi so voi don khieu nai khac. `maLk` = ma thay the Kho chon (neu co). `boQua` = don cung duoc
 * xac nhan trong lan bam nay. */
export async function donChoLauHon(db: D1Database, donIds: string[], opts: { maLk?: string; boQua?: string[] } = {}): Promise<DonChoLauHon[]> {
  if (donIds.length === 0) return [];
  const { results } = await db
    .prepare(
      `WITH xuat AS (
         SELECT d.id, COALESCE(?2, d.ma_lk) AS ma_lk, d.ngay_tao, COALESCE(d.khu_vuc_chon, d.khu_vuc_ma) AS kv, COALESCE(d.khieu_nai, 0) AS khieu_nai
         FROM dat_don_hang d
         WHERE d.id IN (SELECT value FROM json_each(?1)) AND d.loai_don IN ('mua', 'cong_no')
           AND instr(COALESCE(d.loai_de_xuat, ''), 'TRỪ CÔNG NỢ') = 0
           AND NOT EXISTS (SELECT 1 FROM linh_kien lk WHERE lk.ma_linh_kien = COALESCE(?2, d.ma_lk) AND lk.khong_kiem_ton = 1)
       ),
       cu AS (
         SELECT o.*, x.id AS so_voi_don, CAST(julianday(substr(x.ngay_tao, 1, 10)) - julianday(substr(o.ngay_tao, 1, 10)) AS INTEGER) AS som_hon,
           (SELECT t.id FROM thieu_lk t WHERE t.dat_don_hang_id = o.id ORDER BY t.ngay_tao DESC, t.id DESC LIMIT 1) AS tid
         FROM xuat x JOIN dat_don_hang o ON o.ma_lk = x.ma_lk AND o.id <> x.id
         WHERE o.trang_thai_hien_tai = 'Cho hang' AND o.loai_don IN ('mua', 'cong_no')
           AND instr(COALESCE(o.loai_de_xuat, ''), 'TRỪ CÔNG NỢ') = 0
           AND substr(o.ngay_tao, 1, 10) < substr(x.ngay_tao, 1, 10)
           AND COALESCE(o.khieu_nai, 0) >= x.khieu_nai
           AND o.id NOT IN (SELECT value FROM json_each(?1)) AND o.id NOT IN (SELECT value FROM json_each(?3))
           AND ${mienHoacKv(khuVucHieuLucSql("o"))} = ${mienHoacKv("x.kv")}
       )
       SELECT cu.id, cu.ma_lk, cu.ten_lk_snapshot AS ten_lk, cu.so_luong_de_xuat AS so_luong, cu.ngay_tao, MAX(cu.som_hon) AS so_ngay_som_hon,
         COALESCE(cu.khu_vuc_chon, cu.khu_vuc_ma) AS khu_vuc, COALESCE(u.ten, cu.nguoi_nhan_hang) AS nguoi_nhan, COALESCE(cu.khieu_nai, 0) AS khieu_nai,
         t.id AS ticket_id, (SELECT l.trang_thai FROM thieu_lk_log l WHERE l.thieu_lk_id = t.id ORDER BY l.id DESC LIMIT 1) AS ticket_trang_thai,
         t.ma_eo_mua AS ma_po, CASE WHEN t.eo_ve_du IS NOT NULL THEN 1 ELSE 0 END AS po_ve_du, t.ngay_du_kien_co_hang AS ngay_du_kien, cu.so_voi_don
       FROM cu LEFT JOIN thieu_lk t ON t.id = cu.tid LEFT JOIN users u ON u.email = cu.nguoi_nhan_hang
       GROUP BY cu.id ORDER BY cu.khieu_nai DESC, cu.ngay_tao, cu.id`,
    )
    .bind(JSON.stringify(donIds), opts.maLk?.trim() || null, JSON.stringify(opts.boQua ?? []))
    .all<DonChoLauHon>();
  return results;
}

export interface HuyTraiVung {
  don_id: string;
  ma_lk: string;
  ten_lk: string | null;
  nguoi_nhan: string | null;
  khu_vuc_ktv: string;
  khu_vuc_ktv_ten: string;
  khu_vuc_xu_ly_ten: string | null;
  da_chuyen: number; // 1 = don dang o khu vuc khac khu vuc cua KTV -> FE cho nut chuyen lai
  gs_ten: string | null;
}

/** Don thieu hang (Cho hang / Cho thanh toan) ma nguoi huy la Kho / Ke toan / TN va KTV thuoc khu vuc khac: khu vuc KTV khong nam trong khu vuc duoc gan
 * cua nguoi huy, HOAC don da bi chuyen khoi khu vuc cua KTV. Don minh tu tao -> khong canh bao. */
export async function huyTraiVung(db: D1Database, user: AppUser, donId: string): Promise<HuyTraiVung | null> {
  if (!user.la_kho && !user.la_ke_toan && !user.la_tac_nghiep && user.vai_tro !== "Admin") return null;
  return db
    .prepare(
      `SELECT d.id AS don_id, d.ma_lk, d.ten_lk_snapshot AS ten_lk, COALESCE(u.ten, d.nguoi_nhan_hang) AS nguoi_nhan,
         d.khu_vuc_ma AS khu_vuc_ktv, COALESCE(k.ten, d.khu_vuc_ma) AS khu_vuc_ktv_ten,
         (SELECT ten FROM khu_vuc WHERE ma = COALESCE(d.khu_vuc_chon, d.khu_vuc_ma)) AS khu_vuc_xu_ly_ten,
         CASE WHEN d.khu_vuc_chon IS NOT NULL AND d.khu_vuc_chon <> d.khu_vuc_ma THEN 1 ELSE 0 END AS da_chuyen,
         COALESCE(g.ten, k.gs_email) AS gs_ten
       FROM dat_don_hang d LEFT JOIN users u ON u.email = d.nguoi_nhan_hang LEFT JOIN khu_vuc k ON k.ma = d.khu_vuc_ma LEFT JOIN users g ON g.email = k.gs_email
       WHERE d.id = ?1 AND d.trang_thai_hien_tai IN ('Cho hang', 'Cho thanh toan') AND d.khu_vuc_ma IS NOT NULL AND d.nguoi_tao <> ?2
         AND ((d.khu_vuc_chon IS NOT NULL AND d.khu_vuc_chon <> d.khu_vuc_ma)
           OR (EXISTS (SELECT 1 FROM user_khu_vuc WHERE user_email = ?2)
             AND NOT EXISTS (SELECT 1 FROM user_khu_vuc WHERE user_email = ?2 AND khu_vuc_ma = d.khu_vuc_ma)))`,
    )
    .bind(donId, user.email)
    .first<HuyTraiVung>();
}

export const daXacNhanCanhBao = (ds: unknown, ma: string): boolean => Array.isArray(ds) && ds.includes(ma);

export const ghiChuXuatTruoc = (ds: DonChoLauHon[]) =>
  `Đã xem cảnh báo, vẫn xuất trước ${ds.length} đơn chờ lâu hơn: ${ds.slice(0, 5).map((d) => d.id).join(", ")}${ds.length > 5 ? "…" : ""}`;
export const ghiChuHuyTraiVung = (h: HuyTraiVung) => `Đã xem cảnh báo hủy đơn trái vùng (KTV thuộc ${h.khu_vuc_ktv_ten})`;
export const noiGhiChu = (a: string | undefined, b: string) => (a?.trim() ? `${a.trim()} · ${b}` : b);

export const loiDonChoLauHon = (ds: DonChoLauHon[]) => ({
  error: MA_DON_CHO_LAU_HON,
  message: `Còn ${ds.length} đơn khác chờ linh kiện này lâu hơn (${ds.slice(0, 3).map((d) => d.id).join(", ")}). Tải lại trang để xem danh sách và xác nhận.`,
  don_cho: ds,
});
export const loiHuyTraiVung = (h: HuyTraiVung) => ({
  error: MA_HUY_TRAI_VUNG,
  message: `Đơn ${h.don_id} của KTV khu vực ${h.khu_vuc_ktv_ten}, không thuộc khu vực của bạn. Tải lại trang để xem cảnh báo và xác nhận.`,
  trai_vung: [h],
});
