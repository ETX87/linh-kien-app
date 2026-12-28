// Tab "Đơn lệch danh mục" cua Bang gia (TDH-065 phan 5): ma nao con don mang ten / gia cu, tick ma -> dong bo tay.
// Binh thuong rong vi danh muc doi la don doi theo ngay. Backend: lib/lechDanhMuc.ts.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { t } from "../../i18n";
import { api } from "../../api/client";
import { fmtDateTime, fmtVND } from "../../types";
import { Btn } from "../../components/ui/Btn";
import { Modal } from "../../components/ui/Modal";
import { Money } from "../../components/ui/Money";
import { PaginatedTable, type Column } from "../../components/ui/PaginatedTable";
import { useToast } from "../../components/ui/Toast";
import { Badge } from "../../components/x/Badge";
import { useAuth } from "../../auth/AuthContext";
import { LenDay, LenTren, MoTa, useDich } from "../../gd/oDich";
import { useLocClient } from "../../lib/useLocClient";
import { khopTim } from "../../lib/boDau";
import { exportRowsToExcel } from "../../lib/exportExcel";
import { describeApiError, formatNguoiDisplay, invalidatePipelineCounts, useKtvDisplayMap } from "../datMuaLinhKien/helpers";

interface MaLech {
  ma: string;
  ten_moi: string;
  ten_cu: string | null;
  so_ten_cu: number;
  gia: { ny: number | null; ktv: number | null; dp: number | null };
  gia_cu_min: number | null;
  gia_cu_max: number | null;
  don_ten: number;
  don_gia: number;
  don_doi: number;
  ticket: number;
  phieu_tinh_lai: number;
  phieu_khoa: number;
  giu: number;
  cap_nhat: string | null;
}
interface XemTruoc {
  ma: number; don: number; don_ten: number; don_gia: number; ticket: number; giu: number;
  phieu_doi_tien: { id: string; ktv: string | null; tien_cu: number; tien_moi: number; bo_sung: number }[];
  chua_tinh_het: boolean;
  canh_bao: { id: string; ktv: string | null; so_don: number; chenh: number }[];
}
interface KetQua { ma: number; don: number; ticket: number; phieu_doi_tien: number; bao_ktv: number; canh_bao: number; ktv_cho: number }

const TRANG = 50;
const lechTen = (r: MaLech) => r.don_ten + r.ticket > 0;
const lechGia = (r: MaLech) => r.don_gia + r.phieu_khoa > 0;
const giaCu = (r: MaLech) => (r.gia_cu_max == null ? "" : r.gia_cu_min !== r.gia_cu_max ? `${fmtVND(r.gia_cu_min)} – ${fmtVND(r.gia_cu_max)}` : fmtVND(r.gia_cu_max));

export function DonLechTab() {
  const auth = useAuth();
  const u = auth.status === "authenticated" ? auth.user : null;
  const duocDongBo = !!u?.la_mua_hang || u?.vai_tro === "Admin";
  const qc = useQueryClient();
  const addToast = useToast();
  const tenMap = useKtvDisplayMap();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [chon, setChon] = useState<Set<string>>(new Set());
  const coThanhDay = !!useDich("day"); // khung moi: nut len thanh day co san, khong ve them hop
  const [moXacNhan, setMoXacNhan] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["don-lech-danh-muc"],
    queryFn: () => api.get<{ rows: MaLech[] }>("/settings/don-lech-danh-muc"),
  });
  const rows = useMemo(() => data?.rows ?? [], [data]);
  const tim = useMemo(() => (q.trim() ? rows.filter((r) => khopTim(`${r.ma} ${r.ten_moi} ${r.ten_cu ?? ""}`, q)) : rows), [rows, q]);
  const loc = useLocClient(tim, [
    { k: "ma", l: "Mã LK", v: (r: MaLech) => r.ma },
    { k: "lech", l: "Lệch", v: (r: MaLech) => (lechTen(r) && lechGia(r) ? "Tên + Giá" : lechGia(r) ? "Giá" : "Tên"), nhan: (v) => t(v) },
    { k: "moi", l: "Danh mục (mới)", v: (r: MaLech) => r.ten_moi },
    { k: "cu", l: "Đang lưu trên đơn (cũ)", v: (r: MaLech) => r.ten_cu ?? "" },
    { k: "don", l: "Đơn được đổi", v: (r: MaLech) => r.don_doi, so: true },
    { k: "ticket", l: "Ticket THB", v: (r: MaLech) => r.ticket, so: true },
    { k: "phieu", l: "Phiếu tính lại tiền", v: (r: MaLech) => r.phieu_tinh_lai, so: true },
    { k: "khoa", l: "Phiếu khoá", v: (r: MaLech) => r.phieu_khoa, so: true },
    { k: "giu", l: "Giữ nguyên", v: (r: MaLech) => r.giu, so: true },
    { k: "cap_nhat", l: "Danh mục cập nhật", v: (r: MaLech) => (r.cap_nhat ?? "").slice(0, 10) },
  ], () => setPage(1));
  const hien = loc.dong;
  // Chi tinh ma con nam trong danh sach (dong bo xong thi ma bien mat).
  const daChon = useMemo(() => rows.filter((r) => chon.has(r.ma)), [rows, chon]);
  const mas = daChon.map((r) => r.ma);
  const tong = (f: (r: MaLech) => number) => daChon.reduce((s, r) => s + f(r), 0);
  const tatCa = hien.length > 0 && hien.every((r) => chon.has(r.ma));
  const doiChon = (r: MaLech) => setChon((s) => { const n = new Set(s); if (!n.delete(r.ma)) n.add(r.ma); return n; });
  const doiTatCa = () => setChon((s) => { const n = new Set(s); for (const r of hien) if (tatCa) n.delete(r.ma); else n.add(r.ma); return n; });

  const truoc = useQuery({
    queryKey: ["don-lech-xem-truoc", mas],
    queryFn: () => api.post<XemTruoc>("/settings/don-lech-danh-muc/xem-truoc", { mas }),
    enabled: moXacNhan && mas.length > 0,
    gcTime: 0,
    staleTime: 0,
  });
  const dongBo = useMutation({
    mutationFn: () => api.post<KetQua>("/settings/don-lech-danh-muc/dong-bo", { mas }),
    onSuccess: (k) => {
      addToast(t("Đã đồng bộ {a} mã: {b} đơn, {c} ticket, {d} phiếu đổi tiền", { a: k.ma, b: k.don, c: k.ticket, d: k.phieu_doi_tien })
        + (k.ktv_cho > 0 ? ` — ${t("còn phiếu của {n} KTV, hệ thống tính tiếp trong giờ tới", { n: k.ktv_cho })}` : ""));
      setMoXacNhan(false);
      setChon(new Set());
      for (const key of ["don-lech-danh-muc", "dat-mua-lk-pxk", "pxk-detail", "dat-mua-lk-don-hang", "lk-xet-duyet"]) qc.invalidateQueries({ queryKey: [key] });
      invalidatePipelineCounts(qc);
    },
    onError: (e) => addToast(t("Lỗi: ") + describeApiError(e)),
  });

  async function taiExcel() {
    try {
      await exportRowsToExcel(hien.map((r) => ({
        "Mã LK": r.ma, "Lệch": [lechTen(r) && "Tên", lechGia(r) && "Giá"].filter(Boolean).join(" + "),
        "Tên danh mục (mới)": r.ten_moi, "Tên trên đơn (cũ)": r.ten_cu ?? "", "Giá NY mới": r.gia.ny ?? "", "Giá NY trên đơn (cũ)": giaCu(r),
        "Đơn được đổi": r.don_doi, "Ticket THB": r.ticket, "Phiếu tính lại tiền": r.phieu_tinh_lai, "Phiếu khoá (chỉ cảnh báo)": r.phieu_khoa, "Giữ nguyên": r.giu,
        "Danh mục cập nhật": r.cap_nhat ?? "",
      })), "don_lech_danh_muc.xlsx", "Đơn lệch danh mục");
    } catch (err) {
      addToast(t("Không tải được file: ") + describeApiError(err));
    }
  }

  const nhanLech = (r: MaLech) => (
    <span className="inline-flex gap-1">
      {lechTen(r) && <Badge tone="info">{t("Tên")}</Badge>}
      {lechGia(r) && <Badge tone="warning">{t("Giá")}</Badge>}
    </span>
  );
  const so = (n: number, cls = "") => (n ? <span className={`font-semibold ${cls}`}>{n}</span> : <span className="text-[var(--color-text-faint)]">0</span>);
  const moi = (r: MaLech) => (
    <div className="min-w-0">
      <div>{r.ten_moi}</div>
      {lechGia(r) && <div className="text-xs text-[var(--color-text-secondary)]">{t("Giá NY")} <Money>{fmtVND(r.gia.ny)}</Money></div>}
    </div>
  );
  const cu = (r: MaLech) => (
    <div className="min-w-0 text-[var(--color-text-secondary)]">
      {lechTen(r) && <div>{r.ten_cu || "—"}{r.so_ten_cu > 1 && <span className="text-xs"> {t("(+{n} tên khác)", { n: r.so_ten_cu - 1 })}</span>}</div>}
      {r.don_gia > 0 && <div className="text-xs">{t("Giá NY")} <Money>{giaCu(r)}</Money></div>}
      {r.don_gia === 0 && r.phieu_khoa > 0 && <div className="text-xs">{t("giá Kế toán đã duyệt trên phiếu")}</div>}
    </div>
  );
  const oTick = (r: MaLech) => (
    <input type="checkbox" className="h-4 w-4 align-middle" aria-label={t("Chọn mã {a}", { a: r.ma })} checked={chon.has(r.ma)} onClick={(e) => e.stopPropagation()} onChange={() => doiChon(r)} />
  );
  const columns: Column<MaLech>[] = [
    {
      key: "ma", filter: loc.nut("ma"),
      header: <span className="inline-flex items-center gap-2">{duocDongBo && <input type="checkbox" className="h-4 w-4" title={t("Chọn tất cả")} aria-label={t("Chọn tất cả")} checked={tatCa} onClick={(e) => e.stopPropagation()} onChange={doiTatCa} />}{t("Mã LK")}</span>,
      render: (r) => <span className="inline-flex items-center gap-2">{duocDongBo && oTick(r)}<span className="font-mono text-xs">{r.ma}</span></span>,
    },
    { key: "lech", filter: loc.nut("lech"), header: t("Lệch"), render: nhanLech },
    { key: "moi", filter: loc.nut("moi"), header: t("Danh mục (mới)"), render: moi },
    { key: "cu", filter: loc.nut("cu"), header: t("Đang lưu trên đơn (cũ)"), render: cu },
    { key: "don", filter: loc.nut("don"), header: t("Đơn được đổi"), className: "text-right", render: (r) => so(r.don_doi) },
    { key: "ticket", filter: loc.nut("ticket"), header: t("Ticket THB"), className: "text-right", render: (r) => so(r.ticket) },
    { key: "phieu", filter: loc.nut("phieu"), header: t("Phiếu tính lại tiền"), className: "text-right", render: (r) => so(r.phieu_tinh_lai, "text-[var(--color-warning-strong)]") },
    { key: "khoa", filter: loc.nut("khoa"), header: t("Phiếu khoá"), className: "text-right", render: (r) => so(r.phieu_khoa, "text-[var(--color-warning-strong)]") },
    { key: "giu", filter: loc.nut("giu"), header: t("Giữ nguyên"), className: "text-right", render: (r) => so(r.giu, "font-normal text-[var(--color-text-secondary)]") },
    { key: "cap_nhat", filter: loc.nut("cap_nhat"), header: t("Danh mục cập nhật"), render: (r) => (r.cap_nhat ? fmtDateTime(r.cap_nhat) : "—") },
  ];
  const the = (r: MaLech) => (
    <div className="space-y-1.5 text-sm">
      <div className="flex items-center gap-2">
        {duocDongBo && oTick(r)}
        <span className="font-mono text-xs">{r.ma}</span>
        {nhanLech(r)}
        <span className="ml-auto font-semibold">{t("{n} đơn", { n: r.don_doi })}</span>
      </div>
      <div><span className="text-xs text-[var(--color-text-secondary)]">{t("Mới")}:</span> {moi(r)}</div>
      <div><span className="text-xs text-[var(--color-text-secondary)]">{t("Cũ")}:</span> {cu(r)}</div>
      <div className="text-xs text-[var(--color-text-secondary)]">
        {[r.ticket && t("{n} ticket", { n: r.ticket }), r.phieu_tinh_lai && t("{n} phiếu tính lại tiền", { n: r.phieu_tinh_lai }), r.phieu_khoa && t("{n} phiếu khoá", { n: r.phieu_khoa }), r.giu && t("{n} đơn giữ nguyên", { n: r.giu })].filter(Boolean).join(" · ")}
      </div>
    </div>
  );
  const x = truoc.data;
  const ten = (e: string | null) => (e ? formatNguoiDisplay(e, tenMap) : "—");
  const tomTat = [
    t("Đã chọn {a} mã", { a: mas.length }), t("{n} đơn", { n: tong((r) => r.don_doi) }), tong((r) => r.ticket) > 0 && t("{n} ticket", { n: tong((r) => r.ticket) }),
    tong((r) => r.phieu_khoa) > 0 && t("{n} phiếu khoá (chỉ cảnh báo)", { n: tong((r) => r.phieu_khoa) }),
  ].filter(Boolean).join(" · ");

  return (
    <div className="space-y-3">
      <LenTren>
        <div className="flex flex-wrap items-center gap-2">
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={t("Tìm mã / tên linh kiện")} className="o-tim focus-ring w-56 rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-base sm:text-sm" />
          <span className="text-xs text-[var(--color-text-secondary)]">{t("{a} / {b} mã", { a: hien.length, b: rows.length })}</span>
          <Btn variant="ghost" size="sm" className="ml-auto" onClick={() => void taiExcel()} disabled={hien.length === 0}>{t("⬇ Tải Excel")}</Btn>
        </div>
      </LenTren>
      <MoTa className="text-[12px] text-[var(--color-text-secondary)]">
        {t("Danh mục đổi tên / giá thì đơn chưa chốt tự đổi theo; mã còn ở đây là đơn lệch từ trước hoặc do sự cố. Đơn đã chốt, đã xuất giữ nguyên; phiếu Kế toán đã duyệt tiền chỉ cảnh báo.")}
      </MoTa>
      {loc.thanh}
      <PaginatedTable
        columns={columns}
        rows={hien.slice((page - 1) * TRANG, page * TRANG)}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        page={page}
        pageSize={TRANG}
        total={hien.length}
        onPageChange={setPage}
        rowKey={(r) => r.ma}
        rowClassName={(r) => (chon.has(r.ma) ? "bg-[var(--color-primary-soft)]" : "")}
        onRowClick={duocDongBo ? doiChon : undefined}
        mobileCard={the}
        emptyText={rows.length ? t("Không có mã nào khớp bộ lọc.") : t("Không còn đơn nào lệch danh mục.")}
        storageKey="don-lech-danh-muc"
      />
      {duocDongBo && mas.length > 0 && (
        <LenDay chinh moTa={tomTat}>
          <div className={coThanhDay ? "flex items-center gap-2" : "sticky bottom-20 z-30 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 shadow-lg md:bottom-2"}>
            {!coThanhDay && <span className="min-w-0 flex-1 text-xs text-[var(--color-text-secondary)]">{tomTat}</span>}
            <Btn size="sm" variant="ghost" onClick={() => setChon(new Set())}>{t("Bỏ chọn")}</Btn>
            <Btn size="sm" onClick={() => setMoXacNhan(true)}>{t("Đồng bộ {n} đơn", { n: tong((r) => r.don_doi) })}</Btn>
          </div>
        </LenDay>
      )}
      <Modal
        open={moXacNhan}
        onClose={() => !dongBo.isPending && setMoXacNhan(false)}
        title={t("Đồng bộ {n} mã theo danh mục", { n: mas.length })}
        width="max-w-xl"
        footer={
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" disabled={dongBo.isPending} onClick={() => setMoXacNhan(false)}>{t("Đóng")}</Btn>
            <Btn loading={dongBo.isPending} disabled={!x || dongBo.isPending || truoc.isFetching} onClick={() => dongBo.mutate()}>{t("Đồng bộ")}</Btn>
          </div>
        }
      >
        {truoc.isError ? (
          <div className="text-sm text-[var(--color-danger-strong)]">{t("Lỗi: ")}{describeApiError(truoc.error)}</div>
        ) : !x || truoc.isFetching ? (
          <div className="text-sm text-[var(--color-text-secondary)]">{t("Đang tính thử...")}</div>
        ) : (
          <div className="space-y-4 text-sm">
            <ul className="list-disc space-y-1 pl-5">
              <li>{t("{a} đơn đổi tên, {b} đơn đổi giá", { a: x.don_ten, b: x.don_gia })}{x.ticket > 0 && <> · {t("{n} ticket thiếu hàng bảo hành đổi tên", { n: x.ticket })}</>}</li>
              {x.giu > 0 && <li>{t("{n} đơn đã khoá tiền / đã chốt / đã xuất / đã huỷ giữ nguyên", { n: x.giu })}</li>}
            </ul>
            <div>
              <div className="font-semibold">{t("Phiếu đổi tiền")}: {x.phieu_doi_tien.length}{x.chua_tinh_het && "+"}</div>
              {x.phieu_doi_tien.map((p) => (
                <div key={p.id} className="mt-1 rounded-lg border border-[var(--line)] px-3 py-2">
                  <span className="font-mono text-xs">{p.id}</span> · {ten(p.ktv)}: <Money>{fmtVND(p.tien_cu)}</Money> → <b><Money>{fmtVND(p.tien_moi)}</Money></b>
                  {p.bo_sung > 0 && <div className="text-xs font-semibold text-[var(--color-warning-strong)]">⚠ {t("KTV đã chuyển — sẽ báo chuyển bổ sung")} <Money>{fmtVND(p.bo_sung)}</Money></div>}
                  {p.bo_sung < 0 && <div className="text-xs text-[var(--color-text-secondary)]">{t("KTV đã chuyển — phần thừa vào quỹ khi Kế toán duyệt:")} <Money>{fmtVND(-p.bo_sung)}</Money></div>}
                </div>
              ))}
              {x.chua_tinh_het && <div className="mt-1 text-xs text-[var(--color-text-secondary)]">{t("Còn phiếu khác chưa tính thử hết ở đây, khi đồng bộ vẫn tính lại đủ.")}</div>}
            </div>
            <div>
              <div className="font-semibold">{t("Phiếu đã khoá, chỉ cảnh báo Kế toán")}: {x.canh_bao.length}</div>
              {x.canh_bao.map((p) => (
                <div key={p.id} className="mt-1 rounded-lg border border-[var(--line)] px-3 py-2">
                  <span className="font-mono text-xs">{p.id}</span> · {ten(p.ktv)} · {t("{n} đơn", { n: p.so_don })} · {t("chênh")} <Money>{fmtVND(p.chenh)}</Money>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
