import { nowVN } from "./vnTime";
import { pxkDaKhoaTienSql } from "./pxkRecalculate";

// CANH BAO KE TOAN "GIA LK DA DOI" (TDH-065 phan 4, BRD thiet-ke/dong-bo-ten-lk.html buoc 3, migration 0151): phieu da khoa tien nhung chua chot
// xong don xuat giu gia da duyet; Ke toan chi xem + bam "Đã xem", KHONG co duong ap gia moi. Tu dong khi chot / huy: trigger o migration.

const SL = "COALESCE(d.so_luong_thuc_xuat, d.so_luong_de_xuat)";
const CON_HIEU_LUC = "k.trang_thai = 'mo'";

/** Phieu co canh bao dang mo - dung cho bo loc, so dem menu, viec can lam. */
export const coCanhBaoGiaSql = (a: string) => `EXISTS (SELECT 1 FROM canh_bao_gia_lk k WHERE k.phieu_xuat_kho_id = ${a}.id AND ${CON_HIEU_LUC})`;
export const soCanhBaoGiaSql = (a: string) => `(SELECT COUNT(*) FROM canh_bao_gia_lk k WHERE k.phieu_xuat_kho_id = ${a}.id AND ${CON_HIEU_LUC})`;
/** Chenh lech tien phieu neu tinh theo gia moi (chi de tham khao). */
export const chenhGiaMoiSql = (a: string) =>
  `(SELECT SUM((k.gia_moi - k.gia_ap) * ${SL}) FROM canh_bao_gia_lk k JOIN dat_don_hang d ON d.id = k.dat_don_hang_id WHERE k.phieu_xuat_kho_id = ${a}.id AND ${CON_HIEU_LUC})`;

const NGUON_JSON = "(SELECT json_extract(value, '$.ma') AS ma, json_extract(value, '$.moi') AS moi FROM json_each(?))";
/** Dong don trong phieu da khoa (chua chot) + don gia neu tinh theo danh muc moi. nguon = bang (ma, moi JSON BoGia). */
const giaMoiCuaDonKhoaSql = (nguon: string) => `    SELECT phieu, don, ma_lk, ap, ny_cu, ny, CASE loai WHEN 'TONG_200_500' THEN ny * 0.7 WHEN 'DINH_TU' THEN ny * 0.85 WHEN 'GIA_DU_PHONG' THEN dp
             WHEN 'GIA_KTV' THEN CASE WHEN COALESCE(ktv, 0) > 0 THEN ktv ELSE ny END
             WHEN 'GIA_EU' THEN CASE WHEN COALESCE(eu, 0) > 0 THEN eu ELSE ny END ELSE ny END AS moi
    FROM (SELECT p.id AS phieu, d.id AS don, d.ma_lk, json_extract(d.gia_khoa, '$.don_gia') AS ap, json_extract(d.gia_khoa, '$.gia_ny') AS ny_cu, json_extract(d.gia_khoa, '$.ma') AS loai,
                 json_extract(g.moi, '$.ny') AS ny, json_extract(g.moi, '$.ktv') AS ktv, json_extract(g.moi, '$.dp') AS dp, json_extract(g.moi, '$.eu') AS eu
          FROM ${nguon} g
          JOIN dat_don_hang d ON d.ma_lk = g.ma JOIN phieu_xuat_kho_dong pd ON pd.dat_don_hang_id = d.id JOIN phieu_xuat_kho p ON p.id = pd.phieu_xuat_kho_id
          WHERE d.gia_khoa IS NOT NULL AND d.gia_chot IS NULL AND d.doi_tac_ma IS NULL AND p.trang_thai_hien_tai IN ('Dang tao phieu', 'Cho ke toan') AND ${pxkDaKhoaTienSql("p")})`;
/** Lech can canh bao: khac gia da duyet va Ke toan chua "Đã xem" dung muc gia moi nay (dong bo tay chay lai khong bao trung). */
const LECH_THAT = `moi IS NOT NULL AND ABS(moi - ap) >= 1 AND NOT EXISTS (SELECT 1 FROM canh_bao_gia_lk x WHERE x.phieu_xuat_kho_id = phieu AND x.dat_don_hang_id = don
  AND x.trang_thai = 'da_xem' AND ABS(x.gia_moi - moi) < 1)`;
/** Don trong phieu da khoa dang lech gia danh muc HIEN TAI ma chua co canh bao (man "Đơn lệch danh mục"): cot phieu, don, ma_lk, ap, moi. */
export const lechChuaCanhBaoSql = `SELECT * FROM (${giaMoiCuaDonKhoaSql("(SELECT ma_linh_kien AS ma, json_object('ny', gia_ban, 'ktv', gia_tri_cong_no, 'dp', gia_du_phong, 'eu', gia_eu) AS moi FROM linh_kien)")})
  WHERE ${LECH_THAT} AND NOT EXISTS (SELECT 1 FROM canh_bao_gia_lk y WHERE y.phieu_xuat_kho_id = phieu AND y.dat_don_hang_id = don AND y.trang_thai = 'mo' AND ABS(y.gia_moi - moi) < 1)`;

/**
 * Lenh sinh / cap nhat / dong canh bao, dat trong batch doi gia (lenhDoiGia). `js` = JSON [{ma, cu, moi}] voi moi = JSON BoGia.
 * Gia moi cua don = gia danh muc moi theo DUNG loai chiet khau da khoa (cung he so voi tinhToanPxk). Khong lech (vd chi gia du phong doi) thi khong canh bao.
 */
export function lenhCanhBaoGia(db: D1Database, js: string, nguoi: string | null): D1PreparedStatement[] {
  const now = nowVN();
  const LECH = giaMoiCuaDonKhoaSql(NGUON_JSON);
  return [
    db.prepare(
      `INSERT INTO canh_bao_gia_lk (phieu_xuat_kho_id, dat_don_hang_id, ma_lk, gia_ap, gia_moi, ny_cu, ny_moi, nguoi_doi, doi_luc)
       SELECT phieu, don, ma_lk, ap, moi, ny_cu, ny, ?, ? FROM (${LECH}) WHERE ${LECH_THAT}
       ON CONFLICT (phieu_xuat_kho_id, dat_don_hang_id) WHERE trang_thai = 'mo'
       DO UPDATE SET gia_moi = excluded.gia_moi, ny_moi = excluded.ny_moi, nguoi_doi = excluded.nguoi_doi, doi_luc = excluded.doi_luc`,
    ).bind(nguoi, now, js),
    // Gia quay ve dung gia da duyet -> khong con gi de canh bao.
    db.prepare(
      `UPDATE canh_bao_gia_lk SET trang_thai = 'dong', xong_luc = ? WHERE trang_thai = 'mo'
         AND (phieu_xuat_kho_id, dat_don_hang_id) IN (SELECT phieu, don FROM (${LECH}) WHERE ABS(moi - ap) < 1)`,
    ).bind(now, js),
  ];
}

/** Moi canh bao cua 1 phieu (dang mo truoc, roi da xem / da dong) - popup Ke toan. */
export async function canhBaoGiaCuaPhieu(db: D1Database, pxkId: string) {
  const { results } = await db.prepare(
    `SELECT k.id, k.dat_don_hang_id, k.ma_lk, d.ten_lk_snapshot AS ten_lk, k.gia_ap, k.gia_moi, k.ny_cu, k.ny_moi, k.nguoi_doi, k.doi_luc, k.trang_thai, k.nguoi_xem, k.xong_luc,
            ${SL} AS so_luong, d.ngay_tao AS don_ngay_tao, d.nguoi_tao AS don_nguoi_tao
     FROM canh_bao_gia_lk k JOIN dat_don_hang d ON d.id = k.dat_don_hang_id WHERE k.phieu_xuat_kho_id = ? ORDER BY k.trang_thai = 'mo' DESC, k.id DESC`,
  ).bind(pxkId).all();
  return results;
}

/** "Đã xem" dung nhung dong nguoi bam da nhin thay (id + luc doi gia) - gia doi tiep trong luc dang mo popup thi canh bao van con. Tra so dong da ghi. */
export async function daXemCanhBaoGia(db: D1Database, pxkId: string, ds: { id: number; doi_luc: string }[], email: string): Promise<number> {
  const r = await db.prepare(
    `UPDATE canh_bao_gia_lk SET trang_thai = 'da_xem', nguoi_xem = ?, xong_luc = ? WHERE phieu_xuat_kho_id = ? AND trang_thai = 'mo'
       AND EXISTS (SELECT 1 FROM json_each(?) j WHERE json_extract(j.value, '$.id') = canh_bao_gia_lk.id AND json_extract(j.value, '$.doi_luc') = canh_bao_gia_lk.doi_luc)`,
  ).bind(email, nowVN(), pxkId, JSON.stringify(ds)).run();
  return r.meta.changes ?? 0;
}
