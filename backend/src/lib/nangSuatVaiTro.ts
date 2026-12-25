import { nowVN } from "./vnTime";
import { tenNguoiMap } from "./tenNguoi";
import { gioLv, thangRange } from "./kpiKho";
import { NGUOI_MAY } from "./tuDongHoa";
import {
  BUOC_VI_PHAM, TRANG_THAI_THAT, docCauHinh, tachKhoang, tinhHan,
  type BoPhan, type BuocViPham, type Khoang, type LogRow,
} from "./viPham";

// "BC KPIs tháng" > tab "Năng suất theo vai trò" (2026-12-10, v1.615 — chu he thong: "thêm 1 tab nữa báo cáo năng suất xử lý theo từng vai trò
// (đếm theo số đơn xử lý cho từng luồng) ví dụ kế toán: tháng 11: tổng xử lý thao tác: 100, duyệt phiếu 80, từ chối 10... tốc độ trong sla: 80%,
// số đơn quá hạn không giải trình: 10").
// Dung lai DUNG cac buoc SLA cua module Vi pham (lib/viPham.ts BUOC_VI_PHAM + cau hinh sla_buoc) -> 1 "luot xu ly" = 1 lan don / ticket / phieu
// ROI 1 buoc (khoang "dang o trang thai X" cat tu log bang tachKhoang, cung cach quet vi pham) trong thang. Tinh truc tiep (khong luu ban chup).
//  - Ket qua: tu choi (TU_CHOI) / bi huy khi dang cho (HUY - KHONG tinh la luot xu ly cua bo phan) / con lai = duyet - hoan thanh buoc.
//  - Trong SLA: roi buoc <= han (moc vao + so gio cau hinh, gio lam viec tru khi buoc tinh 24/7). Buoc dang tat SLA -> khong xet.
//  - Qua han: tra bang vi_pham (buoc + doi tuong + moc vao): Da giai trinh / Cho giai trinh / con lai (Ton CEO, hoac khong co dong ghi nhan)
//    = "Quá hạn không giải trình".

const TU_CHOI = new Set(["TN tu choi", "Tu choi", "Mua hang tu choi", "Kho tu choi sai TT", "Ke toan huy", "Ke toan tu choi bang chung", "GS tu choi"]);
const HUY = new Set(["Da huy", "Da huy bo"]);

export const VAI_TRO_NANG_SUAT: { ten: string; boPhan: BoPhan[] }[] = [
  { ten: "Kế toán", boPhan: ["tn", "ke_toan"] },
  { ten: "Kho", boPhan: ["kho"] },
  { ten: "Mua hàng", boPhan: ["mua_hang"] },
  { ten: "QC", boPhan: ["qc"] },
  { ten: "Giám sát", boPhan: ["gs"] },
  { ten: "Trưởng bộ phận DVBH", boPhan: ["tbp"] },
];
const vaiTroCua = (bp: BoPhan) => VAI_TRO_NANG_SUAT.find((v) => v.boPhan.includes(bp))!.ten;

export type KetQuaLuot = "Duyệt / hoàn thành" | "Từ chối" | "Bị hủy khi chờ";
export type GiaiTrinhLuot = "Đã giải trình" | "Chờ giải trình" | "Không giải trình" | null;

export interface LuotXuLy {
  vai_tro: string; buoc: string; ten_buoc: string; doi_tuong: string; doi_tuong_id: string;
  vao_luc: string; xu_ly_luc: string; trang_thai_sau: string; ket_qua: KetQuaLuot;
  nguoi_xu_ly: string | null; han: string | null; gio_lv: number | null;
  trong_sla: boolean | null; giai_trinh: GiaiTrinhLuot;
}
export interface NangSuatPayload {
  thang: string; tu: string; den: string; tao_luc: string;
  buoc: { ma: string; ten: string; vai_tro: string; so_gio: number | null; tinh_cuoi_tuan: boolean }[];
  luot: LuotXuLy[];
}

type NguonLog = keyof typeof TRANG_THAI_THAT;
const FK: Record<NguonLog, string> = {
  dat_don_hang_log: "dat_don_hang_id", tra_hang_log: "dat_don_hang_id", thieu_lk_log: "thieu_lk_id", phieu_xuat_kho_log: "phieu_xuat_kho_id",
  thieu_hang_bh_log: "thieu_hang_bh_id", // 16/12/2026: nguồn phụ SLA THB — báo cáo năng suất chỉ đọc nguồn chính của bước (chưa tính THB)
};

/** Khoang roi buoc trong [tu, den) cua 1 nguon log (doc toan bo log < den cua cac thuc the co log trong thang). */
async function khoangNguon(db: D1Database, nguon: NguonLog, tu: string, den: string): Promise<Khoang[]> {
  const fk = FK[nguon];
  const coDon = nguon === "dat_don_hang_log" || nguon === "tra_hang_log";
  const rows =
    (
      await db
        .prepare(
          `SELECT l.${fk} AS fk, l.id, l.trang_thai, l.nguoi_xu_ly, l.ngay_xu_ly, NULL AS ghi_chu
                  ${coDon ? ", d.loai_don, d.ngay_tao" : ", NULL AS loai_don, NULL AS ngay_tao"}
           FROM ${nguon} l ${coDon ? `JOIN dat_don_hang d ON d.id = l.${fk}` : ""}
           WHERE l.${fk} IN (SELECT DISTINCT ${fk} FROM ${nguon} WHERE ngay_xu_ly >= ?1 AND ngay_xu_ly < ?2) AND l.ngay_xu_ly < ?2
           ORDER BY l.${fk}, l.id`,
        )
        .bind(tu, den)
        .all<LogRow & { loai_don: string | null; ngay_tao: string | null }>()
    ).results ?? [];
  const theoFk = new Map<string, typeof rows>();
  for (const r of rows) {
    if (nguon === "dat_don_hang_log" && r.loai_don === "tra_hang") continue;
    if (nguon === "tra_hang_log" && r.loai_don !== "tra_hang") continue;
    const a = theoFk.get(r.fk) ?? [];
    a.push(r);
    theoFk.set(r.fk, a);
  }
  const that = TRANG_THAI_THAT[nguon];
  const out: Khoang[] = [];
  for (const [id, ds] of theoFk) {
    // Don tra hang tao thang (khong co log buoc dau) -> "Cho ke toan duyet mem" bat dau tu ngay_tao (cung quy tac quet vi pham).
    let mocDau: { trangThai: string; luc: string } | null = null;
    if (nguon === "tra_hang_log" && ds[0]?.ngay_tao) {
      const dau = ds.find((r) => that.has(r.trang_thai));
      if (!dau || dau.trang_thai !== "Cho ke toan duyet mem") mocDau = { trangThai: "Cho ke toan duyet mem", luc: ds[0].ngay_tao };
    }
    for (const k of tachKhoang(id, ds, that, mocDau)) if (k.ketThuc && k.ketThuc >= tu && k.ketThuc < den) out.push(k);
  }
  return out;
}

export async function tinhNangSuat(db: D1Database, thang: string): Promise<NangSuatPayload> {
  const r = thangRange(thang);
  const tu = `${r.tu} 00:00:00`;
  const now = nowVN();
  const den = `${r.den} 00:00:00` < now ? `${r.den} 00:00:00` : now;
  const cfg = await docCauHinh(db);

  // gs_xac_nhan_may (15/12/2026) KHONG phai bang log dang chung -> doc rieng ben duoi (sua 2026-12-17, v1.635: truoc do lot vao vong nay
  // -> "SELECT l.undefined FROM gs_xac_nhan_may" -> tab bao INTERNAL_ERROR).
  const nguons = [...new Set(BUOC_VI_PHAM.filter((b) => b.nguon !== "khoan_chuyen_tien" && b.nguon !== "gs_xac_nhan_may").map((b) => b.nguon as NguonLog))];
  const [khoangs, chuyenTien, viPham, gsMay] = await Promise.all([
    Promise.all(nguons.map((n) => khoangNguon(db, n, tu, den).then((ks) => ({ n, ks })))),
    db
      .prepare(
        `SELECT phieu_xuat_kho_id AS fk, ktv_bao_chuyen_luc AS moc, duyet_luc, nguoi_duyet, trang_thai FROM khoan_chuyen_tien
         WHERE lich_su = 0 AND ktv_bao_chuyen_luc IS NOT NULL AND trang_thai IN ('Da duyet', 'Tu choi') AND duyet_luc >= ? AND duyet_luc < ?`,
      )
      .bind(tu, den)
      .all<{ fk: string; moc: string; duyet_luc: string; nguoi_duyet: string | null; trang_thai: string }>(),
    db
      .prepare("SELECT buoc, doi_tuong_id, moc_vao, trang_thai FROM vi_pham WHERE ket_thuc_luc >= ? AND ket_thuc_luc < ?")
      .bind(tu, den)
      .all<{ buoc: string; doi_tuong_id: string; moc_vao: string; trang_thai: string }>(),
    // GS xac nhan may: 1 luot = 1 lan GS xac nhan / tu choi phieu trong thang (cung khoang quetGsMay; doi tuong = ma phieu khovan nhu vi_pham).
    db
      .prepare(
        `SELECT p.ma_phieu AS fk, l.moc, l.luc, l.nguoi, l.trang_thai FROM gs_xac_nhan_may_log l JOIN gs_xac_nhan_may p ON p.id = l.phieu_id
         WHERE l.trang_thai IN ('GS da xac nhan', 'GS tu choi') AND l.luc >= ? AND l.luc < ?`,
      )
      .bind(tu, den)
      .all<{ fk: string; moc: string; luc: string; nguoi: string | null; trang_thai: string }>(),
  ]);
  const vp = new Map((viPham.results ?? []).map((v) => [`${v.buoc}|${v.doi_tuong_id}|${v.moc_vao}`, v.trang_thai]));

  const luot: (Omit<LuotXuLy, "nguoi_xu_ly"> & { email: string | null })[] = [];
  const them = (b: BuocViPham, k: Khoang) => {
    if (k.nguoiXuLy === NGUOI_MAY) return; // TDH-048: viec may lam khong phai nang suat cua vai tro (khoang van cat -> buoc sau tinh gio dung)
    const sau = k.trangThaiSau ?? "";
    const ket_qua: KetQuaLuot = TU_CHOI.has(sau) ? "Từ chối" : HUY.has(sau) ? "Bị hủy khi chờ" : "Duyệt / hoàn thành";
    const c = cfg.get(b.ma);
    const han = c && c.bat_tat ? tinhHan(k.moc, c.so_gio, !!c.tinh_cuoi_tuan) : null;
    const trong_sla = ket_qua === "Bị hủy khi chờ" || !han ? null : k.ketThuc! <= han;
    let giai_trinh: GiaiTrinhLuot = null;
    if (trong_sla === false) {
      const tt = vp.get(`${b.ma}|${k.fk}|${k.moc}`);
      giai_trinh = tt === "Da giai trinh" ? "Đã giải trình" : tt === "Cho giai trinh" ? "Chờ giải trình" : "Không giải trình";
    }
    luot.push({
      vai_tro: vaiTroCua(b.boPhan), buoc: b.ma, ten_buoc: b.ten, doi_tuong: b.doiTuong, doi_tuong_id: k.fk,
      vao_luc: k.moc, xu_ly_luc: k.ketThuc!, trang_thai_sau: sau, ket_qua, email: k.nguoiXuLy, han,
      gio_lv: gioLv(k.moc, k.ketThuc), trong_sla, giai_trinh,
    });
  };
  for (const { n, ks } of khoangs) {
    const theoTt = new Map(BUOC_VI_PHAM.filter((b) => b.nguon === n).map((b) => [b.trangThai, b]));
    for (const k of ks) {
      const b = theoTt.get(k.trangThai);
      if (b) them(b, k);
    }
  }
  const bGsMay = BUOC_VI_PHAM.find((b) => b.nguon === "gs_xac_nhan_may");
  if (bGsMay) {
    for (const x of gsMay.results ?? []) {
      them(bGsMay, { fk: x.fk, trangThai: bGsMay.trangThai, moc: x.moc, ketThuc: x.luc, nguoiXuLy: x.nguoi, ghiChuKetThuc: null, trangThaiSau: x.trang_thai });
    }
  }
  const bTien = BUOC_VI_PHAM.find((b) => b.nguon === "khoan_chuyen_tien")!;
  for (const x of chuyenTien.results ?? []) {
    them(bTien, {
      fk: x.fk, trangThai: bTien.trangThai, moc: x.moc, ketThuc: x.duyet_luc, nguoiXuLy: x.nguoi_duyet, ghiChuKetThuc: null,
      trangThaiSau: x.trang_thai === "Da duyet" ? "Ke toan da duyet tien" : "Ke toan tu choi bang chung",
    });
  }

  const ten = await tenNguoiMap(db, [...new Set(luot.map((l) => l.email).filter((e): e is string => !!e))]);
  const thuTu = new Map(BUOC_VI_PHAM.map((b, i) => [b.ma, i]));
  const ds: LuotXuLy[] = luot
    .map(({ email, ...l }) => ({ ...l, nguoi_xu_ly: email ? ten.get(email) ?? email : null }))
    .sort((a, b) => thuTu.get(a.buoc)! - thuTu.get(b.buoc)! || a.xu_ly_luc.localeCompare(b.xu_ly_luc));
  return {
    thang, tu, den, tao_luc: now,
    buoc: BUOC_VI_PHAM.map((b) => {
      const c = cfg.get(b.ma);
      return { ma: b.ma, ten: b.ten, vai_tro: vaiTroCua(b.boPhan), so_gio: c && c.bat_tat ? c.so_gio : null, tinh_cuoi_tuan: !!c?.tinh_cuoi_tuan };
    }),
    luot: ds,
  };
}
