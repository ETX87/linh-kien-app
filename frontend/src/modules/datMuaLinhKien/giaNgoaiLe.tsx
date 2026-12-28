import { api, ApiError } from "../../api/client";
import { nhapChu } from "../../components/ui/XacNhan";
import { Money } from "../../components/ui/Money";
import { fmtVND, fmtDateTime } from "../../types";
import { t } from "../../i18n";
import { luuHoiVuotTran } from "./canhBaoTran";
import type { GiaNgoaiLe } from "./types";

// CHAN NHAP TAY GIA DU PHONG (v1.643, TDH-071): backend tra 409 GIA_DU_PHONG_CAN_LY_DO (lib/chanGiaDuPhong.ts) khi gia nhap tay la gia du phong ma KTV vuot
// han muc, hoac don MUA HÀNG. MOI cho luu gia chot goi qua `luuGia` -> hop bang han muc + o ly do -> gui lai kem `ly_do_gia`. Bam "Giữ giá hệ thống" =
// khong luu gi (loi GIU_GIA_HE_THONG).
interface ChanGia {
  loai: "vuot_han_muc" | "mua_hang"; ma_lk: string; ten_lk: string | null; so_luong: number; gia_he_thong: number; gia_moi: number; gia_du_phong: number | null;
  han_muc?: number; da_dung?: number; con_lai?: number; phieu_nay?: number; vuot?: number;
}

function Dong({ nhan, so, dam }: { nhan: string; so: number; dam?: boolean }) {
  return (
    <div className="flex justify-between gap-3 py-0.5">
      <span className="text-[var(--color-text-secondary)]">{nhan}</span>
      <span className={`tabular whitespace-nowrap ${dam ? "font-bold text-[var(--color-danger-strong)]" : "font-semibold"}`}>{fmtVND(so)}</span>
    </div>
  );
}

/** Hoi ly do; null = giu gia he thong. */
async function hoiLyDo(ct: ChanGia, macDinh = ""): Promise<string | null> {
  const giam = (ct.gia_he_thong - ct.gia_moi) * ct.so_luong;
  const chu = await nhapChu(
    <div className="space-y-2 text-left text-[13px]">
      <div className="font-semibold text-[var(--color-danger-strong)]">
        {ct.loai === "vuot_han_muc" ? t("KTV đã vượt hạn mức dự phòng — cần ghi lý do mới lưu được giá này") : t("Đơn MUA HÀNG nhập giá dự phòng — cần ghi lý do mới lưu được giá này")}
      </div>
      <div>{ct.ten_lk ?? ct.ma_lk} × {ct.so_luong}</div>
      <div className="rounded-lg bg-[var(--color-subtle)] px-2.5 py-1.5">
        <Dong nhan={t("Giá hệ thống tính")} so={ct.gia_he_thong} />
        {ct.loai === "mua_hang" && ct.gia_du_phong != null && <Dong nhan={t("Giá dự phòng")} so={ct.gia_du_phong} />}
        <Dong nhan={t("Giá vừa nhập")} so={ct.gia_moi} />
        <Dong nhan={t("Cả đơn giảm")} so={giam} dam />
      </div>
      {ct.loai === "vuot_han_muc" && (
        <div className="rounded-lg bg-[var(--color-subtle)] px-2.5 py-1.5">
          <Dong nhan={t("Hạn mức dự phòng")} so={ct.han_muc ?? 0} />
          <Dong nhan={t("Đã dùng")} so={ct.da_dung ?? 0} />
          <Dong nhan={t("Còn lại")} so={ct.con_lai ?? 0} />
          <Dong nhan={t("Phiếu này (giá dự phòng)")} so={ct.phieu_nay ?? 0} />
          <Dong nhan={t("Vượt")} so={ct.vuot ?? 0} dam />
        </div>
      )}
    </div>,
    macDinh,
    { tieuDe: t("Lý do dùng giá này"), goiY: t("Lý do (bắt buộc) — KTV không thấy nội dung này"), nutDongY: t("Lưu giá này"), nutHuy: t("Giữ giá hệ thống"), batBuoc: true },
  );
  return chu?.trim() || null;
}

const giuGia = () => new ApiError(409, "GIU_GIA_HE_THONG");

/** PATCH co the doi gia chot / SL / ma LK (hoi ca khi vuot tran cong no - canhBaoTran.ts). `macDinh` = ly do nguoi dung da go san o form. */
export async function luuGia<T>(path: string, body: Record<string, unknown>, macDinh?: string): Promise<T> {
  try {
    return await luuHoiVuotTran((them) => api.patch<T>(path, { ...body, ...them }));
  } catch (err) {
    if (!(err instanceof ApiError) || err.code !== "GIA_DU_PHONG_CAN_LY_DO") throw err;
    const lyDo = await hoiLyDo(err.body?.chi_tiet as unknown as ChanGia, macDinh);
    if (!lyDo) throw giuGia();
    return api.patch<T>(path, { ...body, ly_do_gia: lyDo });
  }
}

/** Hoi TRUOC khi doi loai chiet khau kem gia (tranh doi nhan xong moi bi chan gia). `chung` giu 1 ly do dung cho ca loat don. */
export async function xinLyDoGia(donId: string, gia: number, chung?: { lyDo?: string }): Promise<string | undefined> {
  const r = await api.post<{ chi_tiet: ChanGia | null }>(`/dat-mua-lk/don-hang/${encodeURIComponent(donId)}/kiem-tra-gia`, { gia_chot: gia });
  if (!r.chi_tiet) return undefined;
  if (chung?.lyDo) return chung.lyDo;
  const lyDo = await hoiLyDo(r.chi_tiet);
  if (!lyDo) throw giuGia();
  if (chung) chung.lyDo = lyDo;
  return lyDo;
}

export const nhanNgoaiLe = (g: GiaNgoaiLe) => (g.loai === "vuot_han_muc" ? t("⚠ Giá ngoại lệ hạn mức") : t("⚠ Giá dự phòng nhập tay"));

/** Khoi ly do tren phieu / chi tiet don - backend chi tra `gia_ngoai_le` cho van phong. */
export function KhoiGiaNgoaiLe({ ds, tenNguoi }: { ds: { ma_lk: string; g: GiaNgoaiLe }[]; tenNguoi: (email: string) => string }) {
  if (!ds.length) return null;
  return (
    <div className="space-y-1.5 rounded-lg border border-[var(--color-warning)]/50 bg-[var(--color-warning-soft)] px-3 py-2 text-[12.5px]" role="status">
      {ds.map(({ ma_lk, g }) => (
        <div key={g.dat_don_hang_id}>
          <b className="text-[var(--color-warning-strong)]">{nhanNgoaiLe(g)}</b> · <span className="font-mono">{ma_lk}</span>:{" "}
          <Money>{fmtVND(g.gia_he_thong)}</Money> → <Money>{fmtVND(g.gia_moi)}</Money> × {g.so_luong}
          {g.vuot != null && <> · {t("vượt hạn mức")} <Money>{fmtVND(g.vuot)}</Money></>}
          <div className="text-[var(--color-text-body)]">{t("Lý do:")} {g.ly_do} — {tenNguoi(g.nguoi)}, {fmtDateTime(g.luc)}</div>
        </div>
      ))}
    </div>
  );
}
