/**
 * Cong toc do xu ly cho App Muc tieu (v1.598, 2026-12-06) - yeu cau "Viec nho anh Thai" viec 2 (muctieu.web.app/thiet-ke/viec-nho-anh-thai.html):
 *   GET /api/partner/v1/toc-do?tu=YYYY-MM-DD&den=YYYY-MM-DD -> { rows: [{ loai, buoc, email, ten, so_don, tb_gio, dung_han, tre, ton_ceo }] }
 * Moi dong = 1 nguoi x 1 buoc, gom cac luot ROI BUOC trong [tu, den] (gio VN, ca 2 dau).
 * - Luot = cung nguon voi man "Toc do xu ly" (lib/slaMetrics.ts): chi tinh nguoi PHU TRACH buoc (bo thao tac may tu duyet / Admin lam ho /
 *   nguoi dat tu huy). so_don = da xu ly + tu choi; tb_gio = gio lam viec trung binh (lib/gioLamViec.ts).
 * - dung_han / tre: so moc roi buoc voi han = tinhHan(moc vao, sla_buoc.so_gio, tinh_cuoi_tuan) (lib/viPham.ts - cung cach tinh vi pham).
 *   Buoc dang TAT SLA (bat_tat = 0) -> null.
 * - ton_ceo: so ca vi_pham "Ton CEO" CON KET o buoc (ket_thuc_luc IS NULL) ma nguoi do co ten trong nguoi_phu_trach - tai thoi diem goi.
 * Luu 1 ban / ngay / khoang (precomputed_cache) - quet 2 bang log toan bo nen khong tinh lai moi lan goi.
 */
import { computeDuyetDonTraHangInstances } from "./slaMetrics";
import { docCauHinh, tinhHan } from "./viPham";
import { tenNguoiMap } from "./tenNguoi";
import { nowVN } from "./vnTime";

/** buoc tra ra (ma sla_buoc) -> giai doan bao cao toc do. */
const BUOC_TOC_DO: { loai: "duyet_don" | "tra_hang"; buoc: string; stage: string }[] = [
  { loai: "duyet_don", buoc: "tbp_xac_nhan", stage: "tbp_xac_nhan" },
  { loai: "duyet_don", buoc: "gs_duyet", stage: "gs_duyet_vuot_tran" },
  { loai: "duyet_don", buoc: "tn_duyet", stage: "tn_duyet_don" },
  { loai: "tra_hang", buoc: "th_ke_toan", stage: "th_ke_toan_duyet_mem" },
  { loai: "tra_hang", buoc: "th_kho", stage: "th_kho_xac_nhan" },
  { loai: "tra_hang", buoc: "th_qc", stage: "th_qc_xac_nhan" },
  { loai: "tra_hang", buoc: "th_tn", stage: "th_tn_duyet_tong" },
];

export interface DongTocDo {
  loai: "duyet_don" | "tra_hang";
  buoc: string;
  email: string;
  ten: string | null;
  so_don: number;
  tb_gio: number | null;
  dung_han: number | null;
  tre: number | null;
  ton_ceo: number;
}

export async function tinhTocDoDoiTac(db: D1Database, tu: string, den: string) {
  const denSau = new Date(Date.parse(`${den}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const [ds, cauHinh, tonQ] = await Promise.all([
    computeDuyetDonTraHangInstances(db),
    docCauHinh(db),
    db
      .prepare(
        `SELECT v.buoc, LOWER(j.value) AS email, COUNT(*) AS n FROM vi_pham v, json_each(COALESCE(v.nguoi_phu_trach, '[]')) j
         WHERE v.trang_thai = 'Ton CEO' AND v.ket_thuc_luc IS NULL GROUP BY 1, 2`,
      )
      .all<{ buoc: string; email: string; n: number }>(),
  ]);
  const theoStage = new Map(BUOC_TOC_DO.map((b) => [b.stage, b]));
  const gom = new Map<string, DongTocDo & { tongGio: number }>();
  const lay = (b: (typeof BUOC_TOC_DO)[number], email: string) => {
    const k = `${b.buoc}\u001f${email}`;
    let d = gom.get(k);
    if (!d) {
      const sla = cauHinh.get(b.buoc);
      const coSla = !!sla && sla.bat_tat === 1;
      d = { loai: b.loai, buoc: b.buoc, email, ten: null, so_don: 0, tb_gio: null, dung_han: coSla ? 0 : null, tre: coSla ? 0 : null, ton_ceo: 0, tongGio: 0 };
      gom.set(k, d);
    }
    return d;
  };
  for (const inst of ds) {
    const b = theoStage.get(inst.stageKey);
    if (!b || inst.ngayXuLy < `${tu} 00:00:00` || inst.ngayXuLy >= `${denSau} 00:00:00`) continue;
    const d = lay(b, inst.nguoiXuLy.toLowerCase());
    d.so_don += 1;
    d.tongGio += inst.gioCho;
    const sla = cauHinh.get(b.buoc);
    if (sla && sla.bat_tat === 1) {
      if (inst.ngayXuLy <= tinhHan(inst.batDau, sla.so_gio, sla.tinh_cuoi_tuan === 1)) d.dung_han = (d.dung_han ?? 0) + 1;
      else d.tre = (d.tre ?? 0) + 1;
    }
  }
  const theoBuoc = new Map(BUOC_TOC_DO.map((b) => [b.buoc, b]));
  for (const r of tonQ.results ?? []) {
    const b = theoBuoc.get(r.buoc);
    if (b) lay(b, r.email).ton_ceo += r.n;
  }
  const ten = await tenNguoiMap(db, [...new Set([...gom.values()].map((d) => d.email))]);
  const thuTu = new Map(BUOC_TOC_DO.map((b, i) => [b.buoc, i]));
  const rows: DongTocDo[] = [...gom.values()]
    .map(({ tongGio, ...d }) => ({
      ...d,
      ten: ten.get(d.email) && ten.get(d.email) !== d.email ? ten.get(d.email)! : null,
      tb_gio: d.so_don > 0 ? Math.round((tongGio / d.so_don) * 100) / 100 : null,
    }))
    .sort((a, b) => (thuTu.get(a.buoc)! - thuTu.get(b.buoc)!) || b.so_don - a.so_don);
  return { tu, den, tinh_luc: nowVN(), rows };
}
