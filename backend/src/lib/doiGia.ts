import type { Env } from "../types";
import { nowVN } from "./vnTime";
import { ganLoaiChietKhauDonChuaPxk, pxkDaKhoaTienSql, taiTinhPxk } from "./pxkRecalculate";
import { KE_TOAN_DA_CHOT_TIEN_SQL } from "./quyKtv";
import { notifyWorkflowTask } from "./taskNotify";
import { lenhCanhBaoGia } from "./canhBaoGia";

// GIA DANH MUC DOI -> DON / PHIEU CHUA KHOA TIEN DOI THEO NGAY (TDH-065 phan 3, BRD thiet-ke/dong-bo-ten-lk.html buoc 1 - 2).
//  1. lenhDoiGia(): them vao CUOI batch vua doi gia danh muc - ghi Lich su ma, doi gia chup tren don chua khoa, xep KTV vao hang doi.
//  2. xuLyGiaDoi(): tinh lai phieu chua khoa cua tung KTV; KTV da chuyen ma tien tang -> ve "Cho KTV chuyen" + ghi ly do len phieu + bao KTV.
// Phieu DA khoa tien khong doi (gia_khoa, phan 2) - goi khoaDonGiaTruocKhiDoiGia() TRUOC batch doi gia.

export interface BoGia {
  ny: number | null;
  ktv: number | null;
  dp: number | null;
  eu?: number | null; // Gia EU - CHI ghi cho LK B2B (nhom duy nhat tinh tien theo gia nay, v1.652)
}
export interface MaDoiGia {
  ma: string;
  cu: BoGia;
  moi: BoGia;
}

/** Noi dung cot phieu_xuat_kho.gia_doi. Ban sao kieu o FE: datMuaLinhKien/GiaDoiPhieu.tsx. */
export interface GiaDoiPhieu {
  luc: string;
  tien_cu: number;
  tien_moi: number;
  da_chuyen: number | null;
  da_tra?: number; // da_thanh_toan cua phieu luc KTV bao chuyen - quy tru them sau do thi giam phan phai bo sung
  bo_sung: number; // > 0 KTV phai chuyen them; < 0 phan thua se vao quy khi Ke toan duyet
  ngay_chuyen: string | null;
  xong?: number; // 1 = KTV da xac nhan chuyen lai
  dong: { ma: string; ten: string | null; sl: number; cu: number | null; moi: number | null; loai: "NY" | "KTV" | "dự phòng" | "EU" }[]; // rong = tien doi vi moc chiet khau
}

export const doiGiaThat = (d: MaDoiGia) => (d.cu.ny ?? null) !== (d.moi.ny ?? null) || (d.cu.ktv ?? null) !== (d.moi.ktv ?? null) || (d.cu.dp ?? null) !== (d.moi.dp ?? null)
  || (d.cu.eu ?? null) !== (d.moi.eu ?? null);

const NHOM_TINH_TIEN = (a: string) => `(${a}.loai_don = 'mua' OR (${a}.loai_don = 'cong_no' AND instr(COALESCE(${a}.loai_de_xuat, ''), 'TRỪ CÔNG NỢ') > 0
  AND instr(COALESCE(${a}.loai_de_xuat, ''), 'TRỪ CÔNG NỢ - SỬA CHỮA') = 0))`;

/** Don CHUA khoa tien: chua huy / tu choi, khong phai don app Sua chua / tra hang / doi tac (gia niem yet luc tao), khong nam trong phieu da khoa. */
export const donChuaKhoaSql = (a: string) => `(${a}.nguon_ngoai IS NULL AND ${a}.doi_tac_ma IS NULL AND ${a}.loai_don <> 'tra_hang'
  AND COALESCE(${a}.trang_thai_hien_tai, '') NOT IN ('TN tu choi', 'Tu choi', 'Da huy')
  AND NOT EXISTS (SELECT 1 FROM phieu_xuat_kho_dong dgpd JOIN phieu_xuat_kho dgp ON dgp.id = dgpd.phieu_xuat_kho_id
                  WHERE dgpd.dat_don_hang_id = ${a}.id AND ${pxkDaKhoaTienSql("dgp")}))`;

/** `ghiLogDoiGia` = false khi noi goi da tu ghi dong "Gia tam" / "Gop ma". */
export function lenhDoiGia(db: D1Database, ds: MaDoiGia[], nguoi: string | null, ghiLogDoiGia = true): D1PreparedStatement[] {
  const doi = ds.filter(doiGiaThat);
  if (!doi.length) return [];
  const js = JSON.stringify(doi.map((d) => ({ ma: d.ma, cu: JSON.stringify(d.cu), moi: JSON.stringify(d.moi) })));
  const NGUON = "(SELECT json_extract(value, '$.ma') AS ma, json_extract(value, '$.cu') AS cu, json_extract(value, '$.moi') AS moi FROM json_each(?))";
  const now = nowVN();
  const LECH = `d.gia_chot IS NULL AND ${donChuaKhoaSql("d")} AND d.gia_de_xuat IS NOT (SELECT gia_ban FROM linh_kien WHERE ma_linh_kien = d.ma_lk)`;
  return [
    ...(ghiLogDoiGia
      ? [db.prepare(`INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, gia_cu, gia_moi, nguoi_thuc_hien, thoi_gian) SELECT ma, 'Doi gia gia88', cu, moi, ?, ? FROM ${NGUON}`).bind(nguoi, now, js)]
      : []),
    // Dem truoc khi sua: don doi gia, phieu se tinh lai, phieu da khoa (chua chot xong) giu gia cu.
    db.prepare(
      `INSERT INTO linh_kien_log (ma_linh_kien, hanh_dong, gia_cu, gia_moi, so_don, ghi_chu, nguoi_thuc_hien, thoi_gian)
       SELECT ma, 'Dong bo gia don', cu, moi, n_don, n_don || ' đơn chưa khoá tiền, ' || n_phieu || ' phiếu tính lại tiền, ' || n_khoa || ' phiếu đã khoá giữ giá cũ', ?, ?
       FROM (SELECT g.ma, g.cu, g.moi,
               (SELECT COUNT(*) FROM dat_don_hang d WHERE d.ma_lk = g.ma AND ${LECH}) AS n_don,
               (SELECT COUNT(DISTINCT p.id) FROM dat_don_hang d JOIN phieu_xuat_kho_dong pd ON pd.dat_don_hang_id = d.id JOIN phieu_xuat_kho p ON p.id = pd.phieu_xuat_kho_id
                WHERE d.ma_lk = g.ma AND d.gia_chot IS NULL AND ${NHOM_TINH_TIEN("d")} AND p.trang_thai_hien_tai = 'Dang tao phieu' AND ${donChuaKhoaSql("d")}) AS n_phieu,
               (SELECT COUNT(DISTINCT p.id) FROM dat_don_hang d JOIN phieu_xuat_kho_dong pd ON pd.dat_don_hang_id = d.id JOIN phieu_xuat_kho p ON p.id = pd.phieu_xuat_kho_id
                WHERE d.ma_lk = g.ma AND d.gia_chot IS NULL AND d.doi_tac_ma IS NULL AND ${NHOM_TINH_TIEN("d")} AND p.trang_thai_hien_tai IN ('Dang tao phieu', 'Cho ke toan') AND ${pxkDaKhoaTienSql("p")}) AS n_khoa
             FROM ${NGUON} g)
       WHERE n_don + n_phieu + n_khoa > 0`,
    ).bind(nguoi, now, js),
    db.prepare(
      `UPDATE dat_don_hang SET gia_de_xuat = (SELECT gia_ban FROM linh_kien WHERE ma_linh_kien = dat_don_hang.ma_lk)
       WHERE id IN (SELECT d.id FROM dat_don_hang d WHERE d.ma_lk IN (SELECT ma FROM ${NGUON}) AND ${LECH})`,
    ).bind(js),
    ...lenhCanhBaoGia(db, js, nguoi), // phieu da khoa: giu gia, canh bao Ke toan (phan 4)
    // KTV can tinh lai: co don chua khoa, va don dung ma nay nam cung ngay / trong phieu chua chot (gia tri don do vao moc chiet khau 200k / 500k).
    db.prepare(
      `INSERT INTO gia_doi_cho_tinh (nguoi_nhan_hang, ma_lk, gia_cu, gia_moi, nguoi, luc)
       SELECT DISTINCT o.nguoi_nhan_hang, g.ma, g.cu, g.moi, ?, ? FROM ${NGUON} g JOIN dat_don_hang o ON o.ma_lk = g.ma
       WHERE o.nguoi_nhan_hang IS NOT NULL AND ${NHOM_TINH_TIEN("o")} AND o.trang_thai_hien_tai NOT IN ('TN tu choi', 'Da huy')
         AND EXISTS (SELECT 1 FROM dat_don_hang u WHERE u.nguoi_nhan_hang = o.nguoi_nhan_hang AND ${NHOM_TINH_TIEN("u")} AND ${donChuaKhoaSql("u")}
           AND (substr(u.ngay_tao, 1, 10) = substr(o.ngay_tao, 1, 10)
             OR EXISTS (SELECT 1 FROM phieu_xuat_kho_dong pm JOIN phieu_xuat_kho pp ON pp.id = pm.phieu_xuat_kho_id
                        WHERE pm.dat_don_hang_id = o.id AND pp.chot_ke_toan_luc IS NULL AND pp.trang_thai_hien_tai <> 'Ke toan huy')))
       ON CONFLICT (nguoi_nhan_hang, ma_lk) DO UPDATE SET gia_moi = excluded.gia_moi, nguoi = excluded.nguoi, luc = excluded.luc`,
    ).bind(nguoi, now, js),
  ];
}

const so = (n: number | null | undefined) => (n == null ? "trống" : n.toLocaleString("vi-VN"));
/** "2003031088 đổi 381.000 → 395.000" - uu tien gia niem yet, khong doi thi gia KTV / du phong. */
function dongDoiGia(ma: string, cu: BoGia, moi: BoGia): Pick<GiaDoiPhieu["dong"][number], "ma" | "cu" | "moi" | "loai"> {
  if ((cu.eu ?? null) !== (moi.eu ?? null)) return { ma, cu: cu.eu ?? null, moi: moi.eu ?? null, loai: "EU" }; // LK B2B: gia dang ap
  if ((cu.ny ?? null) !== (moi.ny ?? null)) return { ma, cu: cu.ny, moi: moi.ny, loai: "NY" };
  if ((cu.ktv ?? null) !== (moi.ktv ?? null)) return { ma, cu: cu.ktv, moi: moi.ktv, loai: "KTV" };
  return { ma, cu: cu.dp, moi: moi.dp, loai: "dự phòng" };
}
export const moTaDoiGia = (dong: GiaDoiPhieu["dong"]) =>
  dong.length
    ? `giá danh mục ${dong.slice(0, 3).map((d) => `${d.ma}${d.loai === "NY" ? "" : ` (giá ${d.loai})`} đổi ${so(d.cu)} → ${so(d.moi)}`).join("; ")}${dong.length > 3 ? ` và ${dong.length - 3} mã khác` : ""}`
    : "giá linh kiện của đơn khác cùng ngày đổi làm thay đổi mức chiết khấu";

/** So KTV da chuyen that khi gia GIAM sau luc chuyen (> so con phai chuyen) - mac dinh "thực nhận" khi Ke toan duyet, de phan thua vao quy KTV. Ban sao FE: GiaDoiPhieu.tsx. */
export function tienDaBaoChuyen(json: string | null): number {
  const g = docGiaDoi(json);
  return g && !g.xong && g.da_chuyen != null && g.bo_sung < 0 ? g.da_chuyen - (g.da_tra ?? 0) : 0;
}

function docGiaDoi(json: string | null): GiaDoiPhieu | null {
  try {
    return json ? (JSON.parse(json) as GiaDoiPhieu) : null;
  } catch {
    return null;
  }
}

/**
 * Tinh lai cho cac KTV trong hang doi (toi da `toiDa` KTV / lan - D1 gioi han truy van moi request; con lai cron gio sau). Loi 1 KTV khong chan KTV khac:
 * dong cua KTV do o lai hang doi. Tra so phieu doi tien / so KTV con cho.
 */
export async function xuLyGiaDoi(env: Env, db: D1Database, toiDa = 20): Promise<{ phieu: number; bao: number; con: number }> {
  const { results: ktvs } = await db.prepare("SELECT nguoi_nhan_hang AS email, MAX(luc) AS luc FROM gia_doi_cho_tinh GROUP BY nguoi_nhan_hang ORDER BY MIN(luc) LIMIT ?")
    .bind(toiDa).all<{ email: string; luc: string }>();
  let phieu = 0, bao = 0;
  for (const k of ktvs) {
    try {
      const { results: mas } = await db.prepare("SELECT ma_lk, gia_cu, gia_moi, nguoi FROM gia_doi_cho_tinh WHERE nguoi_nhan_hang = ?").bind(k.email)
        .all<{ ma_lk: string; gia_cu: string; gia_moi: string; nguoi: string | null }>();
      const theoMa = new Map(mas.map((m) => [m.ma_lk, dongDoiGia(m.ma_lk, JSON.parse(m.gia_cu) as BoGia, JSON.parse(m.gia_moi) as BoGia)]));
      const nguoi = mas.find((m) => m.nguoi)?.nguoi ?? null;
      const { results: pxks } = await db
        .prepare(`SELECT id FROM phieu_xuat_kho p WHERE p.nguoi_nhan_hang = ? AND p.trang_thai_hien_tai = 'Dang tao phieu' AND NOT ${KE_TOAN_DA_CHOT_TIEN_SQL("p")}`)
        .bind(k.email).all<{ id: string }>();
      for (const { id } of pxks) {
        const kq = await tinhLaiPhieu(db, id, theoMa, nguoi);
        if (!kq) continue;
        phieu++;
        if (kq.thongBao) {
          bao++;
          await notifyWorkflowTask(env, db, { cat1Emails: [k.email], otherRoles: [], emailGsList: [], pastActors: [], linkType: "phieu_xuat_kho", linkId: id, ...kq.thongBao })
            .catch((err) => console.error("[xuLyGiaDoi] bao KTV", id, err));
        }
      }
      await ganLoaiChietKhauDonChuaPxk(db, k.email); // don chua vao phieu: nhan chiet khau du kien theo gia moi
      await db.prepare("DELETE FROM gia_doi_cho_tinh WHERE nguoi_nhan_hang = ? AND luc <= ?").bind(k.email, k.luc).run();
    } catch (err) {
      console.error("[xuLyGiaDoi]", k.email, err);
      // Day xuong cuoi hang de 1 KTV loi khong chan cac KTV sau.
      await db.prepare("UPDATE gia_doi_cho_tinh SET luc = ? WHERE nguoi_nhan_hang = ?").bind(nowVN(), k.email).run().catch(() => undefined);
    }
  }
  const con = await db.prepare("SELECT COUNT(DISTINCT nguoi_nhan_hang) AS n FROM gia_doi_cho_tinh").first<{ n: number }>();
  return { phieu, bao, con: con?.n ?? 0 };
}

type Pxk = { nguoi_tao: string; tien: number | null; da_tra: number; tt: string | null; ngay: string | null; gia_doi: string | null };
const docPxk = (db: D1Database, id: string) =>
  db.prepare("SELECT nguoi_tao, so_tien_can_chuyen AS tien, COALESCE(da_thanh_toan, 0) AS da_tra, trang_thai_chuyen_tien AS tt, ngay_ktv_chuyen AS ngay, gia_doi FROM phieu_xuat_kho WHERE id = ?").bind(id).first<Pxk>();

/** Tinh lai 1 phieu chua khoa. null = tien khong doi. */
async function tinhLaiPhieu(
  db: D1Database, id: string, theoMa: Map<string, ReturnType<typeof dongDoiGia>>, nguoi: string | null,
): Promise<{ thongBao: { title: string; body: string } | null } | null> {
  const truoc = await docPxk(db, id);
  if (!truoc) return null;
  const { results: dongPhieu } = await db
    .prepare(
      `SELECT d.ma_lk AS ma, MAX(d.ten_lk_snapshot) AS ten, SUM(COALESCE(d.so_luong_thuc_xuat, d.so_luong_de_xuat)) AS sl FROM phieu_xuat_kho_dong pd JOIN dat_don_hang d ON d.id = pd.dat_don_hang_id
       WHERE pd.phieu_xuat_kho_id = ? AND d.gia_chot IS NULL GROUP BY d.ma_lk`,
    )
    .bind(id).all<{ ma: string; ten: string | null; sl: number }>();
  const dong = dongPhieu.flatMap((d) => (theoMa.has(d.ma) ? [{ ...theoMa.get(d.ma)!, ten: d.ten, sl: d.sl }] : []));
  // So KTV da bao chuyen: phieu dang "KTV đã chuyển", hoac da bi day ve "Chờ KTV chuyển" boi mot lan doi gia truoc ma KTV chua kip chuyen them.
  const cu = docGiaDoi(truoc.gia_doi);
  const choBoSung = truoc.tt === "Cho KTV chuyen" && !!cu && !cu.xong && cu.da_chuyen != null;
  const daChuyen = truoc.tt === "KTV da chuyen" ? truoc.tien : choBoSung ? cu!.da_chuyen : null;
  const lyDo = moTaDoiGia(dong);
  // Nguoi ghi log phai la tai khoan that (khoa ngoai) -> viec nen ghi ten nguoi tao phieu, noi dung ghi ro "Hệ thống" (nhu huyMoiPhieuTrongCu).
  await taiTinhPxk(db, id, false, true, nguoi ?? truoc.nguoi_tao, undefined, { lyDo: nguoi ? lyDo : `Hệ thống: ${lyDo}`, daChuyen });
  const sau = await docPxk(db, id);
  if (!sau || (sau.tien ?? 0) === (truoc.tien ?? 0)) return null;
  const tienMoi = sau.tien ?? 0;
  const daTraGoc = (choBoSung ? cu!.da_tra : null) ?? truoc.da_tra;
  const boSung = daChuyen != null ? tienMoi - daChuyen - Math.max(0, sau.da_tra - daTraGoc) : 0;
  const g: GiaDoiPhieu = {
    luc: nowVN(), tien_cu: (choBoSung ? cu!.tien_cu : truoc.tien) ?? 0, tien_moi: tienMoi, da_chuyen: daChuyen, da_tra: daTraGoc, bo_sung: boSung,
    ngay_chuyen: truoc.tt === "KTV da chuyen" ? truoc.ngay : cu?.ngay_chuyen ?? null, dong,
  };
  // Khong con thieu (gia lai giam trong luc cho bo sung, hoac quy cua KTV vua tru du phan tang) -> phieu ve "KTV đã chuyển" cho Ke toan duyet.
  const duLai = daChuyen != null && boSung <= 0 && sau.tt === "Cho KTV chuyen";
  await db.prepare(
    `UPDATE phieu_xuat_kho SET gia_doi = ?${duLai ? ", trang_thai_chuyen_tien = 'KTV da chuyen', ngay_ktv_chuyen = COALESCE(?, ngay_ktv_chuyen)" : ""} WHERE id = ?`,
  ).bind(...(duLai ? [JSON.stringify(g), g.ngay_chuyen, id] : [JSON.stringify(g), id])).run();
  if (daChuyen == null) return { thongBao: null };
  const vnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;
  const viSao = `${lyDo} (${g.luc.slice(8, 10)}/${g.luc.slice(5, 7)})`;
  return {
    thongBao: boSung > 0
      ? { title: `Cần chuyển bổ sung ${vnd(boSung)}`, body: `Cần chuyển bổ sung ${vnd(boSung)} — phiếu ${id}: ${viSao}. Đã chuyển ${vnd(daChuyen)}, cần ${vnd(tienMoi)}.` }
      : { title: "Tiền phiếu giảm do giá linh kiện đổi", body: `Tiền phiếu ${id} giảm: ${viSao}. Đã chuyển ${vnd(daChuyen)}, chỉ cần ${vnd(tienMoi)}${boSung < 0 ? ` — thừa ${vnd(-boSung)} vào quỹ khi Kế toán duyệt` : ""}. Không phải chuyển thêm.` },
  };
}
