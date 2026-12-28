import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Btn } from "../../components/ui/Btn";
import { Modal } from "../../components/ui/Modal";
import { api, ApiError } from "../../api/client";
import { describeApiError } from "./helpers";
import { LinhKienPicker } from "./LinhKienPicker";
import type { LkDanhMucRow } from "./types";
import { t } from "../../i18n";

// DOI MA LINH KIEN tren don tao tu app Bao hanh doi tra (TDH-073, backend/src/lib/doiMaDonDoiTra.ts): Ke toan / Kho, khi phieu "Đang tạo phiếu"
// (co `duoc_doi_ma_lk` backend tra o chi tiet don). Bat buoc ly do; ma moi thieu ton thi canh bao, van cho luu.
export function DoiMaLkButton({
  don, options, addToast, onDone,
}: {
  don: { id: string; ma_lk: string; ten_lk_snapshot?: string | null; so_luong_de_xuat: number; so_luong_thuc_xuat?: number | null; nguon_tao_id?: string | null };
  options: LkDanhMucRow[];
  addToast: (msg: string) => void;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [ma, setMa] = useState("");
  const [lyDo, setLyDo] = useState("");
  useEffect(() => {
    if (open) { setMa(""); setLyDo(""); }
  }, [open, don.id]);

  const doi = !!ma && ma !== don.ma_lk;
  const ton = useQuery({
    queryKey: ["doi-ma-lk-ton", don.id, ma],
    queryFn: () => api.get<{ ma_lk: string; ton: number; can: number; du: boolean }>(`/dat-mua-lk/don-hang/${don.id}/doi-ma-lk?ma_lk=${encodeURIComponent(ma)}`),
    enabled: open && doi,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const thieuTon = doi && ton.data?.du === false;

  const luu = useMutation({
    mutationFn: () => api.post<{ ma_lk: string }>(`/dat-mua-lk/don-hang/${don.id}/doi-ma-lk`, { ma_lk: ma, ly_do: lyDo.trim(), xac_nhan_thieu_ton: thieuTon }),
    onSuccess: (r) => {
      setOpen(false);
      onDone();
      addToast(t("Đã đổi mã linh kiện {a} → {b}", { a: don.ma_lk, b: r.ma_lk }));
    },
    onError: (err) => {
      // Ton vua doi sau luc form hien -> tai lai so ton de hien canh bao, nguoi dung bam lai.
      if (err instanceof ApiError && err.code === "MA_MOI_THIEU_TON") void ton.refetch();
      addToast(t("Không đổi được mã: ") + describeApiError(err));
    },
  });

  const nhan = "block text-[11px] font-semibold text-[var(--ink-600)] mb-1";
  return (
    <>
      <Btn size="sm" variant="ghost" onClick={() => setOpen(true)}>{t("Đổi mã LK")}</Btn>
      <Modal
        open={open}
        onClose={() => !luu.isPending && setOpen(false)}
        title={t("Đổi mã linh kiện")}
        footer={
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setOpen(false)} disabled={luu.isPending}>{t("Hủy")}</Btn>
            <Btn variant="primary" onClick={() => luu.mutate()} disabled={!doi || !lyDo.trim() || !ton.data || ton.isFetching || luu.isPending} loading={luu.isPending}>
              {thieuTon ? t("Vẫn lưu mã mới") : t("Lưu mã mới")}
            </Btn>
          </div>
        }
      >
        <div className="space-y-3 text-sm">
          <div className="text-[var(--color-text-muted)]">
            {t("Mã đang đặt:")} <span className="font-mono font-semibold text-[var(--color-text)]">{don.ma_lk}</span>
            {don.ten_lk_snapshot && <span> · {don.ten_lk_snapshot}</span>}
            {" "}× {don.so_luong_thuc_xuat ?? don.so_luong_de_xuat}
          </div>
          <div>
            <label className={nhan}>{t("Mã linh kiện mới *")}</label>
            <LinhKienPicker value={ma} onChange={setMa} options={options} ghiLichSu={false} />
          </div>
          {doi && (
            <div className="text-[12px]">
              <span className="font-mono">{don.ma_lk}</span> → <span className="font-mono font-semibold">{ton.data?.ma_lk ?? ma}</span>
            </div>
          )}
          {ma === don.ma_lk && <div className="text-[12px] text-[var(--color-text-muted)]">{t("Mã mới trùng mã đang đặt.")}</div>}
          {doi && ton.isFetching && <div className="text-[12px] text-[var(--color-text-muted)]">{t("Đang kiểm tra tồn kho...")}</div>}
          {doi && ton.isError && <div className="text-[12px] text-[var(--color-danger)]">{describeApiError(ton.error)}</div>}
          {doi && ton.data && !thieuTon && <div className="text-[12px] text-[var(--color-text-muted)]">{t("Tồn kho công ty khu vực của đơn: đủ hàng")}</div>}
          {thieuTon && (
            <div className="rounded-lg border border-[var(--color-warning)] bg-[var(--color-warning-soft)] p-2.5 text-[12px]">
              <div className="font-semibold">⚠ {t("Mã mới không đủ hàng")}</div>
              <div className="mt-0.5">{t("Kho công ty khu vực của đơn còn {a}, đơn cần {b}. Vẫn lưu được; kiểm lại với Kho trước khi chốt xuất.", { a: ton.data!.ton, b: ton.data!.can })}</div>
            </div>
          )}
          <div>
            <label className={nhan}>{t("Lý do đổi *")}</label>
            <input
              value={lyDo} onChange={(e) => setLyDo(e.target.value)} maxLength={500} placeholder={t("VD: Kho giao mã thay thế, mã cũ hết hàng")}
              className="focus-ring w-full bg-[var(--surface-100)] border border-[var(--line)] rounded-lg px-2.5 py-1.5 text-sm"
            />
          </div>
          <div className="text-[11px] text-[var(--ink-500)]">{t("Giữ nguyên số đơn và phiếu; giá tính theo mã mới. App Bảo hành đổi trả tự nhận mã mới trong khoảng 15 phút.")}</div>
        </div>
      </Modal>
    </>
  );
}
