import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, buildQuery } from "../../api/client";
import { Card } from "../../components/ui/Card";
import { Btn } from "../../components/ui/Btn";
import { useToast } from "../../components/ui/Toast";
import { LenDay, LenTren, MoTa } from "../../gd/oDich";
import { useLocClient } from "../../lib/useLocClient";
import { ST, cs, fPct, gioNgay, gop, n, ngayExcel, nhanThang, pct, s, type Cell, type St } from "../bcKpiExcel";

// "BC KPIs tháng" > tab "Năng suất theo vai trò" (2026-12-10, v1.615). Backend: GET /bc-kpi-thang/nang-suat (lib/nangSuatVaiTro.ts).
// 1 luot = 1 lan don / ticket / phieu ROI 1 buoc SLA (cung bo buoc cua module Vi pham) trong thang. Tinh truc tiep, khong luu ban chup.
// Excel 3 sheet giong BC KPIs Kho: "1. Năng suất vai trò" (theo buoc + theo nguoi), "Chi tiết" (tung luot), "Hướng dẫn".

type KetQua = "Duyệt / hoàn thành" | "Từ chối" | "Bị hủy khi chờ";
interface Luot {
  vai_tro: string; buoc: string; ten_buoc: string; doi_tuong: string; doi_tuong_id: string;
  vao_luc: string; xu_ly_luc: string; trang_thai_sau: string; ket_qua: KetQua;
  nguoi_xu_ly: string | null; han: string | null; gio_lv: number | null;
  trong_sla: boolean | null; giai_trinh: "Đã giải trình" | "Chờ giải trình" | "Không giải trình" | null;
}
interface BuocCfg { ma: string; ten: string; vai_tro: string; so_gio: number | null; tinh_cuoi_tuan: boolean }
interface NangSuat { thang: string; tu: string; den: string; tao_luc: string; buoc: BuocCfg[]; luot: Luot[] }

interface Tong {
  tong: number; duyet: number; tu_choi: number; huy: number; xet_sla: number; trong_sla: number; qua_han: number;
  da_gt: number; cho_gt: number; khong_gt: number; tong_gio: number; so_gio: number;
}
function gom(ds: Luot[]): Tong {
  const t: Tong = { tong: 0, duyet: 0, tu_choi: 0, huy: 0, xet_sla: 0, trong_sla: 0, qua_han: 0, da_gt: 0, cho_gt: 0, khong_gt: 0, tong_gio: 0, so_gio: 0 };
  for (const l of ds) {
    if (l.ket_qua === "Bị hủy khi chờ") { t.huy++; continue; }
    t.tong++;
    if (l.ket_qua === "Từ chối") t.tu_choi++; else t.duyet++;
    if (l.trong_sla !== null) { t.xet_sla++; if (l.trong_sla) t.trong_sla++; else t.qua_han++; }
    if (l.giai_trinh === "Đã giải trình") t.da_gt++;
    else if (l.giai_trinh === "Chờ giải trình") t.cho_gt++;
    else if (l.giai_trinh === "Không giải trình") t.khong_gt++;
    if (l.gio_lv !== null) { t.tong_gio += l.gio_lv; t.so_gio++; }
  }
  return t;
}
const tyLeSla = (t: Tong) => (t.xet_sla ? t.trong_sla / t.xet_sla : null);
const tbGio = (t: Tong) => (t.so_gio ? t.tong_gio / t.so_gio : null);
const THU_TU_VAI_TRO = ["Kế toán", "Kho", "Mua hàng", "QC", "Giám sát", "Trưởng bộ phận DVBH"];

interface NhomVaiTro { vai_tro: string; buoc: { cfg: BuocCfg; t: Tong }[]; t: Tong }
function nhomTheoVaiTro(d: NangSuat): NhomVaiTro[] {
  return THU_TU_VAI_TRO.map((vt) => {
    const buoc = d.buoc.filter((b) => b.vai_tro === vt).map((cfg) => ({ cfg, t: gom(d.luot.filter((l) => l.buoc === cfg.ma)) }));
    return { vai_tro: vt, buoc, t: gom(d.luot.filter((l) => l.vai_tro === vt)) };
  }).filter((g) => g.buoc.length);
}
interface DongNguoi extends Tong { key: string; vai_tro: string; nguoi: string; ty_le: number | null; tb: number | null }
function theoNguoi(d: NangSuat): DongNguoi[] {
  const m = new Map<string, Luot[]>();
  for (const l of d.luot) {
    if (l.ket_qua === "Bị hủy khi chờ") continue;
    const k = `${l.vai_tro}|${l.nguoi_xu_ly ?? "(không ghi người)"}`;
    m.set(k, [...(m.get(k) ?? []), l]);
  }
  return [...m.entries()]
    .map(([key, ds]) => {
      const t = gom(ds);
      const [vai_tro, nguoi] = key.split("|");
      return { key, vai_tro, nguoi, ...t, ty_le: tyLeSla(t), tb: tbGio(t) };
    })
    .sort((a, b) => THU_TU_VAI_TRO.indexOf(a.vai_tro) - THU_TU_VAI_TRO.indexOf(b.vai_tro) || b.tong - a.tong);
}

const nhanSla = (b: BuocCfg) => (b.so_gio === null ? "tắt SLA" : `${b.so_gio}h${b.tinh_cuoi_tuan ? " (24/7)" : " LV"}`);
const gio1 = (v: number | null) => (v === null ? "—" : v.toFixed(1));

// ======================= Excel =======================

const COT_CHI_TIET: { nhan: string; rong: number; lay: (l: Luot) => Cell; mo_ta: string }[] = [
  { nhan: "Vai trò", rong: 14, lay: (l) => s(l.vai_tro), mo_ta: "Bộ phận chịu SLA của bước (bước \"Kế toán thay TN\" tính cho Kế toán)." },
  { nhan: "Bước", rong: 34, lay: (l) => s(l.ten_buoc), mo_ta: "Bước SLA (cùng danh sách bước ở màn Vi phạm / SLA)." },
  { nhan: "Mã", rong: 16, lay: (l) => s(l.doi_tuong_id), mo_ta: "Mã đơn (DDH-…), phiếu thiếu LK (TLK-…) hoặc phiếu xuất kho, tuỳ bước." },
  { nhan: "Vào bước lúc", rong: 16, lay: (l) => ngayExcel(l.vao_luc), mo_ta: "Lúc đơn / phiếu bắt đầu chờ ở bước (giờ Việt Nam)." },
  { nhan: "Xử lý lúc", rong: 16, lay: (l) => ngayExcel(l.xu_ly_luc), mo_ta: "Lúc rời bước (được xử lý) — quyết định tháng của lượt." },
  { nhan: "Kết quả", rong: 18, lay: (l) => s(l.ket_qua), mo_ta: "Duyệt / hoàn thành · Từ chối · Bị hủy khi chờ (KTV / người đặt hủy khi đơn còn chờ — không tính là lượt xử lý)." },
  { nhan: "Trạng thái sau", rong: 22, lay: (l) => s(l.trang_thai_sau), mo_ta: "Trạng thái ngay sau khi rời bước (mã hệ thống)." },
  { nhan: "Người xử lý", rong: 26, lay: (l) => s(l.nguoi_xu_ly), mo_ta: "Người thao tác rời bước (theo nhật ký)." },
  { nhan: "Hạn SLA", rong: 16, lay: (l) => ngayExcel(l.han), mo_ta: "Vào bước + số giờ SLA đang cấu hình (giờ làm việc, trừ bước tính 24/7). Trống = bước đang tắt SLA." },
  { nhan: "Giờ LV xử lý", rong: 11, lay: (l) => n(l.gio_lv, "0.00"), mo_ta: "Giờ làm việc từ lúc vào bước đến lúc xử lý." },
  { nhan: "Trong SLA", rong: 10, lay: (l) => s(l.trong_sla === null ? "" : l.trong_sla ? "Đạt" : "Quá hạn"), mo_ta: "Đạt = xử lý trước hạn SLA; Quá hạn = sau hạn." },
  { nhan: "Giải trình", rong: 16, lay: (l) => s(l.giai_trinh), mo_ta: "Chỉ với lượt quá hạn — tra bảng Vi phạm: Đã giải trình / Chờ giải trình / Không giải trình (Tồn CEO hoặc không có ghi nhận vi phạm)." },
];

async function taiExcel(d: NangSuat) {
  const XLSX = await import("xlsx-js-style");
  const wb = XLSX.utils.book_new();
  const aoa: Cell[][] = [];
  const dat = (r: number, c: number, v: Cell, st?: St) => {
    while (aoa.length <= r) aoa.push([]);
    const o = v ?? { t: "s" as const, v: "" };
    aoa[r][c] = st ? { ...o, s: cs(st) } : o;
  };
  dat(0, 0, s(`BÁO CÁO NĂNG SUẤT XỬ LÝ THEO VAI TRÒ THÁNG ${nhanThang(d.thang)}`), ST.tieuDe);
  dat(1, 0, s("Số liệu từ"), ST.nhan); dat(1, 2, s(`${gioNgay(d.tu)} đến ${gioNgay(d.den)} (không bao gồm)`), ST.giaTri);
  dat(1, 8, s("Tạo lúc"), ST.nhan); dat(1, 9, s(gioNgay(d.tao_luc)), ST.giaTri);
  dat(2, 0, s("Tổng xử lý = Duyệt / hoàn thành + Từ chối (không gồm đơn bị hủy khi đang chờ). Tỷ lệ trong SLA = Trong SLA ÷ (Trong SLA + Quá hạn)."), ST.ghiChu);

  const DAU = ["Vai trò", "Bước", "SLA", "Tổng xử lý", "Duyệt / hoàn thành", "Từ chối", "Bị hủy khi chờ", "Trong SLA", "Quá hạn", "Tỷ lệ trong SLA", "TB giờ LV", "Đã giải trình", "Chờ giải trình", "Quá hạn không giải trình"];
  const NCOT = DAU.length;
  let r = 4;
  const nhomCot = (tieuDe: string) => {
    for (let c = 0; c < NCOT; c++) dat(r, c, null, ST.nhomCot);
    dat(r, 0, s(tieuDe), ST.nhomCot);
    r++;
  };
  const dauCot = (ds: string[]) => { ds.forEach((h, i) => dat(r, i, s(h), ST.dauCot)); r++; };
  const dong = (a: string, b: string, c: string, t: Tong, k: "o" | "tongMien" | "tongCong") => {
    const x = r + 1;
    const nen = ST[k];
    const tl = tyLeSla(t);
    dat(r, 0, s(a), nen); dat(r, 1, s(b), nen); dat(r, 2, s(c), nen);
    dat(r, 3, n(t.tong), nen); dat(r, 4, n(t.duyet || null), nen); dat(r, 5, n(t.tu_choi || null), nen); dat(r, 6, n(t.huy || null), nen);
    dat(r, 7, n(t.trong_sla || null), nen); dat(r, 8, n(t.qua_han || null), t.qua_han ? gop(nen, { font: { color: { rgb: "D70015" } } }) : nen);
    dat(r, 9, fPct(`IF(SUM(H${x}:I${x})=0,"",SUM(H${x})/SUM(H${x}:I${x}))`, tl), gop(nen, { font: { bold: true } }));
    dat(r, 10, n(tbGio(t) === null ? null : Math.round(tbGio(t)! * 100) / 100, "0.00"), nen);
    dat(r, 11, n(t.da_gt || null), nen); dat(r, 12, n(t.cho_gt || null), nen);
    dat(r, 13, n(t.khong_gt || null), t.khong_gt ? gop(nen, ST.truot) : nen);
    r++;
  };
  nhomCot("1. THEO VAI TRÒ / BƯỚC — đếm lượt rời bước trong tháng");
  dauCot(DAU);
  const groups = nhomTheoVaiTro(d);
  for (const g of groups) {
    for (const b of g.buoc) dong(g.vai_tro, b.cfg.ten, nhanSla(b.cfg), b.t, "o");
    dong(`${g.vai_tro} Total`, "", "", g.t, "tongMien");
  }
  dong("Tổng cộng", "", "", gom(d.luot), "tongCong");

  r++;
  nhomCot("2. THEO NGƯỜI XỬ LÝ");
  dauCot(["Vai trò", "Người xử lý", "", ...DAU.slice(3)]);
  for (const p of theoNguoi(d)) dong(p.vai_tro, p.nguoi, "", p, "o");

  const ws1 = XLSX.utils.aoa_to_sheet(aoa as unknown as unknown[][]);
  ws1["!cols"] = [20, 34, 11, 10, 12, 9, 10, 10, 9, 11, 9, 10, 10, 12].map((w) => ({ wch: w }));
  ws1["!rows"] = [{ hpt: 24 }, { hpt: 18 }, { hpt: 16 }, { hpt: 8 }, { hpt: 20 }, { hpt: 32 }];
  ws1["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: NCOT - 1 } }, { s: { r: 4, c: 0 }, e: { r: 4, c: NCOT - 1 } }];
  XLSX.utils.book_append_sheet(wb, ws1, "1. Năng suất vai trò");

  const rows: Cell[][] = [
    COT_CHI_TIET.map((c) => ({ ...s(c.nhan)!, s: cs(ST.dauCot) })),
    ...d.luot.map((l) => COT_CHI_TIET.map((c) => ({ ...(c.lay(l) ?? { t: "s" as const, v: "" }), s: cs(ST.o) }))),
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(rows as unknown as unknown[][]);
  ws2["!cols"] = COT_CHI_TIET.map((c) => ({ wch: c.rong }));
  ws2["!rows"] = [{ hpt: 22 }];
  ws2["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rows.length - 1, 1), c: COT_CHI_TIET.length - 1 } }) };
  XLSX.utils.book_append_sheet(wb, ws2, "Chi tiết");

  type DongHd = [string, string | number] | [string];
  const hd: DongHd[] = [
    ["THÔNG TIN BẢN BÁO CÁO"],
    ["Tháng báo cáo", nhanThang(d.thang)],
    ["Khoảng số liệu", `${gioNgay(d.tu)} → ${gioNgay(d.den)} (không bao gồm mốc cuối). Tháng đang chạy tính đến lúc tải.`],
    ["Báo cáo tạo lúc", gioNgay(d.tao_luc)],
    ["Số lượt (kể cả bị hủy khi chờ)", d.luot.length],
    ["CÁCH ĐẾM"],
    ["Lượt xử lý", "Mỗi lần 1 đơn / phiếu thiếu LK / phiếu xuất kho RỜI 1 bước đang chờ bộ phận (vd đơn rời \"Chờ duyệt\" khi Kế toán duyệt hoặc từ chối) trong tháng = 1 lượt. 1 đơn đi qua 2 bước của cùng vai trò = 2 lượt. Tính theo ngày xử lý (rời bước), không theo ngày tạo đơn."],
    ["Các bước", "Đúng 12 bước SLA ở màn Vi phạm / SLA: TBP xác nhận LK đặc thù · GS duyệt đơn vượt trần · Duyệt đơn (Kế toán thay TN) · Kho tiếp nhận thiếu hàng · Mua hàng đặt hàng · Kế toán xác nhận chuyển tiền · Kế toán chốt phiếu xuất · Kho xuất hàng · 4 bước trả hàng (Kế toán duyệt, Kho xác nhận, QC xác nhận, duyệt tổng)."],
    ["Duyệt / hoàn thành", "Rời bước sang bước tiếp theo (duyệt, chốt, xuất, đặt hàng, xác nhận…)."],
    ["Từ chối", "Rời bước bằng từ chối: TN/Kế toán từ chối đơn, từ chối trả hàng, Mua hàng từ chối, Kho từ chối sai thông tin, Kế toán hủy phiếu, Kế toán từ chối bằng chứng chuyển tiền."],
    ["Bị hủy khi chờ", "Đơn / phiếu thiếu bị hủy khi còn chờ ở bước — KHÔNG tính vào Tổng xử lý và tỷ lệ SLA (chỉ để tham khảo)."],
    ["Tổng xử lý", "= Duyệt / hoàn thành + Từ chối."],
    ["SLA"],
    ["Hạn SLA", "Vào bước + số giờ SLA cấu hình ở màn Vi phạm / SLA (giờ làm việc T2–T6 8h, T7 sáng 4h, CN nghỉ; bước đánh dấu 24/7 thì giờ lịch). Dùng cấu hình HIỆN TẠI. Bước tắt SLA → không xét."],
    ["Trong SLA / Quá hạn", "Xử lý trước hoặc đúng hạn = Trong SLA; sau hạn = Quá hạn."],
    ["Tỷ lệ trong SLA", "= Trong SLA ÷ (Trong SLA + Quá hạn)."],
    ["TB giờ LV", "Trung bình giờ làm việc từ lúc vào bước đến lúc xử lý (các lượt trong tổng xử lý)."],
    ["GIẢI TRÌNH (chỉ lượt quá hạn)"],
    ["Đã giải trình", "Ca vi phạm cùng bước / mã / lúc vào bước đã được giải trình (kể cả giải trình tự động từ lý do chậm)."],
    ["Chờ giải trình", "Ca vi phạm còn trong hạn giải trình."],
    ["Quá hạn không giải trình", "Ca vi phạm đã chuyển \"Tồn CEO\" (hết hạn giải trình), hoặc lượt quá hạn mà hệ thống vi phạm chưa ghi nhận (trước khi bật module / bước bật SLA sau)."],
    ["SHEET 1"],
    ["Bảng 1", "Theo vai trò → từng bước; dòng \"<Vai trò> Total\" (nền xám) = cả vai trò; \"Tổng cộng\" = mọi vai trò."],
    ["Bảng 2", "Theo người xử lý (người thao tác rời bước theo nhật ký), xếp theo vai trò rồi số lượt giảm dần. Không gồm lượt bị hủy khi chờ."],
    ["SHEET \"Chi tiết\""],
    ...COT_CHI_TIET.map((c): DongHd => [c.nhan, c.mo_ta]),
  ];
  const hdAoa: Cell[][] = [[{ ...s(`HƯỚNG DẪN — BÁO CÁO NĂNG SUẤT THEO VAI TRÒ THÁNG ${nhanThang(d.thang)}`)!, s: cs(ST.tieuDe) }], []];
  const hdMerges: { s: { r: number; c: number }; e: { r: number; c: number } }[] = [];
  for (const dg of hd) {
    if (dg.length === 1) {
      hdMerges.push({ s: { r: hdAoa.length, c: 0 }, e: { r: hdAoa.length, c: 1 } });
      hdAoa.push([{ ...s(dg[0])!, s: cs(ST.hdMuc) }, { t: "s", v: "", s: cs(ST.hdMuc) }]);
    } else {
      hdAoa.push([{ ...s(dg[0])!, s: cs(ST.hdKhoa) }, { ...(typeof dg[1] === "number" ? n(dg[1])! : s(dg[1])!), s: cs(ST.hdNoiDung) }]);
    }
  }
  const ws3 = XLSX.utils.aoa_to_sheet(hdAoa as unknown as unknown[][]);
  ws3["!cols"] = [{ wch: 30 }, { wch: 110 }];
  ws3["!merges"] = hdMerges;
  XLSX.utils.book_append_sheet(wb, ws3, "Hướng dẫn");

  XLSX.writeFile(wb, `BC_nang_suat_vai_tro_${d.thang}.xlsx`);
}

// ======================= Giao dien =======================

function O({ label, value, sub, mau }: { label: string; value: string; sub: string; mau?: string }) {
  return (
    <Card className="p-3">
      <div className="text-xs text-[var(--ink-500)]">{label}</div>
      <div className="font-display text-xl font-bold tabular-nums" style={{ color: mau }}>{value}</div>
      <div className="text-xs text-[var(--ink-500)]">{sub}</div>
    </Card>
  );
}

function Cac({ t }: { t: Tong }) {
  return (
    <>
      <td className="text-right tabular-nums font-semibold">{t.tong}</td>
      <td className="text-right tabular-nums">{t.duyet || ""}</td>
      <td className="text-right tabular-nums">{t.tu_choi || ""}</td>
      <td className="text-right tabular-nums text-[var(--ink-500)]">{t.huy || ""}</td>
      <td className="text-right tabular-nums">{t.trong_sla || ""}</td>
      <td className="text-right tabular-nums" style={{ color: t.qua_han ? "var(--color-danger-strong)" : undefined }}>{t.qua_han || ""}</td>
      <td className="text-right tabular-nums font-semibold">{pct(tyLeSla(t))}</td>
      <td className="text-right tabular-nums">{gio1(tbGio(t))}</td>
      <td className="text-right tabular-nums">{t.da_gt || ""}</td>
      <td className="text-right tabular-nums">{t.cho_gt || ""}</td>
      <td className="text-right tabular-nums font-semibold" style={{ color: t.khong_gt ? "var(--color-danger-strong)" : undefined }}>{t.khong_gt || ""}</td>
    </>
  );
}
const DAU_SO = ["Tổng xử lý", "Duyệt / hoàn thành", "Từ chối", "Hủy khi chờ", "Trong SLA", "Quá hạn", "Tỷ lệ SLA", "TB giờ LV", "Đã giải trình", "Chờ giải trình", "Không giải trình"];

function BangVaiTro({ d }: { d: NangSuat }) {
  const groups = nhomTheoVaiTro(d);
  const tong = gom(d.luot);
  return (
    <Card className="p-3 space-y-2">
      <div className="font-semibold text-sm">1. Theo vai trò / bước (đếm lượt rời bước trong tháng)</div>
      <div className="text-xs text-[var(--ink-500)]">
        Tổng xử lý = Duyệt / hoàn thành + Từ chối (không gồm đơn bị hủy khi đang chờ). Tỷ lệ SLA = Trong SLA ÷ (Trong SLA + Quá hạn). Không giải trình = ca quá hạn đã "Tồn CEO" hoặc chưa có ghi nhận vi phạm.
      </div>
      <div className="overflow-x-auto">
        <table className="tbl w-full text-sm">
          <thead>
            <tr><th>Vai trò</th><th>Bước</th><th>SLA</th>{DAU_SO.map((h) => <th key={h} className="text-right">{h}</th>)}</tr>
          </thead>
          <tbody>
            {groups.map((g) => [
              ...g.buoc.map((b) => (
                <tr key={b.cfg.ma}><td>{g.vai_tro}</td><td>{b.cfg.ten}</td><td className="text-[var(--ink-500)]">{nhanSla(b.cfg)}</td><Cac t={b.t} /></tr>
              )),
              <tr key={g.vai_tro + "tong"} className="font-semibold bg-[var(--color-surface-soft)]"><td>{g.vai_tro} Total</td><td /><td /><Cac t={g.t} /></tr>,
            ])}
            <tr className="font-semibold bg-[var(--color-surface-soft)]"><td>Tổng cộng</td><td /><td /><Cac t={tong} /></tr>
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function BangNguoi({ d }: { d: NangSuat }) {
  const rows = useMemo(() => theoNguoi(d), [d]);
  const loc = useLocClient(rows, [
    { k: "vai_tro", l: "Vai trò", v: (r) => r.vai_tro },
    { k: "nguoi", l: "Người xử lý", v: (r) => r.nguoi },
    { k: "tong", l: "Tổng xử lý", v: (r) => r.tong, so: true },
    { k: "duyet", l: "Duyệt / hoàn thành", v: (r) => r.duyet, so: true },
    { k: "tu_choi", l: "Từ chối", v: (r) => r.tu_choi, so: true },
    { k: "qua_han", l: "Quá hạn", v: (r) => r.qua_han, so: true },
    { k: "ty_le", l: "Tỷ lệ SLA", v: (r) => (r.ty_le === null ? null : Math.round(r.ty_le * 10000) / 100), so: true },
    { k: "tb", l: "TB giờ LV", v: (r) => (r.tb === null ? null : Math.round(r.tb * 10) / 10), so: true },
    { k: "khong_gt", l: "Không giải trình", v: (r) => r.khong_gt, so: true },
  ]);
  const Th = ({ k, c, phai }: { k: string; c: string; phai?: boolean }) => <th className={phai ? "text-right" : ""}>{c}{loc.nut(k)}</th>;
  return (
    <Card className="p-3 space-y-2">
      <div className="font-semibold text-sm">2. Theo người xử lý</div>
      {loc.thanh}
      <div className="overflow-x-auto">
        <table className="tbl w-full text-sm">
          <thead>
            <tr>
              <Th k="vai_tro" c="Vai trò" /><Th k="nguoi" c="Người xử lý" /><Th k="tong" c="Tổng xử lý" phai /><Th k="duyet" c="Duyệt / hoàn thành" phai />
              <Th k="tu_choi" c="Từ chối" phai /><Th k="qua_han" c="Quá hạn" phai /><Th k="ty_le" c="Tỷ lệ SLA" phai /><Th k="tb" c="TB giờ LV" phai />
              <Th k="khong_gt" c="Không giải trình" phai />
            </tr>
          </thead>
          <tbody>
            {loc.dong.map((r) => (
              <tr key={r.key}>
                <td>{r.vai_tro}</td><td>{r.nguoi}</td>
                <td className="text-right tabular-nums font-semibold">{r.tong}</td>
                <td className="text-right tabular-nums">{r.duyet || ""}</td>
                <td className="text-right tabular-nums">{r.tu_choi || ""}</td>
                <td className="text-right tabular-nums" style={{ color: r.qua_han ? "var(--color-danger-strong)" : undefined }}>{r.qua_han || ""}</td>
                <td className="text-right tabular-nums">{pct(r.ty_le)}</td>
                <td className="text-right tabular-nums">{gio1(r.tb)}</td>
                <td className="text-right tabular-nums" style={{ color: r.khong_gt ? "var(--color-danger-strong)" : undefined }}>{r.khong_gt || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function thangHienTaiVN(): string {
  return new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 7);
}

export function NangSuatTab() {
  const addToast = useToast();
  const thangHienTai = thangHienTaiVN();
  const [thang, setThang] = useState(thangHienTai);
  const [dangXuat, setDangXuat] = useState(false);
  const q = useQuery({
    queryKey: ["bc-kpi-thang", "nang-suat", thang],
    queryFn: () => api.get<NangSuat>(`/bc-kpi-thang/nang-suat${buildQuery({ thang })}`),
    enabled: !!thang && thang <= thangHienTai,
    staleTime: 5 * 60_000,
  });
  const d = q.data;
  const groups = d ? nhomTheoVaiTro(d) : [];

  async function xuat() {
    if (!d) return;
    setDangXuat(true);
    try {
      await taiExcel(d);
    } catch (err) {
      addToast("Lỗi: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setDangXuat(false);
    }
  }

  return (
    <div className="anim-in space-y-3">
      <Card className="p-3 flex items-end gap-3 flex-wrap">
        <LenTren>
          <div>
            <div className="text-xs font-semibold text-[var(--ink-400)] uppercase tracking-wide mb-1 gdm-an-moi-tren">Tháng báo cáo</div>
            <input type="month" value={thang} max={thangHienTai} onChange={(e) => setThang(e.target.value)} className="focus-ring border border-[var(--line)] rounded-lg px-2.5 py-1.5 text-sm" />
          </div>
          <Btn size="sm" variant="ghost" onClick={() => void xuat()} loading={dangXuat} disabled={!d}>⬇ Tải Excel</Btn>
        </LenTren>
        <LenDay>
          <Btn size="sm" variant="ghost" onClick={() => void q.refetch()} loading={q.isFetching} disabled={!thang}>↻ Tính lại</Btn>
        </LenDay>
        <span className="text-xs text-[var(--ink-500)] pb-1.5">
          {d ? `Số liệu ${gioNgay(d.tu)} → ${gioNgay(d.den)} · tính lúc ${gioNgay(d.tao_luc)} · ${d.luot.length} lượt` : "Tính trực tiếp từ nhật ký xử lý (không lưu bản chụp)."}
        </span>
      </Card>

      {q.isFetching && !d && <div className="text-sm text-[var(--ink-500)] p-2">Đang tính số liệu… (vài giây)</div>}
      {q.error && <div className="text-sm text-[var(--color-danger-strong)] p-2">Lỗi: {(q.error as Error).message}</div>}

      {d && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
            {groups.map((g) => {
              const tl = tyLeSla(g.t);
              return (
                <O
                  key={g.vai_tro}
                  label={g.vai_tro}
                  value={`${g.t.tong} lượt`}
                  sub={`SLA ${pct(tl)} · ${g.t.khong_gt} không giải trình`}
                  mau={g.t.khong_gt ? "var(--color-danger-strong)" : undefined}
                />
              );
            })}
          </div>
          <BangVaiTro d={d} />
          <BangNguoi d={d} />
        </>
      )}
      {!d && !q.isFetching && !q.error && (
        <MoTa className="text-sm text-[var(--ink-500)] px-2">Chọn tháng để xem số lượt mỗi vai trò đã xử lý, tỷ lệ trong SLA và số ca quá hạn không giải trình.</MoTa>
      )}
    </div>
  );
}
