// Gia linh kien doi khi phieu chua khoa tien (TDH-065 phan 3): o canh bao tren phieu + nhan "Chờ KTV chuyển bổ sung".
// Du lieu: cot phieu_xuat_kho.gia_doi (JSON, backend lib/doiGia.ts GiaDoiPhieu).
import { t } from "../../i18n";
import { fmtDateTime, fmtVND } from "../../types";
import { Money } from "../../components/ui/Money";
import { CHUYEN_TIEN_OPTIONS, CHUYEN_TIEN_TONE } from "./constants";
import { StatusBadge } from "./SharedUi";

interface GiaDoi {
  luc: string;
  tien_cu: number;
  tien_moi: number;
  da_chuyen: number | null;
  da_tra?: number;
  bo_sung: number;
  ngay_chuyen: string | null;
  xong?: number;
  dong: { ma: string; ten: string | null; sl: number; cu: number | null; moi: number | null; loai: "NY" | "KTV" | "dự phòng" | "EU" }[];
}

export interface PhieuGiaDoi {
  gia_doi?: string | null;
  trang_thai: string | null;
  trang_thai_chuyen_tien: string | null;
  so_tien_can_chuyen: number | null;
  da_thanh_toan?: number;
}

function docGiaDoi(json?: string | null): GiaDoi | null {
  if (!json) return null;
  try {
    const g = JSON.parse(json) as GiaDoi;
    return g && Array.isArray(g.dong) ? g : null;
  } catch {
    return null;
  }
}

/** So KTV con phai chuyen them vi gia tang sau khi da chuyen (0 = khong). Tinh theo tien HIEN TAI cua phieu, khong lay so luc doi gia. */
export function tienBoSung(p: Partial<PhieuGiaDoi>): number {
  if (p.trang_thai_chuyen_tien !== "Cho KTV chuyen") return 0;
  const g = docGiaDoi(p.gia_doi);
  if (!g || g.xong || g.da_chuyen == null || g.bo_sung <= 0) return 0;
  return Math.max(0, (p.so_tien_can_chuyen ?? 0) - g.da_chuyen - Math.max(0, (p.da_thanh_toan ?? 0) - (g.da_tra ?? 0)));
}

/** So KTV da chuyen that khi gia GIAM sau luc chuyen (lon hon so con phai chuyen) - dien san o "Số tiền thực nhận" de phan thua vao quy KTV. null = khong co. */
export function tienDaBaoChuyen(p: Partial<PhieuGiaDoi>): number | null {
  if (p.trang_thai_chuyen_tien !== "KTV da chuyen") return null;
  const g = docGiaDoi(p.gia_doi);
  return g && !g.xong && g.da_chuyen != null && g.bo_sung < 0 ? g.da_chuyen - (g.da_tra ?? 0) : null;
}

const OPTIONS_BO_SUNG = CHUYEN_TIEN_OPTIONS.map((o) => (o.value === "Cho KTV chuyen" ? { ...o, label: "Chờ KTV chuyển bổ sung" } : o));

export function ChuyenTienBadge({ p, phu }: { p: Partial<PhieuGiaDoi>; phu?: boolean }) {
  return <StatusBadge phu={phu} value={p.trang_thai_chuyen_tien ?? ""} tones={CHUYEN_TIEN_TONE} options={tienBoSung(p) > 0 ? OPTIONS_BO_SUNG : CHUYEN_TIEN_OPTIONS} />;
}

export function GiaDoiCanhBao({ p }: { p: PhieuGiaDoi }) {
  const g = docGiaDoi(p.gia_doi);
  if (!g || p.trang_thai !== "Dang tao phieu" || p.trang_thai_chuyen_tien === "TN da duyet") return null;
  const thieu = tienBoSung(p);
  const can = thieu > 0;
  // Tien phieu tinh theo gia sau chiet khau -> chenh gia danh muc x SL co the khac so tien doi; noi ro de KTV khong tu nhan ra so khac.
  const lechChietKhau = g.dong.length > 0 && g.dong.reduce((s, d) => s + ((d.moi ?? 0) - (d.cu ?? 0)) * d.sl, 0) !== g.tien_moi - g.tien_cu;
  const gia = (n: number | null) => (n == null ? "—" : fmtVND(n));
  return (
    <div
      role={can ? "alert" : undefined}
      className={`my-1.5 rounded-lg border px-2.5 py-2 text-[12px] text-[var(--color-text)] ${
        can ? "border-[var(--color-warning)]/40 bg-[var(--color-warning-soft)]" : "border-[var(--line)] bg-[var(--surface-100)]"
      }`}
    >
      <div className="font-semibold">
        {can ? (
          <>⚠ {t("Cần chuyển bổ sung")} <Money>{fmtVND(thieu)}</Money> — {t("giá linh kiện đã đổi sau khi KTV chuyển tiền")}</>
        ) : g.da_chuyen != null && g.xong ? (
          t("Giá linh kiện đã đổi — KTV đã chuyển bổ sung")
        ) : g.da_chuyen != null && g.bo_sung < 0 ? (
          <>{t("Giá linh kiện đã giảm — không phải chuyển thêm, phần thừa vào quỹ khi Kế toán duyệt:")} <Money>{fmtVND(-g.bo_sung)}</Money></>
        ) : (
          <>{t("Giá linh kiện đã đổi — tiền phiếu tính lại:")} <Money>{fmtVND(g.tien_cu)}</Money> → <Money>{fmtVND(g.tien_moi)}</Money></>
        )}
      </div>
      <ul className="mt-1 space-y-0.5">
        {g.dong.map((d) => (
          <li key={d.ma}>
            {d.ten || d.ma} × {d.sl}: <Money>{gia(d.cu)}</Money> → <b><Money>{gia(d.moi)}</Money></b>
            <span className="text-[var(--color-text-secondary)]"> ({d.loai === "NY" ? t("giá niêm yết") : d.loai === "KTV" ? t("giá KTV") : d.loai === "EU" ? t("Giá EU") : t("giá dự phòng")})</span>
          </li>
        ))}
        {g.dong.length === 0 && <li>{t("Giá linh kiện của đơn khác đổi làm thay đổi mức chiết khấu của phiếu này.")}</li>}
      </ul>
      {lechChietKhau && (
        <div className="mt-1 text-[11.5px] text-[var(--color-text-secondary)]">
          {t("Tiền phiếu tính theo giá sau chiết khấu:")} <Money>{fmtVND(g.tien_cu)}</Money> → <Money>{fmtVND(g.tien_moi)}</Money>
        </div>
      )}
      <div className="mt-1 text-[11.5px] text-[var(--color-text-secondary)]">
        {can && g.da_chuyen != null && (
          <>{t("Đã chuyển")} <Money>{fmtVND(g.da_chuyen)}</Money>{g.ngay_chuyen ? ` (${fmtDateTime(g.ngay_chuyen)})` : ""} · {t("cần")} <Money>{fmtVND(p.so_tien_can_chuyen ?? 0)}</Money> · </>
        )}
        {t("Giá đổi lúc")} {fmtDateTime(g.luc)}
      </div>
    </div>
  );
}
