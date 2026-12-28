// Canh bao Ke toan "Giá LK đã đổi" (TDH-065 phan 4): phieu da khoa tien giu gia da duyet, danh muc doi gia thi nhac de Ke toan biet khi chot MISA.
// CHI xem + "Đã xem" (chot 25/12/2026: khong co nut ap gia moi). Backend: lib/canhBaoGia.ts.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { t } from "../../i18n";
import { api } from "../../api/client";
import { fmtDateTime, fmtVND } from "../../types";
import { Btn } from "../../components/ui/Btn";
import { Modal } from "../../components/ui/Modal";
import { Money } from "../../components/ui/Money";
import { formatNguoiDisplay, invalidatePipelineCounts, describeApiError, useKtvDisplayMap } from "./helpers";

export interface CanhBaoGia {
  id: number;
  dat_don_hang_id: string;
  ma_lk: string;
  ten_lk: string | null;
  gia_ap: number;
  gia_moi: number;
  ny_cu: number | null;
  ny_moi: number | null;
  nguoi_doi: string | null; // null = bang gia gia88
  doi_luc: string;
  trang_thai: "mo" | "da_xem" | "dong";
  nguoi_xem: string | null;
  xong_luc: string | null;
  so_luong: number;
  don_ngay_tao: string | null;
  don_nguoi_tao: string | null;
}

const NHAN = "font-sans inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--color-warning-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-warning-strong)]";

/** Nhan tren dong phieu (danh sach) - bam mo popup, khong xo dong. */
export function CanhBaoGiaNhan({ so, onMo }: { so?: number | null; onMo: () => void }) {
  if (!so) return null;
  return (
    <button type="button" className={`focus-ring ${NHAN} hover:brightness-95`} title={t("Xem giá linh kiện đã đổi")} onClick={(e) => { e.stopPropagation(); onMo(); }}>
      ⚠ {t("Giá LK đã đổi")}
    </button>
  );
}

/** O canh bao dau chi tiet phieu; da xem het thi con 1 dong nho de xem lai. */
export function CanhBaoGiaO({ ds, onMo }: { ds?: CanhBaoGia[]; onMo: () => void }) {
  if (!ds?.length) return null;
  const mo = ds.filter((d) => d.trang_thai === "mo");
  if (!mo.length) {
    const cuoi = ds.find((d) => d.trang_thai === "da_xem");
    return cuoi ? (
      <button type="button" className="focus-ring text-left text-xs text-[var(--color-text-secondary)] underline underline-offset-2" onClick={onMo}>
        {t("Giá LK đã đổi — đã xem lúc {a}. Xem lại", { a: fmtDateTime(cuoi.xong_luc ?? "") })}
      </button>
    ) : null;
  }
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--color-warning)]/40 bg-[var(--color-warning-soft)] px-3 py-2 text-[13px] text-[var(--color-text)]">
      <span className="min-w-0 flex-1">
        <b>⚠ {t("Giá linh kiện này đã thay đổi")}</b> — {t("{n} đơn. Phiếu giữ giá Kế toán đã duyệt.", { n: mo.length })}
      </span>
      <Btn size="sm" variant="ghost" onClick={onMo}>{t("Xem chi tiết")}</Btn>
    </div>
  );
}

export function CanhBaoGiaModal({ pxkId, onClose, addToast }: { pxkId: string | null; onClose: () => void; addToast: (m: string) => void }) {
  const qc = useQueryClient();
  const tenMap = useKtvDisplayMap();
  const { data, isLoading, error } = useQuery({
    queryKey: ["pxk-canh-bao-gia", pxkId],
    queryFn: () => api.get<{ rows: CanhBaoGia[] }>(`/phieu-xuat-kho/${encodeURIComponent(pxkId!)}/canh-bao-gia`),
    enabled: !!pxkId,
  });
  const rows = data?.rows ?? [];
  const mo = rows.filter((r) => r.trang_thai === "mo");
  const daXem = useMutation({
    mutationFn: () => api.post(`/phieu-xuat-kho/${encodeURIComponent(pxkId!)}/canh-bao-gia/da-xem`, { ds: mo.map((r) => ({ id: r.id, doi_luc: r.doi_luc })) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pxk-canh-bao-gia", pxkId] });
      qc.invalidateQueries({ queryKey: ["pxk-detail", pxkId] });
      qc.invalidateQueries({ queryKey: ["dat-mua-lk-pxk"] });
      invalidatePipelineCounts(qc);
      onClose();
    },
    onError: (e) => addToast(t("Lỗi: ") + describeApiError(e)),
  });
  const ten = (e: string | null) => (e ? formatNguoiDisplay(e, tenMap) : "—");
  const tong = mo.reduce((s, r) => s + (r.gia_moi - r.gia_ap) * r.so_luong, 0);
  const dau = (n: number) => `${n > 0 ? "+" : ""}${fmtVND(n)}`;
  return (
    <Modal open={!!pxkId} onClose={onClose} title={`⚠ ${t("Giá linh kiện này đã thay đổi")} — ${pxkId ?? ""}`} width="max-w-2xl">
      <div className="space-y-3 text-sm">
        {isLoading && <div className="text-[var(--color-text-secondary)]">{t("Đang tải...")}</div>}
        {error && <div className="text-[var(--color-danger-strong)]">{t("Lỗi: ")}{describeApiError(error)}</div>}
        {rows.map((r) => (
          <div key={r.id} className={`rounded-lg border border-[var(--line)] p-3 ${r.trang_thai === "mo" ? "" : "opacity-70"}`}>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold">{r.ten_lk || r.ma_lk}</span>
              <span className="font-mono text-xs text-[var(--color-text-secondary)]">{r.ma_lk} · {r.dat_don_hang_id}</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
              <div>
                <div className="text-xs text-[var(--color-text-secondary)]">{t("Giá đã duyệt")}</div>
                <div className="font-semibold"><Money>{fmtVND(r.gia_ap)}</Money></div>
                <div className="text-xs text-[var(--color-text-secondary)]">{t("đơn ngày {a} · {b} tạo", { a: fmtDateTime(r.don_ngay_tao ?? ""), b: ten(r.don_nguoi_tao) })}</div>
              </div>
              <div>
                <div className="text-xs text-[var(--color-text-secondary)]">{t("Giá mới")}</div>
                <div className="font-semibold text-[var(--color-warning-strong)]"><Money>{fmtVND(r.gia_moi)}</Money></div>
                <div className="text-xs text-[var(--color-text-secondary)]">{t("{a} đổi {b}", { a: r.nguoi_doi ? ten(r.nguoi_doi) : "gia88", b: fmtDateTime(r.doi_luc) })}</div>
              </div>
              <div>
                <div className="text-xs text-[var(--color-text-secondary)]">{t("SL")}</div>
                <div className="font-semibold">{r.so_luong}</div>
              </div>
              <div>
                <div className="text-xs text-[var(--color-text-secondary)]">{t("Chênh")}</div>
                <div className="font-semibold"><Money>{dau((r.gia_moi - r.gia_ap) * r.so_luong)}</Money></div>
              </div>
            </div>
            {r.ny_cu != null && r.ny_moi != null && r.gia_ap !== r.ny_cu && (
              <div className="mt-2 text-xs text-[var(--color-text-secondary)]">
                {t("Giá sau chiết khấu; giá niêm yết")} <Money>{fmtVND(r.ny_cu)}</Money> → <Money>{fmtVND(r.ny_moi)}</Money>
              </div>
            )}
            {r.trang_thai === "da_xem" && <div className="mt-2 text-xs text-[var(--color-text-secondary)]">✓ {t("{a} đã xem lúc {b}", { a: ten(r.nguoi_xem), b: fmtDateTime(r.xong_luc ?? "") })}</div>}
            {r.trang_thai === "dong" && <div className="mt-2 text-xs text-[var(--color-text-secondary)]">{t("Tự đóng lúc {a}", { a: fmtDateTime(r.xong_luc ?? "") })}</div>}
          </div>
        ))}
        {mo.length > 0 && (
          <div className="rounded-lg bg-[var(--surface-100)] px-3 py-2 text-[13px]">
            {mo.length > 1 && <div>{t("Tổng chênh")}: <b><Money>{dau(tong)}</Money></b></div>}
            {t("Phiếu đã được duyệt tiền nên giữ giá cũ: tiền phiếu và file MISA không đổi. Cảnh báo để Kế toán biết khi chốt.")}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose}>{t("Đóng")}</Btn>
          {mo.length > 0 && <Btn loading={daXem.isPending} disabled={daXem.isPending} onClick={() => daXem.mutate()}>{t("Đã xem")}</Btn>}
        </div>
      </div>
    </Modal>
  );
}
