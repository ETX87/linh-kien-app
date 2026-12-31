import type { Env } from "../types";
import { donChuaChotSql, lenhDongBoTen, tenDanhMucSql, thbDangMoSql } from "./dongBoDonDanhMuc";
import { donChuaKhoaSql, lenhDoiGia, xuLyGiaDoi, type BoGia, type MaDoiGia } from "./doiGia";
import { lechChuaCanhBaoSql, lenhCanhBaoGia } from "./canhBaoGia";
import { pxkDaKhoaTienSql, tinhToanPxk } from "./pxkRecalculate";

// MAN "DON LECH DANH MUC" + DONG BO TAY (TDH-065 phan 5, BRD thiet-ke/dong-bo-ten-lk.html buoc 4). Binh thuong danh sach nay RONG vi danh muc doi la
// don doi theo ngay (phan 1, 3, 4); con dong = don lech tu truoc khi co tinh nang, hoac su co. Pham vi dung CHUNG dieu kien voi duong tu dong.

export interface MaLech {
  ma: string;
  ten_moi: string;
  ten_cu: string | null;
  so_ten_cu: number;
  gia: BoGia;
  gia_cu_min: number | null;
  gia_cu_max: number | null;
  don_ten: number; // don chua chot lech ten
  don_gia: number; // don chua khoa tien lech gia niem yet
  don_doi: number; // don duoc doi (ten hoac gia)
  ticket: number; // ticket thieu hang bao hanh dang mo lech ten
  phieu_tinh_lai: number; // phieu chua khoa co don lech gia
  phieu_khoa: number; // phieu da khoa lech gia, chua canh bao Ke toan
  giu: number; // don lech nhung da chot / da xuat / huy -> giu nguyen
  cap_nhat: string | null;
}

const LOC_MA = (cot: string, mas: string[] | null) => (mas ? `AND ${cot} IN (SELECT value FROM json_each(?))` : "");

/** 1 dong / ma con viec de dong bo. mas = null: toan bo. */
export async function dsLechDanhMuc(db: D1Database, mas: string[] | null): Promise<MaLech[]> {
  const b = mas ? [JSON.stringify(mas)] : [];
  const [don, ticket, khoa] = await db.batch<Record<string, never>>([
    db.prepare(
      `WITH x AS (
         SELECT d.id, d.ma_lk AS ma, d.ten_lk_snapshot AS ten_cu, d.gia_de_xuat AS gia_cu,
                (d.ten_lk_snapshot IS NOT ${tenDanhMucSql("d.ma_lk")}) AS l_ten,
                (d.gia_chot IS NULL AND d.loai_don <> 'tra_hang' AND d.doi_tac_ma IS NULL AND d.gia_de_xuat IS NOT lk.gia_ban) AS l_gia,
                ${donChuaChotSql("d")} AS mo_ten, ${donChuaKhoaSql("d")} AS mo_gia
         FROM dat_don_hang d JOIN linh_kien lk ON lk.ma_linh_kien = d.ma_lk
         WHERE (d.ten_lk_snapshot IS NOT ${tenDanhMucSql("d.ma_lk")} OR d.gia_de_xuat IS NOT lk.gia_ban) ${LOC_MA("d.ma_lk", mas)}),
       y AS (SELECT *, (l_ten AND mo_ten) AS a, (l_gia AND mo_gia) AS b FROM x WHERE l_ten OR l_gia)
       SELECT ma, SUM(a) AS don_ten, SUM(b) AS don_gia, SUM(a OR b) AS don_doi, SUM(NOT (a OR b)) AS giu,
              MIN(CASE WHEN a THEN ten_cu END) AS ten_cu, COUNT(DISTINCT CASE WHEN a THEN ten_cu END) AS so_ten_cu,
              MIN(CASE WHEN b THEN gia_cu END) AS gia_cu_min, MAX(CASE WHEN b THEN gia_cu END) AS gia_cu_max,
              (SELECT COUNT(DISTINCT p.id) FROM y z JOIN phieu_xuat_kho_dong pd ON pd.dat_don_hang_id = z.id JOIN phieu_xuat_kho p ON p.id = pd.phieu_xuat_kho_id
               WHERE z.ma = y.ma AND z.b AND p.trang_thai_hien_tai = 'Dang tao phieu') AS phieu_tinh_lai
       FROM y GROUP BY ma`,
    ).bind(...b),
    db.prepare(
      `SELECT b.ma_lk AS ma, COUNT(*) AS n, MIN(b.ten_lk) AS ten_cu FROM thieu_hang_bh b
       WHERE ${thbDangMoSql("b")} AND ${tenDanhMucSql("b.ma_lk")} IS NOT NULL AND b.ten_lk IS NOT ${tenDanhMucSql("b.ma_lk")} ${LOC_MA("b.ma_lk", mas)} GROUP BY b.ma_lk`,
    ).bind(...b),
    db.prepare(`SELECT ma_lk AS ma, COUNT(DISTINCT phieu) AS n FROM (${lechChuaCanhBaoSql}) WHERE 1 ${LOC_MA("ma_lk", mas)} GROUP BY ma_lk`).bind(...b),
  ]);
  const theoMa = new Map<string, Omit<MaLech, "ten_moi" | "gia" | "cap_nhat">>();
  const lay = (ma: string) => {
    if (!theoMa.has(ma)) theoMa.set(ma, { ma, ten_cu: null, so_ten_cu: 0, gia_cu_min: null, gia_cu_max: null, don_ten: 0, don_gia: 0, don_doi: 0, ticket: 0, phieu_tinh_lai: 0, phieu_khoa: 0, giu: 0 });
    return theoMa.get(ma)!;
  };
  for (const r of don.results as unknown as (Omit<MaLech, "ticket" | "phieu_khoa">)[]) if (r.don_doi > 0 || r.giu > 0) Object.assign(lay(r.ma), r);
  for (const r of ticket.results as unknown as { ma: string; n: number; ten_cu: string | null }[]) { const x = lay(r.ma); x.ticket = r.n; x.ten_cu ??= r.ten_cu; x.so_ten_cu ||= 1; }
  for (const r of khoa.results as unknown as { ma: string; n: number }[]) lay(r.ma).phieu_khoa = r.n;
  const con = [...theoMa.values()].filter((x) => x.don_doi + x.ticket + x.phieu_khoa > 0);
  if (!con.length) return [];
  const { results: dm } = await db.prepare(
    `SELECT ma_linh_kien AS ma, ${tenDanhMucSql("lk.ma_linh_kien")} AS ten, gia_ban AS ny, gia_tri_cong_no AS ktv, gia_du_phong AS dp, CASE WHEN nhom_lk = 'b2b' THEN gia_eu END AS eu, ngay_cap_nhat AS cap_nhat
     FROM linh_kien lk WHERE ma_linh_kien IN (SELECT value FROM json_each(?))`,
  ).bind(JSON.stringify(con.map((x) => x.ma))).all<{ ma: string; ten: string; cap_nhat: string | null } & BoGia>();
  const dmMap = new Map(dm.map((r) => [r.ma, r]));
  return con.flatMap((x) => {
    const l = dmMap.get(x.ma);
    return l ? [{ ...x, ten_moi: l.ten, gia: { ny: l.ny, ktv: l.ktv, dp: l.dp, eu: l.eu }, cap_nhat: l.cap_nhat }] : [];
  }).sort((a, b) => b.don_doi - a.don_doi || a.ma.localeCompare(b.ma));
}

/** So phieu tinh thu toi da trong 1 lan xem truoc (moi phieu vai truy van D1). */
const TOI_DA_XEM = 60;

/** Xem truoc: phieu nao doi tien (tinh thu, KHONG ghi), KTV nao phai chuyen bo sung, phieu nao chi canh bao Ke toan. */
export async function xemTruocDongBo(db: D1Database, mas: string[]) {
  const ds = await dsLechDanhMuc(db, mas);
  const js = JSON.stringify(mas);
  const maGia = JSON.stringify(ds.filter((x) => x.don_gia > 0).map((x) => x.ma));
  const { results: phieu } = await db.prepare(
    `SELECT p.id, p.nguoi_nhan_hang AS ktv, p.so_tien_can_chuyen AS tien_cu, p.trang_thai_chuyen_tien AS tt,
            (SELECT json_group_array(pd.dat_don_hang_id) FROM phieu_xuat_kho_dong pd WHERE pd.phieu_xuat_kho_id = p.id) AS dons
     FROM phieu_xuat_kho p
     WHERE p.trang_thai_hien_tai = 'Dang tao phieu' AND COALESCE(p.loai_don, '') <> 'tra_hang' AND p.doi_tac_ma IS NULL AND NOT ${pxkDaKhoaTienSql("p")}
       AND p.nguoi_nhan_hang IN (SELECT d.nguoi_nhan_hang FROM dat_don_hang d JOIN linh_kien lk ON lk.ma_linh_kien = d.ma_lk
             WHERE d.ma_lk IN (SELECT value FROM json_each(?)) AND d.gia_chot IS NULL AND ${donChuaKhoaSql("d")} AND d.gia_de_xuat IS NOT lk.gia_ban)
     ORDER BY p.ngay_tao LIMIT ?`,
  ).bind(maGia, TOI_DA_XEM + 1).all<{ id: string; ktv: string | null; tien_cu: number | null; tt: string | null; dons: string }>();
  const doi: { id: string; ktv: string | null; tien_cu: number; tien_moi: number; bo_sung: number }[] = [];
  for (const p of phieu.slice(0, TOI_DA_XEM)) {
    const moi = (await tinhToanPxk(db, JSON.parse(p.dons) as string[])).total;
    const cu = p.tien_cu ?? 0;
    if (moi !== cu) doi.push({ id: p.id, ktv: p.ktv, tien_cu: cu, tien_moi: moi, bo_sung: p.tt === "KTV da chuyen" ? moi - cu : 0 });
  }
  const { results: canhBao } = await db.prepare(
    `SELECT l.phieu AS id, p.nguoi_nhan_hang AS ktv, COUNT(*) AS so_don, SUM((l.moi - l.ap) * COALESCE(d.so_luong_thuc_xuat, d.so_luong_de_xuat)) AS chenh
     FROM (${lechChuaCanhBaoSql}) l JOIN phieu_xuat_kho p ON p.id = l.phieu JOIN dat_don_hang d ON d.id = l.don
     WHERE l.ma_lk IN (SELECT value FROM json_each(?)) GROUP BY l.phieu ORDER BY l.phieu`,
  ).bind(js).all<{ id: string; ktv: string | null; so_don: number; chenh: number }>();
  const tong = (k: "don_doi" | "don_ten" | "don_gia" | "ticket" | "giu") => ds.reduce((s, x) => s + x[k], 0);
  return { ma: ds.length, don: tong("don_doi"), don_ten: tong("don_ten"), don_gia: tong("don_gia"), ticket: tong("ticket"), giu: tong("giu"), phieu_doi_tien: doi, chua_tinh_het: phieu.length > TOI_DA_XEM, canh_bao: canhBao };
}

/** Dong bo cac ma da tick: ten + gia don chua chot / chua khoa, tinh lai phieu, canh bao Ke toan. Chay lai lan 2 khong doi gi. */
export async function dongBoLech(env: Env, db: D1Database, mas: string[], nguoi: string) {
  const ds = await dsLechDanhMuc(db, mas);
  if (!ds.length) return { ma: 0, don: 0, ticket: 0, phieu_doi_tien: 0, bao_ktv: 0, canh_bao: 0, ktv_cho: 0 };
  // Gia cu = gia chup tren don (lay gia cao nhat neu nhieu don khac gia); gia KTV / du phong cu khong luu tren don -> coi nhu khong doi.
  const gia: MaDoiGia[] = ds.filter((x) => x.don_gia > 0).map((x) => ({ ma: x.ma, cu: { ...x.gia, ny: x.gia_cu_max }, moi: x.gia }));
  const coGia = new Set(gia.map((x) => x.ma));
  const chiCanhBao = ds.filter((x) => x.phieu_khoa > 0 && !coGia.has(x.ma)).map((x) => ({ ma: x.ma, moi: JSON.stringify(x.gia) }));
  await db.batch([
    ...lenhDongBoTen(db, ds.filter((x) => x.don_ten + x.ticket > 0).map((x) => x.ma), nguoi),
    ...lenhDoiGia(db, gia, nguoi, false),
    ...(chiCanhBao.length ? lenhCanhBaoGia(db, JSON.stringify(chiCanhBao), nguoi) : []),
  ]);
  const kq = await xuLyGiaDoi(env, db);
  return {
    ma: ds.length, don: ds.reduce((s, x) => s + x.don_doi, 0), ticket: ds.reduce((s, x) => s + x.ticket, 0),
    phieu_doi_tien: kq.phieu, bao_ktv: kq.bao, canh_bao: ds.reduce((s, x) => s + x.phieu_khoa, 0), ktv_cho: kq.con,
  };
}
