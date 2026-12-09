import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Btn } from "../components/ui/Btn";
import { Badge, type BadgeTone } from "../components/ui/Badge";
import { Modal } from "../components/ui/Modal";
import { Money } from "../components/ui/Money";
import { PaginatedTable, type Column } from "../components/ui/PaginatedTable";
import { Select } from "../components/ui/Select";
import { Tabs } from "../components/ui/Tabs";
import { useToast } from "../components/ui/Toast";
import { StatCard } from "../components/x/StatCard";
import { Icon } from "../components/ui/Icon";
import { fmtDateTime, fmtVND } from "../types";
import { exportRowsToExcel } from "../lib/exportExcel";
import { LenDay, LenTren, MoTa } from "../gd/oDich";
import { ChonNhieu } from "./datMuaLinhKien/SharedUi";
import { useLocServer } from "../lib/useLocServer";
import { useLocClient } from "../lib/useLocClient";
import { formatPersonDisplay, usePersonDirectory } from "../lib/personDisplay";
import { khopTim } from "../lib/boDau";
import { describeApiError } from "./datMuaLinhKien/helpers";
import { BangChungAnhList, docAnhBangChung } from "./datMuaLinhKien/BangChungChuyenTien";
import { TienDocTuAnh, docDsAnh, docTienDocMap, useDocTienAnh } from "./datMuaLinhKien/DocTienAnh";
import { XemAnhNhanh, maHdCua, type AnhXem } from "./datMuaLinhKien/XemAnhNhanh";
import { t, dichSau } from "../i18n";
import type { KhachLeRow } from "./datMuaLinhKien/types";
import { useNhomKhLe } from "./datMuaLinhKien/KhachLeSdt";
import { TienNgoaiTab } from "./quyChuyenTien/TienNgoai";
import { NopTienTab } from "./quyChuyenTien/NopTienQuy";
import { ThanhToanDoiTacTab } from "./quyChuyenTien/ThanhToanDoiTac";
import { MaPhieuLink } from "./datMuaLinhKien/MaLienKet";
import { HoanTienTab, TaoHoanTienModal, lamMoiHoanTien, nhanGiaoDichHoanTien, type TrangThaiHt } from "./quyChuyenTien/PhieuHoanTien";

// "Quỹ & chuyển tiền" (2026-09-29, ban 2 quy du KTV - backend routes/quyKtv.ts, lib/quyKtv.ts, migration 0047):
//  - Khoản chuyển tiền: moi lan Ke toan duyet (so can / thuc nhan, du vao quy / thieu) hoac tu choi, kem anh bang chung.
//  - Số dư quỹ: quy du + con phai chuyen cua tung nguoi nhan hang; Ke toan/Admin "Điều chỉnh" / "Hoàn tiền cho KTV".
//  - Sổ quỹ: moi bien dong quy (chi ghi them).
//  - Hoàn tiền (2026-10-19, migration 0090, quyChuyenTien/PhieuHoanTien.tsx): Ke toan tao phieu hoan tien -> tam giu khoi quy -> KTV
//    xac nhan da nhan / tu choi -> Ke toan xac nhan huy / day lai. KH le van "Hoàn tiền cho KH" tru thang (khong co tai khoan xac nhan).
// Pham vi: Admin/Ke toan/TN xem tat ca; KTV (Ve tinh = quy cua Tram) chi thay cua minh (backend loc).

/** Khoa quy cua 1 khoan chuyen tien: phieu KH chuyen khoan -> "khhd:<email>" (quy KH), con lai quy KTV. */
const quyCuaKhoan = (k: { email_nguoi_chuyen: string; quy_kh?: number }) => (k.quy_kh ? `khhd:${k.email_nguoi_chuyen}` : k.email_nguoi_chuyen);

interface TongQuanRow {
  email: string; // KHOA quy: email (quy KTV) hoac "khhd:<email>" (Quỹ KH chuyển khoản)
  nguoi?: string;
  quy_kh?: number;
  so_du: number;
  tam_giu?: number; // phieu hoan tien dang mo (da tru khoi so_du)
  cap_nhat_luc: string | null;
  tong_thuc_nhan: number;
  so_khoan_duyet: number;
  so_lan_tu_choi: number;
  lan_cuoi: string | null;
  con_phai_chuyen: number;
  so_phieu_cho: number;
}
interface SoDuKyRow {
  email: string; // KHOA quy (giong TongQuanRow.email)
  dau_ky: number;
  tang_ky: number;
  giam_ky: number; // so am
  cuoi_ky: number;
  so_gd_ky: number;
}
/** "YYYY-MM-DD" -> "DD/MM/YYYY". */
const fmtNgay = (d: string) => d.split("-").reverse().join("/");
interface KhoanRow {
  id: number;
  phieu_xuat_kho_id: string;
  ma_xuat_kho: string | null;
  email_nguoi_chuyen: string;
  quy_kh?: number; // khoan cua phieu KH chuyen khoan -> tien vao "Quỹ KH chuyển khoản" (migration 0111)
  trang_thai: "Da duyet" | "Tu choi" | "Da huy";
  tong_phieu: number | null;
  so_tien_can_chuyen: number | null;
  so_tien_thuc_nhan: number | null;
  anh: string | null;
  // So tien tu doc tren anh luc duyet + anh da ghi nhan o khoan duyet truoc cua cung phieu (migration 0051).
  tien_doc_anh: string | null;
  anh_truoc: string | null;
  ghi_chu_ktv: string | null;
  ktv_bao_chuyen_luc: string | null;
  ly_do_tu_choi: string | null;
  nguoi_duyet: string;
  duyet_luc: string;
  lich_su: number;
  // Sua / huy khoan (migration 0049).
  thuc_nhan_goc: number | null;
  sua_luc: string | null;
  nguoi_sua: string | null;
  ly_do_sua: string | null;
  huy_luc: string | null;
  nguoi_huy: string | null;
  ly_do_huy: string | null;
  trang_thai_phieu: string | null;
  // Phieu da huy: tien da tra di dau (GET /quy-ktv/khoan-chuyen, 2026-10-23).
  huy_tien_ve_quy?: number | null;
  huy_don_giu_tien?: string | null;
  huy_sang_phieu?: string | null;
  huy_duoc: number; // backend KHOAN_HUY_DUOC_SQL (chua tinh quy du - chi biet luc bam)
}
interface GiaoDichRow {
  id: number;
  email: string;
  loai: string;
  so_tien: number;
  so_du_sau: number | null; // null = dong "Tiền theo đơn" (khong doi quy)
  tien_theo_don?: number | null; // loai 'theo_don': so tien don mang theo tu phieu_nguon sang phieu_xuat_kho_id
  phieu_nguon?: string | null;
  phieu_xuat_kho_id: string | null;
  ma_xuat_kho: string | null;
  ghi_chu: string | null;
  nguoi_tao: string;
  ngay_tao: string;
  phieu_hoan_tien_id?: string | null;
  ht_trang_thai?: TrangThaiHt | null;
  khoan_tien_ngoai_id?: number | null; // migration 0095
  // Thuc chi mua hang (2026-11-17)
  pxk_tt_tien?: string | null;
  pxk_tt?: string | null;
  thuc_chi_phieu?: number | null; // tien quy rong cua (nguoi, phieu) = tong tru - tong hoan
  pxk_da_tt?: number | null; // tien phieu dang giu that
  tra_cuoi_id?: number | null;
}

// Thuc chi mua hang (2026-11-17, "nhìn nhanh bao nhiêu tiền đã được tính là mua thành công"; chot moc "Kế toán đã duyệt").
// Hien o dong "Tra phieu" CUOI cua phieu, theo TIEN PHIEU DANG GIU THAT (pxk_da_tt):
//   phieu Ke toan da duyet tien ('TN da duyet'), chua huy -> "Da mua"; phieu chua duyet -> "Dang tam giu";
//   phieu da huy: tien quy rong = 0 -> "Da hoan het"; con > 0 -> tien KHONG ve quy ma di theo don sang phieu khac (vd PMH-001595
//   tu huy vi kho het hang -> DDH-004410 -> PMH-002528) -> "Đi theo đơn" (tinh o phieu moi, xem o tong ket phia tren).
type ThucChi = { kind: "mua" | "giu" | "hoan" | "theo_don"; tien: number };
function thucChiCua(g: GiaoDichRow): ThucChi | null {
  if (!g.phieu_xuat_kho_id || g.thuc_chi_phieu == null) return null;
  const huy = g.pxk_tt === "Ke toan huy";
  if (huy) return g.thuc_chi_phieu > 0 ? { kind: "theo_don", tien: g.thuc_chi_phieu } : { kind: "hoan", tien: 0 };
  const tien = Math.max(0, g.pxk_da_tt ?? 0);
  if (tien <= 0) return { kind: "hoan", tien: 0 };
  return { kind: g.pxk_tt_tien === "TN da duyet" ? "mua" : "giu", tien };
}
const NHAN_THUC_CHI: Record<ThucChi["kind"], { label: string; tone: BadgeTone; giai: string }> = {
  mua: { label: dichSau("Đã mua"), tone: "teal", giai: dichSau("Kế toán đã duyệt — tiền đã tính là mua thành công") },
  giu: { label: dichSau("Đang tạm giữ"), tone: "amber", giai: dichSau("Phiếu chưa được Kế toán duyệt — tiền có thể còn được hoàn") },
  hoan: { label: dichSau("Đã hoàn hết"), tone: "gray", giai: dichSau("Phiếu hủy / giảm, tiền đã hoàn về quỹ — không tính là đã chi") },
  theo_don: { label: dichSau("Đi theo đơn"), tone: "violet", giai: dichSau("Phiếu tự hủy, tiền đi theo đơn sang phiếu khác (không về quỹ) — tính ở phiếu mới") },
};
function ThucChiCell({ g }: { g: GiaoDichRow }) {
  const tc = thucChiCua(g);
  const mo = "text-xs text-[var(--color-text-faint)]";
  if (!tc) return <span className={mo}>—</span>;
  if (g.loai === "hoan_phieu") return <span className={mo}>{t("hoàn cho phiếu")}</span>;
  // Phieu tru quy nhieu lan: chi dong tra_phieu CUOI hien, dong truoc ghi "gop" (tranh cong trung).
  if (g.tra_cuoi_id != null && g.tra_cuoi_id !== g.id) return <span className={mo}>{t("gộp ở dòng sau")}</span>;
  const n = NHAN_THUC_CHI[tc.kind];
  return (
    <span className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap" title={t(n.giai)}>
      {tc.kind === "mua" || tc.kind === "giu"
        ? <b><Money>{fmtVND(tc.tien)}</Money></b>
        : <s className="text-[var(--color-text-faint)]"><Money>{fmtVND(tc.kind === "hoan" ? Math.abs(g.so_tien) : tc.tien)}</Money></s>}
      <Badge tone={n.tone}>{t(n.label)}</Badge>
    </span>
  );
}
function thucChiExcel(g: GiaoDichRow): { tien: number | string; tt: string } {
  const tc = thucChiCua(g);
  if (!tc) return { tien: "", tt: "" };
  if (g.loai === "hoan_phieu") return { tien: "", tt: t("Hoàn cho phiếu") };
  if (g.tra_cuoi_id != null && g.tra_cuoi_id !== g.id) return { tien: "", tt: t("Gộp ở dòng sau") };
  return { tien: tc.kind === "mua" || tc.kind === "giu" ? tc.tien : 0, tt: t(NHAN_THUC_CHI[tc.kind].label) };
}

interface TongKetQuy {
  da_nop: number; dieu_chinh: number; hoan_ktv: number; so_du: number; da_mua: number; so_phieu_mua: number;
  tam_giu: number; giu_phieu: number; so_phieu_giu: number; giu_don: number; so_don_giu: number; chenh_lech: number;
  // Tong theo ky (2026-12-05) - tinh tu so quy theo ngay; khong loc ngay = tu dau den nay.
  ky_tu: string | null; ky_den: string | null;
  ky_dau: number; ky_nop: number; ky_so_nop: number; ky_dieu_chinh: number; ky_hoan_ktv: number;
  ky_tien_ngoai: number; ky_so_tien_ngoai: number; ky_so_dieu_chinh_tay: number;
  ky_tra: number; ky_so_phieu: number; ky_treo: number; ky_so_don_treo: number; ky_len_don: number; ky_cuoi: number;
  ky_theo_don: number; ky_so_theo_don: number;
}

// The tong theo ky cho Ke toan (2026-12-05, "khi xem Sổ quỹ (theo filter và lọc ngày): cần số chuyển trong kỳ, số đã lên đơn, số còn treo
// theo linh kiện hết hàng, số dư cuối"): Dau ky + Chuyen vao (+/- dieu chinh, hoan KTV) - Da len don - Treo = Cuoi ky. Chi tiet "noi tien
// dang nam that" (ban 2026-11-17) de trong "▾ Xem chi tiết".
function TongKetQuyStrip({ qs, ghiChu }: { qs: string; ghiChu?: string }) {
  const [moChiTiet, setMoChiTiet] = useState(false);
  const { data } = useQuery({
    queryKey: ["quy-ktv-tong-ket", qs],
    queryFn: () => api.get<TongKetQuy>(`/quy-ktv/giao-dich/tong-ket?${qs}`),
  });
  if (!data) return null;
  const nhanKy = data.ky_tu || data.ky_den ? `${data.ky_tu ? fmtNgay(data.ky_tu) : t("đầu")} → ${data.ky_den ? fmtNgay(data.ky_den) : t("nay")}` : t("Từ đầu đến nay");
  // dau: dau phep tinh truoc so (+ cong vao / − tru ra / = ket qua) de 6 the doc lien thanh 1 phep cong tru.
  const the = (label: string, v: number, sub: string, mau: string, dau = "", dam = false) => (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3" style={{ borderLeft: `4px solid ${mau}` }}>
      <div className="text-xs text-[var(--color-text-secondary)]">{label}</div>
      <div className={`text-lg ${dam ? "font-extrabold" : "font-bold"}`} style={{ color: mau }}>
        {dau && <span className="mr-0.5 text-[var(--color-text-faint)]">{dau}</span>}<Money>{fmtVND(v)}</Money>
      </div>
      <div className="truncate text-[11px] text-[var(--color-text-faint)]" title={sub}>{sub}</div>
    </div>
  );
  // The "Tiền ngoài / điều chỉnh" (2026-12-05, "sao số dư cuối kỳ lại cao vụt lên như vậy?" - thang 11 co 636,9 trieu tien ngoai, phan lon
  // "Nhập quỹ dư đến 29.10.2026", truoc chi nam o dong chu nho nen 5 the khong cong ra so cuoi): dieu chinh (ca tien ngoai) − hoan tien KTV.
  const khac = data.ky_dieu_chinh - data.ky_hoan_ktv;
  const subKhac = [
    data.ky_so_tien_ngoai ? t("{n} khoản tiền ngoài", { n: String(data.ky_so_tien_ngoai) }) : "",
    data.ky_so_dieu_chinh_tay ? t("{n} điều chỉnh tay", { n: String(data.ky_so_dieu_chinh_tay) }) : "",
    data.ky_hoan_ktv ? t("hoàn tiền KTV {a}", { a: fmtVND(data.ky_hoan_ktv) }) : "",
  ].filter(Boolean).join(" · ") || t("Không có");
  const kyGrid = (
    <div className="space-y-1">
      <div className="text-xs font-semibold text-[var(--color-text-secondary)]">
        {t("Tổng theo kỳ")}: {nhanKy}
        {ghiChu && <span className="ml-2 font-normal text-[var(--color-text-faint)]">{ghiChu}</span>}
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        {the(t("Số dư đầu kỳ"), data.ky_dau, data.ky_tu ? t("Trước ngày {a}", { a: fmtNgay(data.ky_tu) }) : t("Từ đầu"), "var(--color-text-secondary)")}
        {the(t("Chuyển vào quỹ trong kỳ"), data.ky_nop, t("{n} lần Kế toán xác nhận", { n: String(data.ky_so_nop) }), "var(--color-primary)", "+")}
        {the(t("Tiền ngoài vào quỹ / điều chỉnh"), Math.abs(khac), subKhac, "var(--color-primary)", khac < 0 ? "−" : "+")}
        {the(t("Đã lên đơn"), data.ky_len_don, t("{n} phiếu được quỹ trả", { n: String(data.ky_so_phieu) }), "var(--color-success-strong)", "−")}
        {the(t("Còn treo — LK hết hàng"), data.ky_treo, data.ky_so_don_treo ? t("{n} đơn chờ hàng đang giữ tiền (tính tới hiện tại)", { n: String(data.ky_so_don_treo) }) : t("Không có"), "var(--color-warning-strong)", "−")}
        {the(t("Số dư cuối kỳ"), data.ky_cuoi, data.ky_den ? t("Hết ngày {a}", { a: fmtNgay(data.ky_den) }) : t("Đến nay"), "var(--color-text-body)", "=", true)}
      </div>
      <div className="text-[11px] text-[var(--color-text-faint)]">
        {t("Đầu kỳ")} <Money>{fmtVND(data.ky_dau)}</Money> + {t("chuyển vào")} <Money>{fmtVND(data.ky_nop)}</Money>
        {khac !== 0 && <> {khac > 0 ? "+" : "−"} {t("điều chỉnh / hoàn tiền KTV")} <Money>{fmtVND(Math.abs(khac))}</Money></>}
        {" "}− {t("đã lên đơn")} <Money>{fmtVND(data.ky_len_don)}</Money> − {t("còn treo")} <Money>{fmtVND(data.ky_treo)}</Money> = {t("cuối kỳ")} <b><Money>{fmtVND(data.ky_cuoi)}</Money></b>
        {data.ky_theo_don > 0 && <>{" · "}{t("Tiền theo đơn giữa các phiếu trong kỳ (không qua quỹ, không tính lại)")}: <Money>{fmtVND(data.ky_theo_don)}</Money> ({data.ky_so_theo_don})</>}
      </div>
    </div>
  );
  return (
    <div className="space-y-2">
      {kyGrid}
      <button type="button" className="text-xs font-medium text-[var(--color-primary)]" onClick={() => setMoChiTiet((v) => !v)}>
        {moChiTiet ? t("▴ Thu gọn") : t("▾ Xem chi tiết theo nơi tiền đang nằm (hiện tại)")}
      </button>
      {moChiTiet && <TongKetNoiTien data={data} />}
    </div>
  );
}

function TongKetNoiTien({ data }: { data: TongKetQuy }) {
  const o = (label: string, v: number, sub: string, mau: string) => (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3" style={{ borderLeft: `4px solid ${mau}` }}>
      <div className="text-xs text-[var(--color-text-secondary)]">{label}</div>
      <div className="text-lg font-bold" style={{ color: mau }}><Money>{fmtVND(v)}</Money></div>
      <div className="text-[11px] text-[var(--color-text-faint)]">{sub}</div>
    </div>
  );
  const subGiu = [
    data.so_phieu_giu ? t("{n} phiếu chưa KT duyệt", { n: String(data.so_phieu_giu) }) : "",
    data.so_don_giu ? t("{n} đơn chờ hàng giữ tiền", { n: String(data.so_don_giu) }) : "",
  ].filter(Boolean).join(" · ") || t("Không có");
  const ra = data.hoan_ktv - data.dieu_chinh;
  return (
    <div className="space-y-1">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {o(t("Đã nộp vào quỹ"), data.da_nop, t("Kế toán đã xác nhận"), "#2563eb")}
        {o(t("✅ Đã mua thành công"), data.da_mua, t("{n} phiếu — Kế toán đã duyệt", { n: String(data.so_phieu_mua) }), "#15803d")}
        {o(t("⏳ Đang tạm giữ"), data.tam_giu, subGiu, "#b45309")}
        {o(t("Số dư còn trong quỹ"), data.so_du, t("Chưa dùng"), "#475569")}
      </div>
      <div className="text-[11px] text-[var(--color-text-faint)]">
        {t("Đã nộp")} <Money>{fmtVND(data.da_nop)}</Money> = {t("đã mua")} <Money>{fmtVND(data.da_mua)}</Money> + {t("tạm giữ")} <Money>{fmtVND(data.tam_giu)}</Money> + {t("số dư")} <Money>{fmtVND(data.so_du)}</Money>
        {ra !== 0 && <> {ra > 0 ? "+" : "−"} {t("hoàn tiền cho KTV / điều chỉnh")} <Money>{fmtVND(Math.abs(ra))}</Money></>}
        {data.chenh_lech !== 0 && <> {data.chenh_lech > 0 ? "+" : "−"} <span className="text-[var(--color-warning-strong)]" title={t("Tiền phiếu trả thẳng không qua quỹ (dữ liệu trước khi có quỹ / chuyển ngoài) hoặc tiền chưa xác định")}>{t("chênh lệch chưa qua quỹ")} <Money>{fmtVND(Math.abs(data.chenh_lech))}</Money></span></>}
        {" · "}{t("Tính theo nơi tiền đang nằm thật: phiếu hủy / giảm đã hoàn về quỹ thì không tính là đã chi.")}
      </div>
    </div>
  );
}

// Nhan loai 1 dong so quy - dung chung cot "Loai" va file tai ve.
function nhanLoaiGiaoDich(g: GiaoDichRow): { label: string; tone: BadgeTone } | undefined {
  // Khoan tien ngoai (migration 0095): ghi so loai dieu_chinh kem khoan_tien_ngoai_id -> nhan rieng.
  if (g.khoan_tien_ngoai_id) {
    return { label: g.so_tien >= 0 ? dichSau("Tiền ngoài vào quỹ") : dichSau("Hủy tiền ngoài"), tone: g.so_tien >= 0 ? "teal" : "gray" };
  }
  // Quy KH chuyen (khhd:, migration 0111): tien cua KHACH -> hoan tien la tra lai cho KH, khong phai KTV.
  if (g.loai === "hoan_tien_ktv" && g.email.startsWith("khhd:")) return { label: dichSau("Hoàn tiền cho KH"), tone: "coral" };
  return nhanGiaoDichHoanTien(g) ?? LOAI_GIAO_DICH[g.loai];
}

const LOAI_GIAO_DICH: Record<string, { label: string; tone: BadgeTone }> = {
  nop_tien: { label: dichSau("Nộp tiền (KT xác nhận)"), tone: "teal" },
  tra_phieu: { label: dichSau("Trả phiếu"), tone: "ocean" },
  hoan_phieu: { label: dichSau("Hoàn từ phiếu"), tone: "violet" },
  dieu_chinh: { label: dichSau("Điều chỉnh"), tone: "amber" },
  hoan_tien_ktv: { label: dichSau("Hoàn tiền cho KTV"), tone: "coral" },
  // Dong xem (2026-12-05): don mang tien da tra tu phieu cu sang phieu moi - khong qua quy (backend lay tu log phieu).
  theo_don: { label: dichSau("Tiền theo đơn (không qua quỹ)"), tone: "gray" },
};

const anhCua = (k: KhoanRow) => docAnhBangChung({ bang_chung_chuyen_tien_anh: k.anh });
const chenhLech = (k: KhoanRow) => (k.trang_thai === "Da duyet" && !k.lich_su ? (k.so_tien_thuc_nhan ?? 0) - (k.so_tien_can_chuyen ?? 0) : 0);

const KET_QUA: Record<KhoanRow["trang_thai"], { label: string; tone: BadgeTone }> = {
  "Da duyet": { label: dichSau("Đã duyệt"), tone: "teal" },
  "Tu choi": { label: dichSau("Từ chối"), tone: "coral" },
  "Da huy": { label: dichSau("Đã hủy"), tone: "gray" },
};
const lyDoKhoan = (k: KhoanRow) => (k.trang_thai === "Tu choi" ? k.ly_do_tu_choi : k.trang_thai === "Da huy" ? k.ly_do_huy : k.ghi_chu_ktv);

// Ma phieu bam duoc -> mo nhanh chi tiet phieu (2026-10-29, "trong mục quỹ, có các mã pxk cho phép click vào để xem thông tin phiếu
// liên quan nhanh") - component dung chung MaPhieuLink (datMuaLinhKien/MaLienKet.tsx, v1.434).

function ChenhLech({ k }: { k: KhoanRow }) {
  const d = chenhLech(k);
  if (k.trang_thai !== "Da duyet") return <span className="text-[var(--color-text-faint)]">—</span>;
  if (d > 0) return <span className="text-[var(--color-success-strong)]">{t("Dư")} <Money>{fmtVND(d)}</Money> {t("vào quỹ")}</span>;
  if (d < 0) return <span className="text-[var(--color-warning-strong)]">{t("Thiếu")} <Money>{fmtVND(-d)}</Money></span>;
  return <span className="text-[var(--color-text-secondary)]">{t("Đủ")}</span>;
}

// Phieu da huy: nhan "tien di dau" theo du lieu that (ve quy / theo don sang phieu khac / dang giu o don cho hang).
function TienPhieuHuy({ k }: { k: KhoanRow }) {
  const veQuy = k.huy_tien_ve_quy ?? 0;
  const phan: string[] = [];
  if (k.huy_sang_phieu) phan.push(t("tiền theo đơn sang {a}", { a: k.huy_sang_phieu.split(",").join(", ") }));
  if (k.huy_don_giu_tien) phan.push(t("tiền đang giữ ở đơn {a}", { a: k.huy_don_giu_tien }));
  if (veQuy > 0) phan.push(t("{a} về quỹ", { a: fmtVND(veQuy) }));
  const nhan = phan.length ? phan.join(" · ") : t("tiền về quỹ");
  return (
    <span title={t("Phiếu đã hủy sau khi đã trả tiền — tiền đã trả đi theo đơn (đơn chuyển chờ hàng mang theo tiền, vào phiếu mới thì cộng vào tiền đã trả của phiếu đó) hoặc hoàn về quỹ dư của người nhận hàng")}>
      <Badge tone="gray">{t("Phiếu đã hủy · {a}", { a: nhan })}</Badge>
    </span>
  );
}

export function QuyChuyenTienModule({ moPhieuHoanTien = null, moNopTien = null }: {
  moPhieuHoanTien?: { id: string; nonce: number } | null;
  moNopTien?: { id: string; nonce: number } | null; // KTV nop tien vao quy (migration 0104) - chuong / link push
} = {}) {
  const auth = useAuth();
  const addToast = useToast();
  const qc = useQueryClient();
  const dir = usePersonDirectory();
  // Khoa quy "khhd:<email>" = "Quỹ KH chuyển khoản" cua KTV do (migration 0111) - hien ten KTV + ten quy, tach khoi quy du KTV.
  const ten = (e: string | null | undefined) =>
    !e ? "" : e.startsWith("khhd:") ? `${formatPersonDisplay(e.slice(5), dir)} · ${t("Quỹ KH chuyển khoản")}` : formatPersonDisplay(e, dir);
  const user = auth.status === "authenticated" ? auth.user : null;
  const xemTatCa = !!user && (user.vai_tro === "Admin" || !!user.la_ke_toan || !!user.la_tac_nghiep || !!user.la_mua_hang); // Mua hang: xem, khong dieu chinh
  // View (2026-10-14): xem quy NHIEU nguoi (KTV thuoc Khu vuc duoc gan - backend phamViXem) nhung KHONG co tab KH le (/khach-le khong mo cho View).
  // + Giam sat (2026-10-21): quy cac tai khoan GS quan ly (backend phamViXem), khong tab KH le.
  const xemNhieuNguoi = xemTatCa || !!user?.la_view || user?.vai_tro === "Giam sat";

  // Cong no doi tac (2026-10-26, v1.404 - "mục thanh toán này hiện chung trong menu Quỹ và chuyển tiền, tab Công nợ đối tác"): CUNG man
  // man ghi tien doi tac tra (ThanhToanDoiTacTab: tom tat cong no + khoan thanh toan + Ghi / Import) - nhan vien van phong xem (khop backend
  // xemToanBo), Ke toan/Admin ghi. Quan ly doi tac van o Danh sach KTV.
  const xemDoiTac = !!user && (xemNhieuNguoi || !(user.la_ktv_dvbh || user.la_ve_tinh));
  const [tab, setTab] = useState<"khoan" | "so-du" | "so-quy" | "kh-le" | "hoan-tien" | "tien-ngoai" | "doi-tac" | "nop-tien" | "quy-kh">(
    moPhieuHoanTien ? "hoan-tien" : moNopTien ? "nop-tien" : "khoan",
  );
  useEffect(() => {
    if (moNopTien) setTab("nop-tien");
  }, [moNopTien]);
  // KTV / Ve tinh / GS tu nop tien vao quy (2026-10-30) - khop duocNopTien backend; Ke toan/Admin dung "Tiền ngoài vào quỹ".
  const coTheNopTien = !!user && user.vai_tro !== "Admin" && !user.la_ke_toan && (!!user.la_ktv_dvbh || !!user.la_ve_tinh || user.vai_tro === "Giam sat" || user.vai_tro === "QC");
  const [moFormNop, setMoFormNop] = useState(0);
  const [emailLoc, setEmailLoc] = useState("");
  // Chuong / link push mo 1 phieu hoan tien (App.tsx) -> chuyen sang tab Hoàn tiền, HoanTienTab mo chi tiet.
  useEffect(() => {
    if (moPhieuHoanTien) setTab("hoan-tien");
  }, [moPhieuHoanTien]);
  // So phieu hoan tien CAN minh xu ly - chung cache voi badge Sidebar (routes/notifications.ts hoanTienCanXuLy).
  const { data: demTb } = useQuery({
    queryKey: ["notifications-count"],
    queryFn: () => api.get<{ hoanTienCanXuLy?: number; nopTienCanXuLy?: number }>("/notifications/count"),
  });
  const [taoHoanTien, setTaoHoanTien] = useState<{ email?: string } | null>(null);

  const tongQuan = useQuery({
    queryKey: ["quy-ktv-tong-quan"],
    queryFn: () => api.get<{ rows: TongQuanRow[]; coTheDieuChinh: boolean }>("/quy-ktv/tong-quan"),
  });
  // TACH 2 QUY (2026-11-09, "Tách riêng khoản quỹ này ra tab riêng để dễ tìm kiếm, quản lý, kiểm soát"): cac tab / the tong cua man chinh
  // CHI quy du KTV; "Quỹ KH chuyển khoản" (khoa khhd:) nam o tab rieng "Quỹ KH chuyển khoản" (QuyKhTab cuoi file).
  const tqTatCa = useMemo(() => tongQuan.data?.rows ?? [], [tongQuan.data]);
  const tqRows = useMemo(() => tqTatCa.filter((r) => !r.quy_kh), [tqTatCa]);
  const tqKh = useMemo(() => tqTatCa.filter((r) => !!r.quy_kh), [tqTatCa]);
  const coTheDieuChinh = !!tongQuan.data?.coTheDieuChinh;
  const tongQuy = tqRows.reduce((s, r) => s + r.so_du, 0);
  const tongTamGiu = tqRows.reduce((s, r) => s + (r.tam_giu ?? 0), 0);
  const tongConPhai = tqRows.reduce((s, r) => s + r.con_phai_chuyen, 0);
  const tongDaNhan = tqRows.reduce((s, r) => s + r.tong_thuc_nhan, 0);
  const nguoiOptions = useMemo(
    () => [{ value: "", label: t("Tất cả người chuyển") }, ...tqRows.map((r) => ({ value: r.email, label: ten(r.email) || r.email }))],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tqRows, dir],
  );

  const [dieuChinh, setDieuChinh] = useState<(TongQuanRow & { laKhLe?: boolean }) | null>(null);
  const lamMoi = () => {
    void qc.invalidateQueries({ queryKey: ["quy-ktv-tong-quan"] });
    void qc.invalidateQueries({ queryKey: ["quy-ktv-khoan"] });
    void qc.invalidateQueries({ queryKey: ["quy-ktv-giao-dich"] });
    void qc.invalidateQueries({ queryKey: ["khach-le"] });
    lamMoiHoanTien(qc);
  };

  const tabs = [
    { key: "khoan", label: t("Khoản chuyển tiền") },
    ...(xemNhieuNguoi ? [{ key: "so-du", label: t("Số dư quỹ"), count: tqRows.filter((r) => r.so_du > 0).length }] : []),
    { key: "so-quy", label: t("Sổ quỹ") },
    // Quy KH chuyen khoan ve cong ty (migration 0111) - tab rieng: so du theo KTV + so quy + khoan chuyen tien, tach han quy KTV.
    ...(xemNhieuNguoi || tqKh.length > 0 ? [{ key: "quy-kh", label: t("Quỹ KH chuyển khoản"), count: tqKh.filter((r) => r.so_du > 0).length }] : []),
    { key: "nop-tien", label: t("Nộp tiền vào quỹ"), count: (demTb as { nopTienCanXuLy?: number } | undefined)?.nopTienCanXuLy ?? 0 },
    { key: "hoan-tien", label: t("Hoàn tiền"), count: (demTb as { hoanTienCanXuLy?: number } | undefined)?.hoanTienCanXuLy ?? 0 },
    // KH le theo tung khach (migration 0074) - quy/tien dang giu/don cho hang cua tung KH.
    ...(xemTatCa ? [{ key: "kh-le", label: t("KH lẻ") }] : []),
    // Khoan tien ngoai vao quy (2026-10-22, migration 0095) - Ke toan/Admin ghi thu cong / import (vd tru luong).
    ...(coTheDieuChinh ? [{ key: "tien-ngoai", label: t("Tiền ngoài vào quỹ") }] : []),
    ...(xemDoiTac ? [{ key: "doi-tac", label: t("Công nợ đối tác") }] : []),
  ];

  return (
    <div className="anim-in space-y-4">
      {/* Mobile 1 cot (so tien day du khong bi cat), desktop 3 cot - cung khuon grid cua TonKhoKtvModule. */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-[14px]">
        <div className="flex min-w-0">
          <StatCard label={xemNhieuNguoi ? t("Tổng quỹ dư") : t("Quỹ dư của tôi")} value={fmtVND(tongQuy)} color="green" iconType={Icon.wallet}
            sub={
              tongTamGiu > 0
                ? t("Đang tạm giữ hoàn tiền {a} (chờ xác nhận)", { a: fmtVND(tongTamGiu) })
                : xemNhieuNguoi ? t("{a} người có quỹ dư", { a: tqRows.filter((r) => r.so_du > 0).length }) : t("Tự trừ vào phiếu cần chuyển tiếp theo")
            } />
        </div>
        <div className="flex min-w-0">
          <StatCard label={t("Còn phải chuyển")} value={fmtVND(tongConPhai)} color="amber" iconType={Icon.clock}
            sub={t("{a} phiếu đang chờ tiền", { a: tqRows.reduce((s, r) => s + r.so_phieu_cho, 0) })} />
        </div>
        <div className="flex min-w-0">
          <StatCard label={t("Kế toán đã xác nhận nhận")} value={fmtVND(tongDaNhan)} color="blue" iconType={Icon.check}
            sub={t("{a} khoản", { a: tqRows.reduce((s, r) => s + r.so_khoan_duyet, 0) })} />
        </div>
      </div>

      {coTheNopTien && (
        <LenDay chinh><Btn className="w-full sm:w-auto" onClick={() => { setTab("nop-tien"); setMoFormNop(Date.now()); }}>{t("＋ Nộp tiền vào quỹ")}</Btn></LenDay>
      )}
      <Tabs tabs={tabs} active={tab} onChange={(k) => setTab(k as typeof tab)} />
      {tab === "nop-tien" && <NopTienTab xemNhieuNguoi={xemNhieuNguoi} nguoiOptions={nguoiOptions} ten={ten} moId={moNopTien} moForm={moFormNop} />}

      {tab === "khoan" && (
        <KhoanChuyenTab
          quy="ktv"
          xemTatCa={xemNhieuNguoi}
          nguoiOptions={nguoiOptions}
          emailLoc={emailLoc}
          setEmailLoc={setEmailLoc}
          ten={ten}
          coTheDieuChinh={coTheDieuChinh}
          soDuCua={(email) => tqRows.find((r) => r.email === email)?.so_du ?? 0}
          onChanged={lamMoi}
        />
      )}
      {tab === "so-du" && xemNhieuNguoi && (
        <SoDuTab
          rows={tqRows}
          isLoading={tongQuan.isLoading}
          isError={tongQuan.isError}
          ten={ten}
          coTheDieuChinh={coTheDieuChinh}
          onXemSoQuy={(email) => { setEmailLoc(email); setTab("so-quy"); }}
          onDieuChinh={setDieuChinh}
          onHoanTien={(email) => setTaoHoanTien({ email })}
        />
      )}
      {tab === "hoan-tien" && (
        <HoanTienTab
          xemNhieuNguoi={xemNhieuNguoi}
          nguoiOptions={nguoiOptions}
          ten={ten}
          moId={moPhieuHoanTien}
          onTao={coTheDieuChinh ? () => setTaoHoanTien({}) : null}
        />
      )}
      {tab === "kh-le" && xemTatCa && (
        <KhachLeTab
          coTheDieuChinh={coTheDieuChinh}
          onXemSoQuy={(email) => { setEmailLoc(email); setTab("so-quy"); }}
          onDieuChinh={(k) =>
            setDieuChinh({ email: k.email, so_du: k.quy_du, cap_nhat_luc: null, tong_thuc_nhan: 0, so_khoan_duyet: 0, so_lan_tu_choi: 0, lan_cuoi: null, con_phai_chuyen: 0, so_phieu_cho: 0, laKhLe: true })
          }
        />
      )}
      {tab === "tien-ngoai" && coTheDieuChinh && <TienNgoaiTab ten={ten} />}
      {tab === "doi-tac" && xemDoiTac && <ThanhToanDoiTacTab />}
      {tab === "so-quy" && <SoQuyTab quy="ktv" xemTatCa={xemNhieuNguoi} nguoiOptions={nguoiOptions} emailLoc={emailLoc} setEmailLoc={setEmailLoc} ten={ten} />}
      {tab === "quy-kh" && (
        <QuyKhTab
          rows={tqKh}
          isLoading={tongQuan.isLoading}
          isError={tongQuan.isError}
          xemNhieuNguoi={xemNhieuNguoi}
          ten={ten}
          coTheDieuChinh={coTheDieuChinh}
          onDieuChinh={setDieuChinh}
          onChanged={lamMoi}
        />
      )}

      {dieuChinh && (
        <DieuChinhModal
          row={dieuChinh}
          ten={ten}
          onClose={() => setDieuChinh(null)}
          onDone={(soDu, htId) => {
            addToast(htId ? t("Đã tạo phiếu hoàn tiền {a} — chờ KTV xác nhận", { a: htId }) : t("Đã ghi — quỹ còn {a}", { a: fmtVND(soDu) }));
            setDieuChinh(null);
            lamMoi();
          }}
        />
      )}
      {taoHoanTien && (
        <TaoHoanTienModal
          nguoi={tqRows}
          emailChon={taoHoanTien.email}
          ten={ten}
          onClose={() => setTaoHoanTien(null)}
          onDone={(id) => { addToast(t("Đã tạo phiếu hoàn tiền {a} — chờ KTV xác nhận", { a: id })); setTaoHoanTien(null); lamMoi(); setTab("hoan-tien"); }}
        />
      )}
    </div>
  );
}

/** O chon NGUOI (chon nhieu, v1.604) - emailLoc van la chuoi chung giua cac tab, nhieu email noi "|" (backend locEmail nhan nhieu). */
function ChonNguoi({ emailLoc, setEmailLoc, options }: { emailLoc: string; setEmailLoc: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <ChonNhieu
      tieuDe={t("Người")}
      value={new Set(emailLoc.split("|").filter(Boolean))}
      onChange={(v) => setEmailLoc([...v].join("|"))}
      options={options.filter((o) => o.value)}
    />
  );
}

function KhoanChuyenTab({ quy, xemTatCa, nguoiOptions, emailLoc, setEmailLoc, ten, coTheDieuChinh, soDuCua, onChanged }: {
  quy: "kh" | "ktv"; // quy KTV (tab Khoản chuyển tiền) / quy KH chuyen (tab Quỹ KH chuyển)
  xemTatCa: boolean;
  nguoiOptions: { value: string; label: string }[];
  emailLoc: string;
  setEmailLoc: (v: string) => void;
  ten: (e: string | null | undefined) => string;
  coTheDieuChinh: boolean;
  soDuCua: (email: string) => number;
  onChanged: () => void;
}) {
  const addToast = useToast();
  const [suaKhoan, setSuaKhoan] = useState<KhoanRow | null>(null);
  const [huyKhoan, setHuyKhoan] = useState<KhoanRow | null>(null);
  const [page, setPage] = useState(1);
  // v1.604: ket qua CHON NHIEU -> ?ket_qua=a|b (backend HOAC).
  const [locChon, setLocChon] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [tu, setTu] = useState("");
  const [den, setDen] = useState("");
  const params = new URLSearchParams();
  params.set("quy", quy);
  if (emailLoc) params.set("email", emailLoc);
  if (locChon.size) params.set("ket_qua", [...locChon].join("|"));
  if (q.trim()) params.set("q", q.trim());
  if (tu) params.set("tu", tu);
  if (den) params.set("den", den);
  // v1.604: loc + sap xep kieu Excel tren tieu de (server: cung API, ?cot= tra gia tri; cf/cs/cd di kem ca danh sach + file Excel).
  const locKc = useLocServer("/quy-ktv/khoan-chuyen", Object.fromEntries([...params].filter(([k]) => k !== "page" && k !== "pageSize")), { duyet_luc: "Thời gian", ma: "Mã HĐ / PXK", nguoi: "Người chuyển", kq: "Kết quả", can: "Cần chuyển", thuc: "Thực nhận", chenh: "Chênh lệch", ghi_chu: "Ghi chú", ke_toan: "Kế toán", tt: "Trạng thái phiếu" }, { nguoi: ten, ke_toan: ten }, () => setPage(1));
  for (const [k, v] of Object.entries(locKc.queryParams)) if (v != null) params.set(k, String(v));
  const qs = params.toString();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["quy-ktv-khoan", qs, page],
    queryFn: () => api.get<{ rows: KhoanRow[]; total: number; tongThucNhan: number; tongDu: number }>(`/quy-ktv/khoan-chuyen?${qs}${qs ? "&" : ""}page=${page}&pageSize=20`),
  });
  // "Xem ảnh nhanh" (2026-09-30): moi anh cua cac khoan tren trang dang xem, chuyen anh xuyen qua cac khoan.
  const [xemAnh, setXemAnh] = useState<number | null>(null);
  const anhDs: AnhXem[] = [];
  const batDauAnh = new Map<number, number>();
  for (const k of data?.rows ?? []) {
    batDauAnh.set(k.id, anhDs.length);
    const urls = anhCua(k);
    const tienDoc = docTienDocMap(k.tien_doc_anh);
    const anhTruoc = new Set(docDsAnh(k.anh_truoc));
    const kq = KET_QUA[k.trang_thai];
    // Doi soat (2026-09-30): anh tinh vao khoan nay = bo anh da ghi nhan o lan duyet truoc; so doi chieu = Ke toan xac nhan
    // thuc nhan (khoan da duyet/huy) hoac so can chuyen (khoan tu choi).
    const urlsTinh = urls.filter((u) => !anhTruoc.has(u));
    const soSanh =
      k.trang_thai !== "Tu choi" && k.so_tien_thuc_nhan != null
        ? { nhan: t("Kế toán xác nhận"), giaTri: k.so_tien_thuc_nhan }
        : k.so_tien_can_chuyen != null
          ? { nhan: t("Cần chuyển"), giaTri: k.so_tien_can_chuyen }
          : null;
    urls.forEach((url, i) => {
      anhDs.push({
        url,
        tieuDe: k.ma_xuat_kho && k.ma_xuat_kho !== k.phieu_xuat_kho_id ? `${k.ma_xuat_kho} · ${k.phieu_xuat_kho_id}` : k.phieu_xuat_kho_id,
        phu: t("Ảnh {a}/{b} · khoản #{c}", { a: i + 1, b: urls.length, c: k.id }),
        trangThai: (
          <>
            <Badge tone={kq?.tone ?? "gray"}>{kq ? t(kq.label) : k.trang_thai}</Badge>
            {k.trang_thai_phieu === "Ke toan huy" && <Badge tone="gray">{t("Phiếu đã hủy")}</Badge>}
          </>
        ),
        urlsNhom: urls,
        urlsTinh,
        tienDoc,
        tien: [
          { nhan: t("Cần chuyển"), giaTri: fmtVND(k.so_tien_can_chuyen) },
          {
            nhan: k.thuc_nhan_goc != null ? t("Kế toán xác nhận (đã sửa)") : t("Kế toán xác nhận"),
            giaTri: k.so_tien_thuc_nhan == null ? "—" : fmtVND(k.so_tien_thuc_nhan),
          },
        ],
        soSanh,
        chungTu: [
          { nhan: t("Mã HĐ"), giaTri: maHdCua(k.ma_xuat_kho, k.phieu_xuat_kho_id) },
          { nhan: t("Mã PXK"), giaTri: k.phieu_xuat_kho_id },
          { nhan: t("Người chuyển"), giaTri: ten(quyCuaKhoan(k)) || "—" },
          { nhan: t("KTV báo chuyển lúc"), giaTri: k.ktv_bao_chuyen_luc ? fmtDateTime(k.ktv_bao_chuyen_luc) : "—" },
          { nhan: t("Kế toán xử lý"), giaTri: `${ten(k.nguoi_huy ?? k.nguoi_duyet)} · ${fmtDateTime(k.huy_luc ?? k.duyet_luc)}` },
        ],
        ghiChu: [
          ...(k.ghi_chu_ktv ? [{ nhan: t("Ghi chú KTV"), giaTri: k.ghi_chu_ktv }] : []),
          ...(k.trang_thai !== "Da duyet" && lyDoKhoan(k) ? [{ nhan: k.trang_thai === "Tu choi" ? t("Lý do từ chối") : t("Lý do hủy"), giaTri: lyDoKhoan(k) }] : []),
          ...(k.thuc_nhan_goc != null ? [{ nhan: t("Thực nhận trước khi sửa"), giaTri: fmtVND(k.thuc_nhan_goc) }] : []),
          ...(k.ly_do_sua ? [{ nhan: t("Lý do sửa tiền"), giaTri: k.ly_do_sua }] : []),
        ],
      });
    });
  }

  const [dangTai, setDangTai] = useState(false);
  async function taiExcel() {
    setDangTai(true);
    try {
      const res = await api.get<{ rows: KhoanRow[] }>(`/quy-ktv/khoan-chuyen?${qs}`);
      const rows = res.rows.map((k) => {
        const anh = anhCua(k);
        return {
          "Thời gian Kế toán xử lý": k.duyet_luc,
          "Mã HĐ": k.ma_xuat_kho ?? k.phieu_xuat_kho_id,
          "Người chuyển tiền": ten(quyCuaKhoan(k)),
          "Kết quả": KET_QUA[k.trang_thai]?.label ?? k.trang_thai,
          "Phiếu đã hủy": k.trang_thai_phieu === "Ke toan huy" ? "Có" : "",
          "Tổng tiền phiếu": k.tong_phieu,
          "Tiền cần chuyển": k.so_tien_can_chuyen,
          "Tiền thực chuyển": k.so_tien_thuc_nhan,
          "Thực nhận lúc duyệt (trước khi sửa)": k.thuc_nhan_goc ?? "",
          "Lý do sửa": k.ly_do_sua ?? "",
          "Dư vào quỹ": Math.max(0, chenhLech(k)),
          "Thiếu": Math.max(0, -chenhLech(k)),
          "Ghi chú KTV": k.ghi_chu_ktv ?? "",
          "KTV báo chuyển lúc": k.ktv_bao_chuyen_luc ?? "",
          "Lý do từ chối": k.ly_do_tu_choi ?? "",
          "Kế toán": ten(k.nguoi_duyet),
          "Hủy lúc": k.huy_luc ?? "",
          "Người hủy": ten(k.nguoi_huy),
          "Lý do hủy": k.ly_do_huy ?? "",
          "Dữ liệu trước khi có quỹ": k.lich_su ? "Có" : "",
          ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`Ảnh ${i + 1}`, anh[i] ?? ""])),
        };
      });
      await exportRowsToExcel(rows, "khoan_chuyen_tien.xlsx", "Khoản chuyển tiền", undefined, {
        linkFields: [0, 1, 2, 3, 4].map((i) => `Ảnh ${i + 1}`),
      });
    } catch (err) {
      addToast(t("Không tải được file: ") + describeApiError(err));
    } finally {
      setDangTai(false);
    }
  }

  const columns: Column<KhoanRow>[] = [
    { key: "duyet_luc", filter: locKc.nut("duyet_luc"), header: t("Thời gian"), render: (k) => fmtDateTime(k.duyet_luc), mobile: "meta" },
    {
      key: "ma", filter: locKc.nut("ma"), header: t("Mã HĐ / PXK"), mobile: "title",
      render: (k) => (
        <span className="inline-flex items-center gap-1.5">
          <MaPhieuLink id={k.phieu_xuat_kho_id} nhan={k.ma_xuat_kho ?? k.phieu_xuat_kho_id} />
          {/* Phieu huy SAU khi da tra tien - khoan van "Da duyet". Tien di 1 trong 3 noi (2026-10-23, truoc day luon ghi "tiền về quỹ"):
              hoan ve quy du / di THEO DON (don chuyen cho hang mang tien) roi sang phieu khac / con giu o don cho hang. */}
          {k.trang_thai_phieu === "Ke toan huy" && k.trang_thai === "Da duyet" && <TienPhieuHuy k={k} />}
        </span>
      ),
    },
    ...(xemTatCa ? [{ key: "nguoi", filter: locKc.nut("nguoi"), header: t("Người chuyển"), render: (k: KhoanRow) => ten(quyCuaKhoan(k)), mobile: "sub" as const }] : []),
    {
      key: "kq", filter: locKc.nut("kq"), header: t("Kết quả"), mobile: "badge",
      render: (k) => <Badge tone={KET_QUA[k.trang_thai]?.tone ?? "gray"}>{KET_QUA[k.trang_thai] ? t(KET_QUA[k.trang_thai].label) : k.trang_thai}</Badge>,
    },
    { key: "can", filter: locKc.nut("can"), header: t("Cần chuyển"), className: "text-right", mobile: "meta", render: (k) => <Money>{fmtVND(k.so_tien_can_chuyen)}</Money> },
    {
      key: "thuc", filter: locKc.nut("thuc"), header: t("Thực nhận"), className: "text-right", mobile: "meta",
      render: (k) =>
        k.so_tien_thuc_nhan == null ? "—" : (
          <span title={k.thuc_nhan_goc != null ? t("Sửa từ {a}{b}", { a: fmtVND(k.thuc_nhan_goc), b: k.ly_do_sua ? " — " + k.ly_do_sua : "" }) : undefined}>
            {k.trang_thai === "Da huy" ? <s><Money>{fmtVND(k.so_tien_thuc_nhan)}</Money></s> : <b><Money>{fmtVND(k.so_tien_thuc_nhan)}</Money></b>}
            {k.thuc_nhan_goc != null && <span className="ml-1 text-[11px] text-[var(--color-warning-strong)]">{t("(đã sửa)")}</span>}
          </span>
        ),
    },
    { key: "chenh", filter: locKc.nut("chenh"), header: t("Chênh lệch"), render: (k) => (k.lich_su ? <span className="text-[var(--color-text-faint)]" title={t("Duyệt trước khi có quỹ — coi như nhận đủ")}>{t("Trước khi có quỹ")}</span> : <ChenhLech k={k} />) },
    { key: "anh", header: t("Ảnh"), render: (k) => <BangChungAnhList urls={anhCua(k)} onXem={(i) => setXemAnh((batDauAnh.get(k.id) ?? 0) + i)} /> },
    {
      key: "ghi_chu", filter: locKc.nut("ghi_chu"), header: t("Ghi chú / lý do"),
      render: (k) => <span className="block max-w-[260px] truncate" title={lyDoKhoan(k) ?? ""}>{lyDoKhoan(k)}</span>,
    },
    { key: "ke_toan", filter: locKc.nut("ke_toan"), header: t("Kế toán"), render: (k) => ten(k.nguoi_huy ?? k.nguoi_duyet) },
    ...(coTheDieuChinh
      ? [{
          key: "tt", filter: locKc.nut("tt"), header: "", mobileHint: "actions" as const,
          render: (k: KhoanRow) =>
            k.trang_thai !== "Da duyet" ? null : (
              <div className="flex gap-1.5">
                <Btn size="sm" variant="ghost" onClick={() => setSuaKhoan(k)}>{t("Sửa tiền")}</Btn>
                {!!k.huy_duoc && <Btn size="sm" variant="danger" onClick={() => setHuyKhoan(k)}>{t("Hủy khoản")}</Btn>}
              </div>
            ),
        }]
      : []),
  ];

  return (
    <div className="space-y-3">
      <LenTren>
      <div className="flex flex-wrap items-center gap-2">
        {xemTatCa && <ChonNguoi emailLoc={emailLoc} setEmailLoc={(v) => { setEmailLoc(v); setPage(1); }} options={nguoiOptions} />}
        <ChonNhieu
          tieuDe={t("Kết quả")}
          value={locChon}
          onChange={(v) => { setLocChon(v); setPage(1); }}
          options={[
            { value: "Da duyet", label: t("Đã duyệt") },
            { value: "du", label: t("Đã duyệt — dư vào quỹ") },
            { value: "thieu", label: t("Đã duyệt — thiếu") },
            { value: "Tu choi", label: t("Từ chối") },
            { value: "Da huy", label: t("Đã hủy (duyệt nhầm)") },
          ]}
        />
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={t("Tìm mã HĐ / PXK")} className="o-tim focus-ring w-44 rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-base sm:text-sm" />
        <label className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">{t("Từ||ngày")}
          <input type="date" value={tu} onChange={(e) => { setTu(e.target.value); setPage(1); }} className="focus-ring rounded-lg border border-[var(--color-border)] px-2 py-1 text-base sm:text-sm" />
        </label>
        <label className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">{t("đến||ngày")}
          <input type="date" value={den} onChange={(e) => { setDen(e.target.value); setPage(1); }} className="focus-ring rounded-lg border border-[var(--color-border)] px-2 py-1 text-base sm:text-sm" />
        </label>
        <Btn variant="ghost" size="sm" onClick={() => void taiExcel()} disabled={dangTai}>{dangTai ? t("Đang tải...") : t("⬇ Tải Excel")}</Btn>
      </div>
      </LenTren>
      {data && (
        <div className="text-xs text-[var(--color-text-secondary)]">
          {t("{a} khoản · Thực nhận", { a: data.total })} <b className="text-[var(--color-text)]"><Money>{fmtVND(data.tongThucNhan)}</Money></b>
          {data.tongDu > 0 && <> {t("· Dư vào quỹ")} <b className="text-[var(--color-success-strong)]"><Money>{fmtVND(data.tongDu)}</Money></b></>}
        </div>
      )}
      {xemAnh != null && <XemAnhNhanh items={anhDs} batDau={xemAnh} onClose={() => setXemAnh(null)} />}
      {locKc.thanh}
      <PaginatedTable
        columns={columns}
        rows={data?.rows ?? []}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        page={page}
        pageSize={20}
        total={data?.total ?? 0}
        onPageChange={setPage}
        rowKey={(k) => k.id}
        emptyText={t("Chưa có khoản chuyển tiền nào")}
      />
      {suaKhoan && (
        <SuaThucNhanModal
          k={suaKhoan}
          soDu={soDuCua(quyCuaKhoan(suaKhoan))}
          ten={ten}
          onClose={() => setSuaKhoan(null)}
          onDone={(soDu) => { addToast(t("Đã sửa số thực nhận — quỹ còn {a}", { a: fmtVND(soDu) })); setSuaKhoan(null); onChanged(); }}
        />
      )}
      {huyKhoan && (
        <HuyKhoanModal
          k={huyKhoan}
          ten={ten}
          onClose={() => setHuyKhoan(null)}
          onDone={(phieuDaHuy) => {
            addToast(phieuDaHuy ? t("Đã hủy khoản — đã trừ khỏi quỹ") : t("Đã hủy khoản — phiếu về chờ Kế toán duyệt lại"));
            setHuyKhoan(null);
            onChanged();
          }}
        />
      )}
    </div>
  );
}

const nhanO = "text-[11px] font-bold uppercase tracking-wide text-[var(--color-text-secondary)]";
const oNhap = "focus-ring mt-1 w-full rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-base sm:text-sm";

/** Ke toan sua so THUC NHAN cua 1 khoan da duyet (POST /quy-ktv/khoan-chuyen/:id/sua). Tang: cong quy + tu tru phieu con
 * thieu. Giam: tru quy, chi khi quy con du (backend kiem lai + bao ly do). */
function SuaThucNhanModal({ k, soDu, ten, onClose, onDone }: {
  k: KhoanRow;
  soDu: number;
  ten: (e: string | null | undefined) => string;
  onClose: () => void;
  onDone: (soDu: number) => void;
}) {
  const addToast = useToast();
  const cu = k.so_tien_thuc_nhan ?? 0;
  const [soTien, setSoTien] = useState(String(cu));
  const [lyDo, setLyDo] = useState("");
  const moi = Number(soTien);
  const chenh = moi - cu;
  const hopLe = Number.isInteger(moi) && moi > 0 && chenh !== 0 && !!lyDo.trim();
  const khongDu = chenh < 0 && soDu < -chenh;
  const tatCaAnh = anhCua(k);
  const daCo = new Set(docDsAnh(k.anh_truoc));
  const doc = useDocTienAnh(tatCaAnh.filter((u) => !daCo.has(u)), docTienDocMap(k.tien_doc_anh));
  const mut = useMutation({
    mutationFn: () => api.post<{ soDuQuy: number }>(`/quy-ktv/khoan-chuyen/${k.id}/sua`, { so_tien_thuc_nhan: moi, ly_do: lyDo.trim() }),
    onSuccess: (r) => onDone(r.soDuQuy),
    onError: (err) => addToast(t("Lỗi: ") + describeApiError(err)),
  });
  return (
    <Modal open onClose={onClose} title={t("Sửa tiền thực nhận — {a}", { a: k.ma_xuat_kho ?? k.phieu_xuat_kho_id })}>
      <div className="space-y-3 text-sm">
        <div className="text-[var(--color-text-secondary)]">
          {ten(quyCuaKhoan(k))} · {t("duyệt {a} · cần chuyển", { a: fmtDateTime(k.duyet_luc) })} <Money>{fmtVND(k.so_tien_can_chuyen)}</Money>
        </div>
        <div>
          {t("Thực nhận đang ghi:")} <b><Money>{fmtVND(cu)}</Money></b>
          {k.thuc_nhan_goc != null && <span className="text-[var(--color-text-secondary)]"> {t("(lúc duyệt:")} <Money>{fmtVND(k.thuc_nhan_goc)}</Money>)</span>}
        </div>
        <div>
          <label className={nhanO}>{t("Số thực nhận đúng")}</label>
          <input type="number" min={1} inputMode="numeric" value={soTien} onChange={(e) => setSoTien(e.target.value)} className={oNhap} />
          <div className="mt-1">
            <TienDocTuAnh doc={doc} soSoSanh={moi > 0 ? moi : null} nhan={t("số thực nhận")} sttCua={(u) => tatCaAnh.indexOf(u) + 1} />
          </div>
          {moi > 0 && chenh !== 0 && (
            <div className={`mt-1 text-xs ${khongDu ? "text-[var(--color-danger-strong)]" : "text-[var(--color-text-secondary)]"}`}>
              {chenh > 0 ? (
                <>{t("Cộng thêm")} <Money>{fmtVND(chenh)}</Money> {t("vào quỹ — tự trừ cho phiếu này nếu còn thiếu, dư trừ tiếp phiếu đang chờ tiền.")}</>
              ) : khongDu ? (
                <>{t("Cần trừ")} <Money>{fmtVND(-chenh)}</Money> {t("nhưng quỹ chỉ còn")} <Money>{fmtVND(soDu)}</Money> {t("(tiền đã dùng trả phiếu) — không sửa được. Nếu duyệt nhầm, dùng \"Hủy khoản\" rồi duyệt lại.")}</>
              ) : (
                <>{t("Trừ")} <Money>{fmtVND(-chenh)}</Money> {t("khỏi quỹ — quỹ còn")} <Money>{fmtVND(soDu + chenh)}</Money>.</>
              )}
            </div>
          )}
        </div>
        <div>
          <label className={nhanO}>{t("Lý do sửa (bắt buộc)")}</label>
          <textarea value={lyDo} onChange={(e) => setLyDo(e.target.value)} rows={2} placeholder={t("Vd: Nhập nhầm, sao kê thực nhận 250.000đ")} className={oNhap} />
        </div>
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose} disabled={mut.isPending}>{t("Đóng")}</Btn>
          <Btn onClick={() => mut.mutate()} disabled={!hopLe || khongDu || mut.isPending} loading={mut.isPending}>{t("Lưu số thực nhận")}</Btn>
        </div>
      </div>
    </Modal>
  );
}

/** Ke toan HUY 1 khoan da duyet nham (POST /quy-ktv/khoan-chuyen/:id/huy) - bam 2 lan de xac nhan. */
function HuyKhoanModal({ k, ten, onClose, onDone }: {
  k: KhoanRow;
  ten: (e: string | null | undefined) => string;
  onClose: () => void;
  onDone: (phieuDaHuy: boolean) => void;
}) {
  const addToast = useToast();
  const [lyDo, setLyDo] = useState("");
  const [xacNhan, setXacNhan] = useState(false);
  const phieuDaHuy = k.trang_thai_phieu === "Ke toan huy";
  const mut = useMutation({
    mutationFn: () => api.post<{ phieuDaHuy: boolean }>(`/quy-ktv/khoan-chuyen/${k.id}/huy`, { ly_do: lyDo.trim() }),
    onSuccess: (r) => onDone(r.phieuDaHuy),
    onError: (err) => { setXacNhan(false); addToast(t("Lỗi: ") + describeApiError(err)); },
  });
  return (
    <Modal open onClose={onClose} title={t("Hủy khoản chuyển tiền — {a}", { a: k.ma_xuat_kho ?? k.phieu_xuat_kho_id })}>
      <div className="space-y-3 text-sm">
        <div className="text-[var(--color-text-secondary)]">
          {t("{a} · duyệt {b} · thực nhận", { a: ten(quyCuaKhoan(k)), b: fmtDateTime(k.duyet_luc) })}
          <b className="text-[var(--color-text)]"><Money>{fmtVND(k.so_tien_thuc_nhan)}</Money></b>
        </div>
        <div className="rounded-lg bg-[var(--color-warning-soft)] px-3 py-2 text-[13px] text-[var(--color-text-body)]">
          {phieuDaHuy ? (
            <>{t("Phiếu đã hủy, tiền đã về quỹ — hủy khoản sẽ")} <b>{t("trừ")} <Money>{fmtVND(k.so_tien_thuc_nhan)}</Money> {t("khỏi quỹ")}</b> {t("của người nhận hàng.")}</>
          ) : (
            <>
              {t("Hệ thống")} <b>{t("rút lại phần tiền phiếu đã được trả")}</b> {t("từ lần duyệt này, trừ")} <Money>{fmtVND(k.so_tien_thuc_nhan)}</Money>{" "}
              {t("khỏi quỹ và đưa phiếu về")} <b>{t("\"KTV đã chuyển\"")}</b>{" "}
              {t("(giữ ảnh bằng chứng) để Kế toán duyệt lại số đúng hoặc Từ chối. Không hủy được nếu phần dư đã dùng trả phiếu khác.")}
            </>
          )}
        </div>
        <div>
          <label className={nhanO}>{t("Lý do hủy (bắt buộc)")}</label>
          <textarea value={lyDo} onChange={(e) => { setLyDo(e.target.value); setXacNhan(false); }} rows={2} placeholder={t("Vd: Duyệt nhầm, sao kê chưa có tiền")} className={oNhap} />
        </div>
        <div className="flex items-center justify-end gap-2">
          {xacNhan && <span className="text-[11px] font-medium text-[var(--color-danger-strong)]">{t("Bấm lần nữa để xác nhận hủy")}</span>}
          <Btn variant="ghost" onClick={onClose} disabled={mut.isPending}>{t("Đóng")}</Btn>
          <Btn variant="danger" onClick={() => (xacNhan ? mut.mutate() : setXacNhan(true))} disabled={!lyDo.trim() || mut.isPending} loading={mut.isPending}>
            {xacNhan ? t("Xác nhận hủy khoản") : t("Hủy khoản")}
          </Btn>
        </div>
      </div>
    </Modal>
  );
}

function SoDuTab({ rows, isLoading, isError, ten, coTheDieuChinh, onXemSoQuy, onDieuChinh, onHoanTien }: {
  rows: TongQuanRow[];
  isLoading: boolean;
  isError: boolean;
  ten: (e: string | null | undefined) => string;
  coTheDieuChinh: boolean;
  onXemSoQuy: (email: string) => void;
  onDieuChinh: (r: TongQuanRow) => void;
  onHoanTien: (email: string) => void;
}) {
  const [q, setQ] = useState("");
  const [chiCoQuy, setChiCoQuy] = useState(false);
  const [page, setPage] = useState(1);
  // Loc so du theo ky (2026-12-05): chon Tu / Den ngay -> them cot Dau ky / Tang / Giam / Cuoi ky (GET /quy-ktv/so-du-ky).
  const [tu, setTu] = useState("");
  const [den, setDen] = useState("");
  const coKy = !!(tu || den);
  const kySai = !!(tu && den && tu > den);
  const kyQ = useQuery({
    queryKey: ["quy-ktv-so-du-ky", tu, den],
    queryFn: () => api.get<{ rows: SoDuKyRow[] }>(`/quy-ktv/so-du-ky?${new URLSearchParams({ ...(tu ? { tu } : {}), ...(den ? { den } : {}) })}`),
    enabled: coKy && !kySai,
  });
  const kyMap = useMemo(() => new Map((kyQ.data?.rows ?? []).map((k) => [k.email, k])), [kyQ.data]);
  const kyCua = (email: string): SoDuKyRow => kyMap.get(email) ?? { email, dau_ky: 0, tang_ky: 0, giam_ky: 0, cuoi_ky: 0, so_gd_ky: 0 };
  const locTim = rows.filter((r) => (!chiCoQuy || (coKy ? kyCua(r.email).cuoi_ky : r.so_du) > 0) && (!q.trim() || khopTim(`${ten(r.email)} ${r.email}`, q)));
  // v1.604: loc + sap xep kieu Excel tren tieu de (client - danh sach da tai het).
  const locSd = useLocClient(locTim, [
    { k: "nguoi", l: "Người nhận hàng", v: (r: TongQuanRow) => ten(r.email) || r.email },
    { k: "dau_ky", l: "Đầu kỳ", v: (r: TongQuanRow) => kyCua(r.email).dau_ky, so: true },
    { k: "tang_ky", l: "Tăng trong kỳ", v: (r: TongQuanRow) => kyCua(r.email).tang_ky, so: true },
    { k: "giam_ky", l: "Giảm trong kỳ", v: (r: TongQuanRow) => kyCua(r.email).giam_ky, so: true },
    { k: "cuoi_ky", l: "Cuối kỳ", v: (r: TongQuanRow) => kyCua(r.email).cuoi_ky, so: true },
    { k: "so_du", l: "Quỹ dư", v: (r: TongQuanRow) => r.so_du, so: true },
    { k: "con", l: "Còn phải chuyển", v: (r: TongQuanRow) => r.con_phai_chuyen, so: true },
    { k: "nhan", l: "Đã xác nhận nhận", v: (r: TongQuanRow) => r.tong_thuc_nhan, so: true },
    { k: "khoan", l: "Số khoản", v: (r: TongQuanRow) => r.so_khoan_duyet, so: true },
    { k: "lan_cuoi", l: "Lần cuối", v: (r: TongQuanRow) => (r.lan_cuoi ? r.lan_cuoi.slice(0, 10) : "") },
  ], () => setPage(1));
  const loc = locSd.dong;
  const trang = loc.slice((page - 1) * 20, page * 20);
  const addToast = useToast();
  async function taiExcel() {
    try {
      const nhanKy = `${tu ? fmtNgay(tu) : t("đầu")} → ${den ? fmtNgay(den) : t("nay")}`;
      await exportRowsToExcel(loc.map((r) => ({
        "Người nhận hàng": ten(r.email) || r.email,
        "Email": r.email,
        ...(coKy ? {
          "Kỳ": nhanKy,
          "Số dư đầu kỳ": kyCua(r.email).dau_ky,
          "Tăng trong kỳ": kyCua(r.email).tang_ky,
          "Giảm trong kỳ": -kyCua(r.email).giam_ky,
          "Số dư cuối kỳ": kyCua(r.email).cuoi_ky,
          "Số giao dịch trong kỳ": kyCua(r.email).so_gd_ky,
        } : {}),
        "Quỹ dư hiện tại": r.so_du,
        "Tạm giữ hoàn tiền": r.tam_giu ?? 0,
        "Còn phải chuyển": r.con_phai_chuyen,
        "Số phiếu chờ tiền": r.so_phieu_cho,
        "Đã xác nhận nhận": r.tong_thuc_nhan,
        "Số khoản đã duyệt": r.so_khoan_duyet,
        "Số lần từ chối": r.so_lan_tu_choi,
        "Lần cuối": r.lan_cuoi ?? "",
        "Quỹ cập nhật lúc": r.cap_nhat_luc ?? "",
      })), coKy ? `so_du_quy_${tu || "dau"}_${den || "nay"}.xlsx` : "so_du_quy.xlsx", "Số dư quỹ");
    } catch (err) {
      addToast(t("Không tải được file: ") + describeApiError(err));
    }
  }
  const columns: Column<TongQuanRow>[] = [
    { key: "nguoi", filter: locSd.nut("nguoi"), header: t("Người nhận hàng"), render: (r) => <span className="font-semibold">{ten(r.email) || r.email}</span>, mobile: "title" },
    ...(coKy ? [
      { key: "dau_ky", filter: locSd.nut("dau_ky"), header: t("Đầu kỳ"), className: "text-right", render: (r: TongQuanRow) => <Money>{fmtVND(kyCua(r.email).dau_ky)}</Money> },
      { key: "tang_ky", filter: locSd.nut("tang_ky"), header: t("Tăng trong kỳ"), className: "text-right", render: (r: TongQuanRow) => (kyCua(r.email).tang_ky ? <span className="text-[var(--color-success-strong)]">+<Money>{fmtVND(kyCua(r.email).tang_ky)}</Money></span> : "—") },
      { key: "giam_ky", filter: locSd.nut("giam_ky"), header: t("Giảm trong kỳ"), className: "text-right", render: (r: TongQuanRow) => (kyCua(r.email).giam_ky ? <span className="text-[var(--color-danger-strong)]">−<Money>{fmtVND(-kyCua(r.email).giam_ky)}</Money></span> : "—") },
      { key: "cuoi_ky", filter: locSd.nut("cuoi_ky"), header: t("Cuối kỳ"), className: "text-right", mobile: "meta" as const, render: (r: TongQuanRow) => <b><Money>{fmtVND(kyCua(r.email).cuoi_ky)}</Money></b> },
    ] : []),
    { key: "so_du", filter: locSd.nut("so_du"), header: coKy ? t("Quỹ dư hiện tại") : t("Quỹ dư"), className: "text-right", render: (r) => <b className={r.so_du > 0 ? "text-[var(--color-success-strong)]" : "text-[var(--color-text-faint)]"}><Money>{fmtVND(r.so_du)}</Money></b>, mobile: "badge" },
    {
      key: "tam_giu", header: t("Tạm giữ hoàn tiền"), className: "text-right",
      render: (r) => ((r.tam_giu ?? 0) > 0 ? <span className="text-[var(--color-warning-strong)]"><Money>{fmtVND(r.tam_giu)}</Money></span> : "—"),
    },
    { key: "con", filter: locSd.nut("con"), header: t("Còn phải chuyển"), className: "text-right", render: (r) => (r.con_phai_chuyen > 0 ? <span><Money>{fmtVND(r.con_phai_chuyen)}</Money> <span className="text-[var(--color-text-faint)]">{t("({a} phiếu)", { a: r.so_phieu_cho })}</span></span> : "—") },
    { key: "nhan", filter: locSd.nut("nhan"), header: t("Đã xác nhận nhận"), className: "text-right", render: (r) => <Money>{fmtVND(r.tong_thuc_nhan)}</Money> },
    { key: "khoan", filter: locSd.nut("khoan"), header: t("Số khoản"), render: (r) => `${r.so_khoan_duyet}${r.so_lan_tu_choi ? t(" (+{a} từ chối)", { a: r.so_lan_tu_choi }) : ""}` },
    { key: "lan_cuoi", filter: locSd.nut("lan_cuoi"), header: t("Lần cuối"), render: (r) => (r.lan_cuoi ? fmtDateTime(r.lan_cuoi) : "—"), mobile: "meta" },
    {
      key: "tt", header: "", mobileHint: "actions",
      render: (r) => (
        <div className="flex gap-1.5">
          <Btn size="sm" variant="ghost" onClick={() => onXemSoQuy(r.email)}>{t("Sổ quỹ")}</Btn>
          {coTheDieuChinh && r.so_du > 0 && <Btn size="sm" variant="ghost" onClick={() => onHoanTien(r.email)}>{t("Hoàn tiền")}</Btn>}
          {coTheDieuChinh && <Btn size="sm" variant="subtle" onClick={() => onDieuChinh(r)}>{t("Điều chỉnh")}</Btn>}
        </div>
      ),
    },
  ];
  return (
    <div className="space-y-3">
      <LenTren>
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={t("Tìm theo tên / email")} className="o-tim focus-ring w-56 rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-base sm:text-sm" />
        <label className="flex items-center gap-1.5 text-sm text-[var(--color-text-body)]">
          <input type="checkbox" checked={chiCoQuy} onChange={(e) => { setChiCoQuy(e.target.checked); setPage(1); }} /> {t("Chỉ người có quỹ dư")}
        </label>
        <label className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">{t("Số dư từ ngày")}
          <input type="date" value={tu} onChange={(e) => { setTu(e.target.value); setPage(1); }} className={`focus-ring rounded-lg border px-2 py-1 text-base sm:text-sm ${tu ? "border-[var(--color-primary)]" : "border-[var(--color-border)]"}`} />
        </label>
        <label className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">{t("đến||ngày")}
          <input type="date" value={den} onChange={(e) => { setDen(e.target.value); setPage(1); }} className={`focus-ring rounded-lg border px-2 py-1 text-base sm:text-sm ${den ? "border-[var(--color-primary)]" : "border-[var(--color-border)]"}`} />
        </label>
        {coKy && <Btn variant="ghost" size="sm" onClick={() => { setTu(""); setDen(""); setPage(1); }}>{t("× Bỏ lọc ngày")}</Btn>}
        <Btn variant="ghost" size="sm" className="ml-auto" onClick={() => void taiExcel()} disabled={loc.length === 0 || kySai || (coKy && !kyQ.data)}>{t("⬇ Tải Excel")}</Btn>
      </div>
      </LenTren>
      {kySai && <div className="text-xs text-[var(--color-danger-strong)]">{t("Ngày bắt đầu phải trước ngày kết thúc")}</div>}
      {coKy && !kySai && (
        <div className="text-xs text-[var(--color-text-secondary)]">
          {kyQ.isLoading ? t("Đang tính số dư theo kỳ...") : kyQ.isError ? t("Không tính được số dư theo kỳ") : t("Số dư cuối kỳ = Đầu kỳ + Tăng − Giảm, tính từ Sổ quỹ. {a} / {b} người.", { a: loc.length, b: rows.length })}
        </div>
      )}
      {locSd.thanh}
      <PaginatedTable
        columns={columns}
        rows={trang}
        isLoading={isLoading}
        isError={isError}
        page={page}
        pageSize={20}
        total={loc.length}
        onPageChange={setPage}
        rowKey={(r) => r.email}
        emptyText={t("Chưa có ai có quỹ / khoản chuyển tiền")}
      />
    </div>
  );
}

function SoQuyTab({ quy, xemTatCa, nguoiOptions, emailLoc, setEmailLoc, ten }: {
  quy: "kh" | "ktv";
  xemTatCa: boolean;
  nguoiOptions: { value: string; label: string }[];
  emailLoc: string;
  setEmailLoc: (v: string) => void;
  ten: (e: string | null | undefined) => string;
}) {
  const [page, setPage] = useState(1);
  // v1.604: loai so quy CHON NHIEU (noi "|").
  const [loaiChon, setLoaiChon] = useState<Set<string>>(new Set());
  const loai = [...loaiChon].join("|");
  // Loc ngay + tim ma phieu / don (2026-12-05): ap cho ca bang, file tai ve va the tong theo ky.
  const [tu, setTu] = useState("");
  const [den, setDen] = useState("");
  const [tim, setTim] = useState("");
  const kySai = !!(tu && den && tu > den);
  const params = new URLSearchParams();
  params.set("quy", quy);
  if (emailLoc) params.set("email", emailLoc);
  if (loai) params.set("loai", loai);
  if (tu && !kySai) params.set("tu", tu);
  if (den && !kySai) params.set("den", den);
  if (tim.trim()) params.set("q", tim.trim());
  // v1.604: loc + sap xep kieu Excel tren tieu de (server: cung API, ?cot= tra gia tri; cf/cs/cd di kem ca danh sach + file Excel).
  const locSq = useLocServer("/quy-ktv/giao-dich", Object.fromEntries([...params].filter(([k]) => k !== "page" && k !== "pageSize")), { ngay: "Thời gian", nguoi: "Người nhận hàng", loai: "Loại", tien: "Số tiền", sau: "Số dư sau", pxk: "Phiếu", ghi_chu: "Ghi chú", nguoi_tao: "Người thực hiện" }, { nguoi: ten, nguoi_tao: ten, loai: (v) => t(LOAI_GIAO_DICH[v as keyof typeof LOAI_GIAO_DICH]?.label ?? v) }, () => setPage(1));
  for (const [k, v] of Object.entries(locSq.queryParams)) if (v != null) params.set(k, String(v));
  const qs = params.toString();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["quy-ktv-giao-dich", qs, page],
    queryFn: () => api.get<{ rows: GiaoDichRow[]; total: number }>(`/quy-ktv/giao-dich?${qs}${qs ? "&" : ""}page=${page}&pageSize=20`),
  });
  const addToast = useToast();
  const [dangTai, setDangTai] = useState(false);
  async function taiExcel() {
    setDangTai(true);
    try {
      const res = await api.get<{ rows: GiaoDichRow[] }>(`/quy-ktv/giao-dich?${qs}`);
      await exportRowsToExcel(res.rows.map((g) => {
        const n = nhanLoaiGiaoDich(g);
        return {
          "Thời gian": g.ngay_tao,
          "Người nhận hàng": ten(g.email) || g.email,
          "Email": g.email,
          "Loại": n ? t(n.label) : g.loai,
          "Biến động": g.so_tien,
          "Tiền theo đơn (không qua quỹ)": g.tien_theo_don ?? "",
          "Thực chi mua hàng": thucChiExcel(g).tien,
          "Tình trạng thực chi": thucChiExcel(g).tt,
          "Số dư sau": g.so_du_sau ?? "",
          "Mã HĐ / Phiếu": g.phieu_xuat_kho_id ? (g.ma_xuat_kho ?? g.phieu_xuat_kho_id) : (g.phieu_hoan_tien_id ?? ""),
          "ID phiếu xuất": g.phieu_xuat_kho_id ?? "",
          "Từ phiếu (tiền theo đơn)": g.phieu_nguon ?? "",
          "Ghi chú": g.ghi_chu ?? "",
          "Người thực hiện": g.nguoi_tao === "he-thong" ? t("Hệ thống") : ten(g.nguoi_tao),
        };
      }), tu || den ? `so_quy_${tu || "dau"}_${den || "nay"}.xlsx` : "so_quy.xlsx", "Sổ quỹ");
    } catch (err) {
      addToast(t("Không tải được file: ") + describeApiError(err));
    } finally {
      setDangTai(false);
    }
  }
  const columns: Column<GiaoDichRow>[] = [
    { key: "ngay", filter: locSq.nut("ngay"), header: t("Thời gian"), render: (g) => fmtDateTime(g.ngay_tao), mobile: "meta" },
    ...(xemTatCa ? [{ key: "nguoi", filter: locSq.nut("nguoi"), header: t("Người nhận hàng"), render: (g: GiaoDichRow) => ten(g.email), mobile: "title" as const }] : []),
    {
      key: "loai", filter: locSq.nut("loai"), header: t("Loại"), mobile: "badge",
      render: (g) => {
        const n = nhanLoaiGiaoDich(g);
        return <Badge tone={n?.tone ?? "gray"}>{n ? t(n.label) : g.loai}</Badge>;
      },
    },
    // The dien thoai (2026-11-09): truoc day chi hien Thoi gian + Loai, KHONG co so tien - KTV (khong co cot nguoi) dung so tien lam tieu de.
    {
      key: "tien", filter: locSq.nut("tien"), header: t("Biến động"), className: "text-right", mobile: xemTatCa ? "meta" : "title",
      render: (g) => (g.loai === "theo_don"
        // Tien theo don: khong doi quy (bien dong 0) - hien so tien don mang theo de doi chieu.
        ? <span className="text-[var(--color-text-secondary)]" title={t("Tiền đã thanh toán đi theo đơn từ phiếu khác sang — không cộng / trừ quỹ")}>0 <span className="text-xs">(<Money>{fmtVND(g.tien_theo_don ?? 0)}</Money> {t("theo đơn")})</span></span>
        : <b className={g.so_tien > 0 ? "text-[var(--color-success-strong)]" : "text-[var(--color-danger-strong)]"}>{g.so_tien > 0 ? "+" : "−"}<Money>{fmtVND(Math.abs(g.so_tien))}</Money></b>),
    },
    { key: "thuc_chi", header: t("Thực chi mua hàng"), className: "text-right", mobile: "meta", render: (g) => <ThucChiCell g={g} /> },
    { key: "sau", filter: locSq.nut("sau"), header: t("Số dư sau"), className: "text-right", render: (g) => (g.so_du_sau == null ? "—" : <Money>{fmtVND(g.so_du_sau)}</Money>), mobile: "meta" },
    {
      key: "pxk", filter: locSq.nut("pxk"), header: t("Phiếu||cột"), mobile: "meta",
      render: (g) => (g.phieu_xuat_kho_id
        ? <span className="inline-flex items-center gap-1">
            {g.phieu_nguon && <><MaPhieuLink id={g.phieu_nguon} nhan={g.phieu_nguon} /><span className="text-[var(--color-text-faint)]">→</span></>}
            <MaPhieuLink id={g.phieu_xuat_kho_id} nhan={g.ma_xuat_kho ?? g.phieu_xuat_kho_id} />
          </span>
        : g.phieu_hoan_tien_id ?? "—"),
    },
    { key: "ghi_chu", filter: locSq.nut("ghi_chu"), header: t("Ghi chú"), mobile: "sub", render: (g) => <span className="block max-w-[300px] truncate" title={g.ghi_chu ?? ""}>{g.ghi_chu}</span> },
    { key: "nguoi_tao", filter: locSq.nut("nguoi_tao"), header: t("Người thực hiện"), render: (g) => (g.nguoi_tao === "he-thong" ? t("Hệ thống") : ten(g.nguoi_tao)) },
  ];
  const qsTong = new URLSearchParams({
    quy, ...(emailLoc ? { email: emailLoc } : {}), ...(tu && !kySai ? { tu } : {}), ...(den && !kySai ? { den } : {}),
  }).toString();
  const oNgay = (v: string) => `focus-ring rounded-lg border px-2 py-1 text-base sm:text-sm ${v ? "border-[var(--color-primary)]" : "border-[var(--color-border)]"}`;
  return (
    <div className="space-y-3">
      <LenTren>
      <div className="flex flex-wrap items-center gap-2">
        {xemTatCa && <ChonNguoi emailLoc={emailLoc} setEmailLoc={(v) => { setEmailLoc(v); setPage(1); }} options={nguoiOptions} />}
        <ChonNhieu
          tieuDe={t("Loại")}
          value={loaiChon}
          onChange={(v) => { setLoaiChon(v); setPage(1); }}
          options={Object.entries(LOAI_GIAO_DICH).map(([value, v]) => ({ value, label: t(v.label) }))}
        />
        <input value={tim} onChange={(e) => { setTim(e.target.value); setPage(1); }} placeholder={t("Tìm mã phiếu / mã đơn")} className="o-tim focus-ring w-48 rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-base sm:text-sm" />
        <label className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">{t("Từ||ngày")}
          <input type="date" value={tu} onChange={(e) => { setTu(e.target.value); setPage(1); }} className={oNgay(tu)} />
        </label>
        <label className="flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">{t("đến||ngày")}
          <input type="date" value={den} onChange={(e) => { setDen(e.target.value); setPage(1); }} className={oNgay(den)} />
        </label>
        {(tu || den) && <Btn variant="ghost" size="sm" onClick={() => { setTu(""); setDen(""); setPage(1); }}>{t("× Bỏ lọc ngày")}</Btn>}
        <Btn variant="ghost" size="sm" className="ml-auto" onClick={() => void taiExcel()} disabled={dangTai || !data?.total}>{dangTai ? t("Đang tải...") : t("⬇ Tải Excel")}</Btn>
      </div>
      </LenTren>
      {kySai && <div className="text-xs text-[var(--color-danger-strong)]">{t("Ngày bắt đầu phải trước ngày kết thúc")}</div>}
      <TongKetQuyStrip
        qs={qsTong}
        ghiChu={tim.trim() || loai ? t("(thẻ tính theo người + ngày đang lọc, không theo ô tìm / loại)") : undefined}
      />
      {locSq.thanh}
      <PaginatedTable
        columns={columns}
        rows={data?.rows ?? []}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        page={page}
        pageSize={20}
        total={data?.total ?? 0}
        onPageChange={setPage}
        rowKey={(g) => g.id}
        emptyText={t("Chưa có biến động quỹ")}
      />
    </div>
  );
}

function DieuChinhModal({ row, ten, onClose, onDone }: {
  row: TongQuanRow & { laKhLe?: boolean };
  ten: (e: string | null | undefined) => string;
  onClose: () => void;
  onDone: (soDu: number, phieuHoanTienId?: string) => void;
}) {
  const addToast = useToast();
  const [loai, setLoai] = useState<"hoan_tien_ktv" | "cong" | "tru">("hoan_tien_ktv");
  // KTV: "Hoàn tiền" = tao PHIEU HOAN TIEN (tam giu, KTV xac nhan - migration 0090), ghi chu tuy chon. KH le: tru thang nhu cu.
  // Quy KH chuyen (khhd:) = tien cua KHACH -> hoan tra thang (khong tao phieu hoan tien cho KTV xac nhan).
  const taoPhieu = loai === "hoan_tien_ktv" && !row.laKhLe && !row.email.startsWith("khhd:");
  const [soTien, setSoTien] = useState("");
  const [lyDo, setLyDo] = useState("");
  const so = Number(soTien);
  const hopLe = Number.isInteger(so) && so > 0 && (taoPhieu || !!lyDo.trim());
  const tru = loai !== "cong";
  const sauDieuChinh = row.so_du + (tru ? -so : so);
  const mut = useMutation({
    mutationFn: () =>
      taoPhieu
        ? api.post<{ so_du: number; id: string }>("/quy-ktv/phieu-hoan-tien", { email: row.email, so_tien: so, ghi_chu: lyDo.trim() || undefined })
        : api.post<{ so_du: number; id?: string }>("/quy-ktv/dieu-chinh", {
            email: row.email,
            loai: loai === "hoan_tien_ktv" ? "hoan_tien_ktv" : "dieu_chinh",
            so_tien: loai === "tru" ? -so : so,
            ghi_chu: lyDo.trim(),
          }),
    onSuccess: (r) => onDone(r.so_du, r.id),
    onError: (err) => addToast(t("Lỗi: ") + describeApiError(err)),
  });
  return (
    <Modal open onClose={onClose} title={t("Điều chỉnh quỹ — {a}", { a: ten(row.email) || row.email })}>
      <div className="space-y-3 text-sm">
        <div>{t("Quỹ hiện tại:")} <b><Money>{fmtVND(row.so_du)}</Money></b></div>
        <div className="flex flex-col gap-1.5">
          {([
            ["hoan_tien_ktv", row.laKhLe || row.email.startsWith("khhd:") ? t("Hoàn tiền cho KH (Kế toán đã trả lại tiền cho khách) — trừ quỹ") : t("Tạo phiếu hoàn tiền cho KTV — tạm giữ khỏi quỹ, KTV xác nhận đã nhận mới trừ hẳn")],
            ["cong", t("Điều chỉnh cộng quỹ (vd nhập thiếu số thực nhận)")],
            ["tru", t("Điều chỉnh trừ quỹ (vd nhập thừa số thực nhận)")],
          ] as const).map(([v, label]) => (
            <label key={v} className="flex items-center gap-2">
              <input type="radio" name="loai-dieu-chinh" checked={loai === v} onChange={() => setLoai(v)} /> {label}
            </label>
          ))}
        </div>
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">{t("Số tiền")}</label>
          <input type="number" min={1} inputMode="numeric" value={soTien} onChange={(e) => setSoTien(e.target.value)} className="focus-ring mt-1 w-full rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-base sm:text-sm" />
          {so > 0 && (
            <div className={`mt-1 text-xs ${sauDieuChinh < 0 ? "text-[var(--color-danger-strong)]" : "text-[var(--color-text-secondary)]"}`}>
              {t("Quỹ sau khi ghi:")} <Money>{fmtVND(sauDieuChinh)}</Money>{sauDieuChinh < 0 && t(" — vượt số dư, không ghi được")}
              {!tru && t(" (tự trừ vào phiếu đang chờ tiền của người này nếu có)")}
            </div>
          )}
        </div>
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">{taoPhieu ? t("Ghi chú (không bắt buộc)") : t("Lý do (bắt buộc)")}</label>
          <textarea value={lyDo} onChange={(e) => setLyDo(e.target.value)} rows={2} placeholder={t("Vd: Đã chuyển trả KTV 80.000đ ngày 29/09, UNC số ...")} className="focus-ring mt-1 w-full rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-base sm:text-sm" />
        </div>
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose} disabled={mut.isPending}>{t("Huỷ")}</Btn>
          <Btn onClick={() => mut.mutate()} disabled={!hopLe || sauDieuChinh < 0 || mut.isPending} loading={mut.isPending}>{taoPhieu ? t("Tạo phiếu & tạm giữ tiền") : t("Ghi vào sổ quỹ")}</Btn>
        </div>
      </div>
    </Modal>
  );
}

// Tab "KH lẻ" (chot 2026-10-09, migration 0074): moi KH le = 1 nguoi nhan rieng nen quy du / phieu xuat / chuyen tien / hoan tien
// theo dung KH nhu 1 KTV. Mac dinh chi hien KH con theo doi (don mo, quy du > 0, tien dang giu tren don); "Hiện tất cả" de xem
// het. Bo sung tien / hoan tien = "Điều chỉnh" (POST /quy-ktv/dieu-chinh, Ke toan/Admin). Tien KH chuyen cho 1 phieu thi KTV/TN
// van tai bang chung o phieu xuat cua KH nhu thuong.
function KhachLeTab({ coTheDieuChinh, onXemSoQuy, onDieuChinh }: {
  coTheDieuChinh: boolean;
  onXemSoQuy: (email: string) => void;
  onDieuChinh: (k: KhachLeRow) => void;
}) {
  const [q, setQ] = useState("");
  const [nhomChon, setNhomChon] = useState<Set<string>>(new Set());
  const nhom = [...nhomChon].join("|");
  const [tatCa, setTatCa] = useState(false);
  const [page, setPage] = useState(1);
  const { data: nhomData } = useNhomKhLe();
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (nhom) params.set("nhom", nhom);
  if (tatCa) params.set("tat_ca", "1");
  params.set("page", String(page));
  params.set("pageSize", "20");
  // v1.604: loc + sap xep kieu Excel tren tieu de (server: cung API, ?cot= tra gia tri; cf/cs/cd di kem ca danh sach + file Excel).
  const locKl = useLocServer("/khach-le", Object.fromEntries([...params].filter(([k]) => k !== "page" && k !== "pageSize")), { ma: "Mã KH", sdt: "SĐT", nhom: "Nhóm", quy: "Quỹ dư", ngay: "Ngày tạo" }, undefined, () => setPage(1));
  for (const [k, v] of Object.entries(locKl.queryParams)) if (v != null) params.set(k, String(v));
  const qs = params.toString();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["khach-le", qs],
    queryFn: () => api.get<{ rows: KhachLeRow[]; total: number }>(`/khach-le?${qs}`),
  });
  const columns: Column<KhachLeRow>[] = [
    { key: "ma", filter: locKl.nut("ma"), header: t("Mã KH"), render: (k) => <span className="font-mono font-semibold">{k.ma}</span>, mobile: "title" },
    { key: "sdt", filter: locKl.nut("sdt"), header: t("SĐT"), render: (k) => (k.sdt ? <span className="font-mono">{k.sdt}</span> : <span className="text-[var(--color-text-faint)]">{t("(không có)")}</span>) },
    { key: "nhom", filter: locKl.nut("nhom"), header: t("Nhóm"), render: (k) => k.nhom_ma },
    { key: "quy", filter: locKl.nut("quy"), header: t("Quỹ dư"), className: "text-right", render: (k) => <b className={k.quy_du > 0 ? "text-[var(--color-success-strong)]" : "text-[var(--color-text-faint)]"}><Money>{fmtVND(k.quy_du)}</Money></b>, mobile: "badge" },
    { key: "giu", header: t("Tiền đã trả trên đơn"), className: "text-right", render: (k) => (k.tien_giu_tren_don > 0 ? <Money>{fmtVND(k.tien_giu_tren_don)}</Money> : "—") },
    { key: "mo", header: t("Đơn đang mở"), className: "text-right", render: (k) => `${k.so_don_mo}/${k.so_don}` },
    { key: "cho", header: t("Chờ hàng"), className: "text-right", render: (k) => (k.so_don_cho_hang > 0 ? <Badge tone="amber">{k.so_don_cho_hang}</Badge> : "—") },
    { key: "ngay", filter: locKl.nut("ngay"), header: t("Ngày tạo"), render: (k) => fmtDateTime(k.ngay_tao), mobile: "meta" },
    {
      key: "tt", header: "", mobileHint: "actions",
      render: (k) => (
        <div className="flex gap-1.5">
          <Btn size="sm" variant="ghost" onClick={() => onXemSoQuy(k.email)}>{t("Sổ quỹ")}</Btn>
          {coTheDieuChinh && <Btn size="sm" variant="subtle" onClick={() => onDieuChinh(k)}>{t("Điều chỉnh")}</Btn>}
        </div>
      ),
    },
  ];
  return (
    <div className="space-y-3">
      <LenTren>
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={t("Tìm theo SĐT / mã KH")} className="o-tim focus-ring w-56 rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-base sm:text-sm" />
        <ChonNhieu
          tieuDe={t("Nhóm")}
          value={nhomChon}
          onChange={(v) => { setNhomChon(v); setPage(1); }}
          options={(nhomData?.rows ?? []).map((r) => ({ value: r.ma_ktv, label: r.ma_ktv }))}
        />
        <label className="flex items-center gap-1.5 text-sm text-[var(--color-text-body)]">
          <input type="checkbox" checked={tatCa} onChange={(e) => { setTatCa(e.target.checked); setPage(1); }} /> {t("Hiện tất cả (cả KH đã xong)")}
        </label>
      </div>
      </LenTren>
      <MoTa className="text-xs text-[var(--color-text-secondary)]">
        {t("Mỗi KH lẻ được theo dõi riêng như 1 KTV: tiền KH chuyển cho phiếu, quỹ dư, đơn chờ hàng. Tìm đơn của KH: gõ SĐT / mã KH vào ô tìm ở Đơn hàng.")}
      </MoTa>
      {locKl.thanh}
      <PaginatedTable
        columns={columns}
        rows={data?.rows ?? []}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        page={page}
        pageSize={20}
        total={data?.total ?? 0}
        onPageChange={setPage}
        rowKey={(k) => k.ma}
        emptyText={tatCa ? t("Chưa có KH lẻ nào") : t("Không có KH lẻ nào đang cần theo dõi")}
      />
    </div>
  );
}

// TAB "Quỹ KH chuyển khoản" (2026-11-09) - "Quỹ KH chuyển khoản" cua tung KTV (khoa khhd:, migration 0111): tien KH chuyen ve cong ty
// cho don co yeu cau xuat hoa don, tach han quy du ca nhan KTV. 3 muc: so du theo KTV / so quy (moi bien dong) / khoan chuyen tien Ke toan
// xac nhan cua phieu KH - dung lai dung cac bang cua quy KTV, chi loc ?quy=kh o server.
function QuyKhTab({ rows, isLoading, isError, xemNhieuNguoi, ten, coTheDieuChinh, onDieuChinh, onChanged }: {
  rows: TongQuanRow[];
  isLoading: boolean;
  isError: boolean;
  xemNhieuNguoi: boolean;
  ten: (e: string | null | undefined) => string;
  coTheDieuChinh: boolean;
  onDieuChinh: (r: TongQuanRow) => void;
  onChanged: () => void;
}) {
  const [muc, setMuc] = useState<"so-du" | "so-quy" | "khoan">(xemNhieuNguoi ? "so-du" : "so-quy");
  const [emailLoc, setEmailLoc] = useState("");
  // Trong tab nay moi dong deu la quy KH -> chi hien ten KTV (khong lap " · Quỹ KH chuyển khoản").
  const tenNguoi = (e: string | null | undefined) => (e?.startsWith("khhd:") ? ten(e.slice(5)) : ten(e));
  const nguoiOptions = [{ value: "", label: t("Tất cả KTV") }, ...rows.map((r) => ({ value: r.email, label: tenNguoi(r.email) || r.email }))];
  const tong = rows.reduce((s, r) => s + r.so_du, 0);
  const daNhan = rows.reduce((s, r) => s + r.tong_thuc_nhan, 0);
  const conPhai = rows.reduce((s, r) => s + r.con_phai_chuyen, 0);
  const cacMuc: [typeof muc, string][] = [
    ...(xemNhieuNguoi ? [["so-du", t("Số dư theo KTV")] as [typeof muc, string]] : []),
    ["so-quy", t("Sổ quỹ KH")],
    ["khoan", t("Khoản chuyển tiền KH")],
  ];
  return (
    <div className="space-y-3">
      <MoTa className="rounded-xl border border-[var(--color-purple)]/30 bg-[var(--color-hoa-don-bg)] px-3 py-2 text-[13px] text-[var(--color-purple-strong)]">
        💳 {t("Tiền khách hàng tự chuyển khoản về công ty cho đơn tích \"Khách hàng đã chuyển khoản về công ty\" (có hay không xuất hóa đơn đều được). Quỹ gắn theo KTV nhận hàng nhưng TÁCH RIÊNG quỹ cá nhân của KTV: chỉ trả cho phiếu KH chuyển khoản; đơn hủy / từ chối thì tiền về lại quỹ này.")}
      </MoTa>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-[14px]">
        <div className="flex min-w-0">
          <StatCard label={t("Tồn quỹ KH chuyển")} value={fmtVND(tong)} color="purple" iconType={Icon.wallet}
            sub={t("{a} KTV đang có tồn", { a: rows.filter((r) => r.so_du > 0).length })} />
        </div>
        <div className="flex min-w-0">
          <StatCard label={t("Còn phải chuyển (phiếu KH)")} value={fmtVND(conPhai)} color="amber" iconType={Icon.clock}
            sub={t("{a} phiếu đang chờ tiền", { a: rows.reduce((s, r) => s + r.so_phieu_cho, 0) })} />
        </div>
        <div className="flex min-w-0">
          <StatCard label={t("Kế toán đã xác nhận nhận")} value={fmtVND(daNhan)} color="blue" iconType={Icon.check}
            sub={t("{a} khoản", { a: rows.reduce((s, r) => s + r.so_khoan_duyet, 0) })} />
        </div>
      </div>
      <Tabs tabs={cacMuc.map(([k, nhan]) => ({ key: k, label: nhan }))} active={muc} onChange={(k) => setMuc(k as typeof muc)} />
      {muc === "so-du" && xemNhieuNguoi && (
        <SoDuTab
          rows={rows}
          isLoading={isLoading}
          isError={isError}
          ten={tenNguoi}
          coTheDieuChinh={coTheDieuChinh}
          onXemSoQuy={(email) => { setEmailLoc(email); setMuc("so-quy"); }}
          onDieuChinh={onDieuChinh}
          // Quy KH = tien cua KHACH: "Hoàn tiền" tra thang cho KH qua Dieu chinh (khong tao phieu hoan tien KTV xac nhan).
          onHoanTien={(email) => { const r = rows.find((x) => x.email === email); if (r) onDieuChinh(r); }}
        />
      )}
      {muc === "so-quy" && <SoQuyTab quy="kh" xemTatCa={xemNhieuNguoi} nguoiOptions={nguoiOptions} emailLoc={emailLoc} setEmailLoc={setEmailLoc} ten={tenNguoi} />}
      {muc === "khoan" && (
        <KhoanChuyenTab
          quy="kh"
          xemTatCa={xemNhieuNguoi}
          nguoiOptions={nguoiOptions}
          emailLoc={emailLoc}
          setEmailLoc={setEmailLoc}
          ten={tenNguoi}
          coTheDieuChinh={coTheDieuChinh}
          soDuCua={(email) => rows.find((r) => r.email === email)?.so_du ?? 0}
          onChanged={onChanged}
        />
      )}
    </div>
  );
}
