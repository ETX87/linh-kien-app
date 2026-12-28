import { nowVN } from "./vnTime";

// DONG BO TEN (va gia, phan sau) LINH KIEN TU DANH MUC SANG DON CHUA XU LY XONG (TDH-065, BRD thiet-ke/dong-bo-ten-lk.html).
// Danh muc linh_kien la nguon ten duy nhat. Don chep ten luc dat (ten_lk_snapshot) -> danh muc doi ten thi don CHUA CHOT doi theo.
// Y 3 (chu he thong chot 25/12/2026): "đã chốt, đã xuất thì không thay đổi" - don trong phieu "Da chot xong don xuat" tro di giu ten cu.

/** Phieu xuat kho CHUA chot xong: don ben trong con doi ten duoc. 'Ke toan huy' = phieu cu cua don da mo lai, khong tinh la da chot. */
const PXK_CHUA_CHOT = "'Dang tao phieu', 'Cho ke toan', 'Ke toan huy'";

/**
 * Dieu kien "don chua chot" (a = alias / ten bang dat_don_hang): khong phai don dong bo tu app Sua chua, chua huy / tu choi, va
 * chua vao phieu hoac phieu chua chot. Moi noi can biet pham vi dong bo dung CHUNG dieu kien nay.
 */
export const donChuaChotSql = (a: string) => `(${a}.nguon_ngoai IS NULL
  AND COALESCE(${a}.trang_thai_hien_tai, '') NOT IN ('TN tu choi', 'Tu choi', 'Da huy')
  AND NOT EXISTS (SELECT 1 FROM phieu_xuat_kho_dong dbpd JOIN phieu_xuat_kho dbp ON dbp.id = dbpd.phieu_xuat_kho_id
                  WHERE dbpd.dat_don_hang_id = ${a}.id AND COALESCE(dbp.trang_thai_hien_tai, '') NOT IN (${PXK_CHUA_CHOT})))`;

/** Ticket thieu hang bao hanh dang mo (trung THB_MO o lib/thieuHangBh.ts). */
export const thbDangMoSql = (a: string) => `${a}.trang_thai NOT IN ('Kho xac nhan hang da ve', 'Kho tu choi', 'Mua hang tu choi', 'Da huy')`;

/** Ten hien tai tren danh muc cua 1 ma (ma da doi / gop -> ten cua ma chuan). cot = bieu thuc cot ma. */
export const tenDanhMucSql = (cot: string) => `(SELECT COALESCE(dbc.ten_linh_kien, dbl.ten_linh_kien) FROM linh_kien dbl
  LEFT JOIN linh_kien dbc ON dbc.ma_linh_kien = dbl.ma_chuan WHERE dbl.ma_linh_kien = ${cot})`;

/**
 * Cac lenh dong bo TEN cho danh sach ma (them vao CUOI batch vua doi danh muc, de cung 1 transaction): ghi 1 dong "Dong bo ten don"
 * vao Lich su ma cho moi ma co don / ticket lech, roi sua don chua chot + ticket THB dang mo. Chay lai lan 2 khong doi, khong ghi gi.
 */
export function lenhDongBoTen(db: D1Database, mas: string[], nguoi: string | null): D1PreparedStatement[] {
  const ds = [...new Set(mas)].filter(Boolean);
  if (!ds.length) return [];
  const js = JSON.stringify(ds);
  return [
    db.prepare(
      `INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, ten_cu, ten_moi, ghi_chu, so_don, nguoi_thuc_hien, thoi_gian)
       SELECT x.ma, 'Dong bo ten don', MIN(x.ten_cu), ${tenDanhMucSql("x.ma")},
              SUM(x.la_don) || ' đơn chưa chốt' || CASE WHEN SUM(1 - x.la_don) > 0 THEN ', ' || SUM(1 - x.la_don) || ' ticket thiếu hàng bảo hành' ELSE '' END,
              SUM(x.la_don), ?, ?
       FROM (SELECT d.ma_lk AS ma, d.ten_lk_snapshot AS ten_cu, 1 AS la_don FROM dat_don_hang d
             WHERE d.ma_lk IN (SELECT value FROM json_each(?)) AND ${donChuaChotSql("d")} AND d.ten_lk_snapshot IS NOT ${tenDanhMucSql("d.ma_lk")}
             UNION ALL
             SELECT b.ma_lk, b.ten_lk, 0 FROM thieu_hang_bh b
             WHERE b.ma_lk IN (SELECT value FROM json_each(?)) AND ${thbDangMoSql("b")} AND ${tenDanhMucSql("b.ma_lk")} IS NOT NULL
               AND b.ten_lk IS NOT ${tenDanhMucSql("b.ma_lk")}) x
       GROUP BY x.ma`,
    ).bind(nguoi, nowVN(), js, js),
    db.prepare(
      `UPDATE dat_don_hang SET ten_lk_snapshot = ${tenDanhMucSql("dat_don_hang.ma_lk")}
       WHERE ma_lk IN (SELECT value FROM json_each(?)) AND ${donChuaChotSql("dat_don_hang")} AND ten_lk_snapshot IS NOT ${tenDanhMucSql("dat_don_hang.ma_lk")}`,
    ).bind(js),
    db.prepare(
      `UPDATE thieu_hang_bh SET ten_lk = ${tenDanhMucSql("thieu_hang_bh.ma_lk")}
       WHERE ma_lk IN (SELECT value FROM json_each(?)) AND ${thbDangMoSql("thieu_hang_bh")} AND ${tenDanhMucSql("thieu_hang_bh.ma_lk")} IS NOT NULL
         AND ten_lk IS NOT ${tenDanhMucSql("thieu_hang_bh.ma_lk")}`,
    ).bind(js),
  ];
}
