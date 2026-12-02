import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { Btn } from "../../components/ui/Btn";
import { Modal } from "../../components/ui/Modal";
import { Select } from "../../components/ui/Select";
import { t } from "../../i18n";
import { describeApiError, formatNguoiDisplay, invalidatePipelineCounts, ktvOptionLabel, useKtvDisplayMap } from "./helpers";
import type { NguoiNhanHangKhaDungRow } from "./types";

type KetQua = { id: string; ok: boolean; loi?: string; phieu_moi?: string | null };

function lyDoKhongDoi(ma?: string): string {
  switch (ma) {
    case "DA_LA_NGUOI_NHAN_NAY": return t("đã là người nhận này");
    case "DON_DA_DONG": return t("đơn đã từ chối/hủy");
    case "DON_DONG_BO_APP_KHAC": return t("đơn đồng bộ từ app khác");
    case "DON_DANG_GIU_TIEN": return t("đơn đang giữ tiền đã thanh toán");
    case "DON_TRU_CONG_NO": return t("đơn TRỪ CÔNG NỢ (trừ tồn KTV cũ)");
    case "PHIEU_DA_GUI_KE_TOAN": return t("phiếu xuất đã gửi Kế toán");
    case "PHIEU_DA_DUYET_TIEN": return t("phiếu xuất Kế toán đã duyệt tiền");
    case "NGUOI_NHAN_HANG_DA_TAT": return t("tài khoản đã khoá chỉ nhận được đơn trả hàng");
    case "KTV_CHUA_CO_MA_MISA": return t("người nhận chưa có Mã MISA (đơn công nợ)");
    case "STATE_CHANGED": return t("đơn vừa được người khác cập nhật");
    default: return ma ?? "";
  }
}

// Admin doi nguoi nhan hang bi chon sai (v1.586, POST /dat-mua-lk/don-hang/doi-nguoi-nhan). Dat canh dong "Người nhận hàng" o chi tiet
// don mua / cong no (DonCuaToiTab) va don tra hang (TraHangTab). Tai khoan da khoa chi chon duoc cho don tra hang.
export function DoiNguoiNhanDon({
  don, addToast, onDone,
}: {
  don: { id: string; phieu_dat_id?: string | null; nguoi_nhan_hang: string | null; loai_don: string; trang_thai_hien_tai?: string | null };
  addToast: (msg: string) => void;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const ktvDisplayMap = useKtvDisplayMap();
  const [mo, setMo] = useState(false);
  const [nguoiMoi, setNguoiMoi] = useState("");
  const [lyDo, setLyDo] = useState("");
  const [caPhieuDat, setCaPhieuDat] = useState(false);
  const [loi, setLoi] = useState("");
  const laTraHang = don.loai_don === "tra_hang";
  const { data } = useQuery({
    queryKey: ["dat-mua-lk-nguoi-nhan-hang-kha-dung"],
    queryFn: () => api.get<{ rows: NguoiNhanHangKhaDungRow[] }>("/dat-mua-lk/nguoi-nhan-hang-kha-dung"),
    enabled: mo,
  });
  const rows = (data?.rows ?? []).filter((r) => r.email_dang_nhap !== don.nguoi_nhan_hang && (laTraHang || !r.bi_khoa));
  const options = [
    { value: "", label: t("-- Chọn người nhận mới --") },
    ...rows.map((r) => ({ value: r.email_dang_nhap, label: ktvOptionLabel(r, data?.rows ?? []) + (r.bi_khoa ? t(" (đã khoá)") : "") })),
  ];
  const doi = useMutation({
    mutationFn: () =>
      api.post<{ ok: boolean; so_doi: number; ket_qua: KetQua[] }>("/dat-mua-lk/don-hang/doi-nguoi-nhan", {
        don_hang_id: don.id, nguoi_nhan_moi: nguoiMoi, ly_do: lyDo.trim(), ca_phieu_dat: caPhieuDat,
      }),
    onSuccess: (res) => {
      const hong = res.ket_qua.filter((k) => !k.ok);
      const phieuMoi = [...new Set(res.ket_qua.map((k) => k.phieu_moi).filter(Boolean))];
      if (res.so_doi === 0) {
        setLoi(hong.map((k) => `${k.id}: ${lyDoKhongDoi(k.loi)}`).join(" · "));
        return;
      }
      setMo(false);
      setLyDo("");
      setNguoiMoi("");
      setLoi("");
      invalidatePipelineCounts(qc);
      onDone();
      addToast(
        t("Đã đổi người nhận {n} đơn sang {a}", { n: res.so_doi, a: formatNguoiDisplay(nguoiMoi, ktvDisplayMap) }) +
          (phieuMoi.length ? t(" — vào phiếu mới {a}", { a: phieuMoi.join(", ") }) : "") +
          (hong.length ? t(" · {n} đơn không đổi: {a}", { n: hong.length, a: hong.map((k) => `${k.id} (${lyDoKhongDoi(k.loi)})`).join(", ") }) : ""),
      );
    },
    onError: (err) => setLoi(describeApiError(err)),
  });
  if (["TN tu choi", "Tu choi", "Da huy"].includes(don.trang_thai_hien_tai ?? "")) return null;
  return (
    <>
      <Btn size="sm" variant="subtle" onClick={() => setMo(true)}>{t("Đổi người nhận")}</Btn>
      <Modal
        open={mo}
        onClose={() => setMo(false)}
        title={t("Đổi người nhận hàng — {a}", { a: don.id })}
        footer={
          <div className="flex justify-end gap-2 px-5 py-3 border-t border-[var(--line)]">
            <Btn variant="ghost" onClick={() => setMo(false)}>{t("Hủy")}</Btn>
            <Btn onClick={() => doi.mutate()} loading={doi.isPending} disabled={!nguoiMoi || !lyDo.trim() || doi.isPending}>{t("Đổi người nhận")}</Btn>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-[13px]">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--ink-500)] mb-1">{t("Người nhận hiện tại")}</div>
            <div>{don.nguoi_nhan_hang ? formatNguoiDisplay(don.nguoi_nhan_hang, ktvDisplayMap) : "—"}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--ink-500)] mb-1">{t("Người nhận mới")}</div>
            <Select value={nguoiMoi} onChange={(v) => { setNguoiMoi(v); setLoi(""); }} options={options} className="w-full" />
            {laTraHang && <div className="mt-1 text-[11px] text-[var(--ink-500)]">{t("Đơn trả hàng: chọn được cả tài khoản đã khoá (trả tồn của KTV đã nghỉ).")}</div>}
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--ink-500)] mb-1">{t("Lý do (bắt buộc)")}</div>
            <textarea
              value={lyDo}
              onChange={(e) => { setLyDo(e.target.value); setLoi(""); }}
              maxLength={500}
              rows={2}
              placeholder={t("Vd: chọn nhầm người nhận khi tạo đơn")}
              className="focus-ring w-full bg-white border border-[var(--line)] rounded-lg px-2 py-1.5 text-[13px]"
            />
          </div>
          {don.phieu_dat_id && (
            <label className="inline-flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={caPhieuDat} onChange={(e) => setCaPhieuDat(e.target.checked)} className="mt-0.5" />
              <span>{t("Đổi luôn mọi đơn khác cùng phiếu đặt {a} đang ghi cùng người nhận này", { a: don.phieu_dat_id })}</span>
            </label>
          )}
          <div className="text-[11px] text-[var(--ink-500)]">
            {t("Đơn đang trong phiếu xuất \"Đang tạo phiếu\" sẽ tự gỡ khỏi phiếu của người cũ và vào phiếu mới của người nhận mới. Không đổi được: đơn đang giữ tiền đã thanh toán, đơn TRỪ CÔNG NỢ, phiếu đã gửi Kế toán hoặc Kế toán đã duyệt tiền.")}
          </div>
          {loi && <div className="text-[12px] font-semibold text-[var(--coral-700)]">{loi}</div>}
        </div>
      </Modal>
    </>
  );
}
