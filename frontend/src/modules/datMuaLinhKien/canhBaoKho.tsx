import type { QueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../../api/client";
import { xacNhan } from "../../components/ui/XacNhan";
import { t } from "../../i18n";
import { fmtDateTime } from "../../lib/format";
import { THIEU_LK_TRANG_THAI_OPTIONS } from "./constants";
import { trangThaiLabel } from "./helpers";

// 2 canh bao truoc khi Kho / Ke toan thao tac (2026-12-30, backend/src/lib/canhBaoKho.ts): may chu tra 409 (hoac `canh_bao` khi lam hang loat) kem
// du lieu -> hien hop hoi -> dong y thi gui lai kem `da_xac_nhan`. Boc moi loi goi bang goiCoCanhBao / goiHangLoatCoCanhBao.
const MA_CHO_LAU = "CO_DON_CHO_LAU_HON";
const MA_TRAI_VUNG = "HUY_TRAI_VUNG";

interface DonChoLauHon {
  id: string; ma_lk: string; ten_lk: string | null; so_luong: number; ngay_tao: string; so_ngay_som_hon: number; khu_vuc: string | null;
  nguoi_nhan: string | null; khieu_nai: number; ticket_id: string | null; ticket_trang_thai: string | null; ma_po: string | null;
  po_ve_du: number; ngay_du_kien: string | null; so_voi_don: string;
}
interface TraiVung {
  don_id: string; ma_lk: string; ten_lk: string | null; nguoi_nhan: string | null; khu_vuc_ktv: string; khu_vuc_ktv_ten: string;
  khu_vuc_xu_ly_ten: string | null; da_chuyen: number; gs_ten: string | null;
}
type Body = { error?: string; don_cho?: DonChoLauHon[]; trai_vung?: TraiVung[] };

/** Nguoi dung chon dung lai o hop canh bao - khong phai loi. `daDoi` = da chuyen khu vuc don (can tai lai du lieu). */
class DaDung extends Error {
  daDoi: boolean;
  constructor(msg: string, daDoi = false) {
    super(msg);
    this.daDoi = daDoi;
  }
}

/** Goi dau tien trong onError: true = nguoi dung tu dung, da bao roi. */
export function xuLyDaDung(err: unknown, addToast: (m: string) => void, qc: QueryClient): boolean {
  if (!(err instanceof DaDung)) return false;
  addToast(err.message);
  if (err.daDoi) void qc.invalidateQueries();
  return true;
}

function BangDonCho({ ds }: { ds: DonChoLauHon[] }) {
  const lonNhat = Math.max(...ds.map((d) => d.so_ngay_som_hon));
  return (
    <div className="space-y-2.5">
      <div>
        {t("Linh kiện này đang có {n} đơn khác chờ lâu hơn (đặt sớm hơn tới {a} ngày). Bạn có chắc sẽ xuất cho đơn này trước không?", { n: ds.length, a: lonNhat })}
      </div>
      <div className="overflow-x-auto rounded-lg border border-[var(--line)]">
        <table className="tbl w-full whitespace-nowrap text-[12.5px]">
          <thead>
            <tr>
              {[t("Đơn chờ"), t("Mã LK"), t("KTV"), t("Khu vực"), t("Đặt lúc"), t("Sớm hơn"), t("SL"), t("Mã PO"), t("Ticket")].map((h) => (
                <th key={h} className="px-2.5 py-1.5 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ds.map((d) => (
              <tr key={d.id}>
                <td className="px-2.5 py-1.5 font-semibold">{d.id}{d.khieu_nai ? ` · ${t("Ca khiếu nại")}` : ""}</td>
                <td className="px-2.5 py-1.5" title={d.ten_lk ?? undefined}>{d.ma_lk}</td>
                <td className="px-2.5 py-1.5">{d.nguoi_nhan ?? "—"}</td>
                <td className="px-2.5 py-1.5">{d.khu_vuc ?? "—"}</td>
                <td className="px-2.5 py-1.5">{fmtDateTime(d.ngay_tao)}</td>
                <td className="px-2.5 py-1.5 font-semibold text-[var(--color-danger-strong)]">{t("{n} ngày", { n: d.so_ngay_som_hon })}</td>
                <td className="px-2.5 py-1.5">{d.so_luong}</td>
                <td className="px-2.5 py-1.5">
                  {d.ma_po ?? t("Chưa có PO")}
                  {d.po_ve_du ? <b className="text-[var(--color-success-strong)]"> · {t("PO đã về đủ")}</b> : null}
                </td>
                <td className="px-2.5 py-1.5">
                  {d.ticket_id ?? "—"}{d.ticket_trang_thai ? ` · ${trangThaiLabel(THIEU_LK_TRANG_THAI_OPTIONS, d.ticket_trang_thai)}` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function hoiDonCho(ds: DonChoLauHon[]): Promise<void> {
  const ok = await xacNhan(<BangDonCho ds={ds} />, {
    tieuDe: t("Có đơn khác chờ lâu hơn"), rong: true, nguyHiem: true, nutHuy: t("Dừng lại"), nutDongY: t("Vẫn xuất đơn này trước"),
  });
  if (!ok) throw new DaDung(t("Đã dừng, chưa xuất hàng"));
}

async function hoiTraiVung(ds: TraiVung[]): Promise<void> {
  const chuyenDuoc = ds.filter((d) => d.da_chuyen);
  let chuyen = false;
  const ok = await xacNhan(
    <div className="space-y-2">
      <div>{ds.length === 1 ? t("Bạn đang hủy 1 đơn đặt hàng trái vùng.") : t("Bạn đang hủy {n} đơn đặt hàng trái vùng.", { n: ds.length })}</div>
      <ul className="max-h-[30vh] space-y-1.5 overflow-y-auto">
        {ds.map((d) => (
          <li key={d.don_id} className="rounded-lg border border-[var(--line)] px-3 py-2 text-[13px]">
            <b>{d.don_id}</b> · {d.ma_lk} {d.ten_lk ?? ""}
            <div>
              {t("KTV {a} thuộc khu vực {b}", { a: d.nguoi_nhan ?? "—", b: d.khu_vuc_ktv_ten })}
              {d.da_chuyen ? ` · ${t("đơn đã bị chuyển sang {a}", { a: d.khu_vuc_xu_ly_ten ?? "—" })}` : ""}
            </div>
            <div>{t("Giám sát khu vực: {a}", { a: d.gs_ten ?? t("chưa gán") })}</div>
          </li>
        ))}
      </ul>
      <div>{t("Nếu đơn không được phép đặt, hãy báo lại Giám sát khu vực. Nếu chỉ sai khu vực, hãy chuyển lại khu vực thay vì hủy.")}</div>
    </div>,
    {
      tieuDe: t("Hủy đơn trái vùng"), rong: true, nguyHiem: true, nutHuy: t("Không hủy"), nutDongY: t("Vẫn hủy đơn"),
      nutPhu: chuyenDuoc.length > 0
        ? { nhan: chuyenDuoc.length === 1 ? t("Chuyển lại {a}", { a: chuyenDuoc[0].khu_vuc_ktv_ten }) : t("Chuyển {n} đơn về khu vực KTV", { n: chuyenDuoc.length }), lam: () => { chuyen = true; } }
        : undefined,
    },
  );
  if (ok) return;
  if (!chuyen) throw new DaDung(t("Đã dừng, chưa hủy đơn"));
  for (const d of chuyenDuoc) {
    await api.patch(`/dat-mua-lk/don-hang/${d.don_id}/khu-vuc`, { khu_vuc_ma: d.khu_vuc_ktv, ghi_chu: "Chuyển lại khu vực của KTV thay vì hủy đơn" });
  }
  throw new DaDung(t("Đã chuyển {a} về khu vực của KTV, không hủy đơn", { a: chuyenDuoc.map((d) => d.don_id).join(", ") }), true);
}

/** Thao tac 1 dong. `goi` nhan danh sach ma canh bao da xac nhan de gui kem `da_xac_nhan`. */
export async function goiCoCanhBao<T>(goi: (daXacNhan?: string[]) => Promise<T>): Promise<T> {
  const da: string[] = [];
  for (;;) {
    try {
      return await goi(da.length ? da : undefined);
    } catch (err) {
      const b = err instanceof ApiError ? (err.body as Body | undefined) : undefined;
      if (!b?.error || da.includes(b.error)) throw err;
      if (b.error === MA_CHO_LAU && b.don_cho?.length) await hoiDonCho(b.don_cho);
      else if (b.error === MA_TRAI_VUNG && b.trai_vung?.length) await hoiTraiVung(b.trai_vung);
      else throw err;
      da.push(b.error);
    }
  }
}

export interface KetQuaHangLoat { results: Record<string, string>; canh_bao?: Record<string, Body> }

/** Thao tac hang loat: dong khong vuong canh bao da chay xong; dong bi canh bao gom vao 1 hop hoi, dong y thi gui lai rieng cac dong do. Dung lai -> giu
 * nguyen ma canh bao trong ket qua (man hinh giu cac dong do trong lua chon nhu dong loi). */
export async function goiHangLoatCoCanhBao(ids: string[], goi: (ids: string[], daXacNhan?: string[]) => Promise<KetQuaHangLoat>): Promise<KetQuaHangLoat> {
  const lan1 = await goi(ids);
  const cb = Object.entries(lan1.canh_bao ?? {});
  if (cb.length === 0) return lan1;
  const donCho = new Map(cb.flatMap(([, b]) => b.don_cho ?? []).map((d) => [d.id, d]));
  const traiVung = cb.flatMap(([, b]) => b.trai_vung ?? []);
  try {
    if (donCho.size) await hoiDonCho([...donCho.values()]);
    if (traiVung.length) await hoiTraiVung(traiVung);
  } catch (err) {
    if (err instanceof DaDung) return lan1;
    throw err;
  }
  const lan2 = await goi(cb.map(([id]) => id), [MA_CHO_LAU, MA_TRAI_VUNG]);
  return { results: { ...lan1.results, ...lan2.results } };
}
