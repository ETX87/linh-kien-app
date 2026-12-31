import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { t } from "../../i18n";

// HOP XAC NHAN DUNG CHUNG kieu Apple (v1.612, ra soat giao dien muc 12-G) - thay `window.confirm` cua trinh duyet (hop xam he dieu hanh,
// khong theo giao dien app, khong dich duoc nut). Cach dung: `if (!(await xacNhan("Xoá …?"))) return;` hoac
// `void xacNhan(msg).then((ok) => ok && lamGi())`. Tra ve Promise<boolean>. Noi dung co "\n" -> xuong dong nhu confirm cu.
// Nut chinh tu doi sang DO khi cau hoi la thao tac xoa / go / huy / tat / dang xuat (hoac truyen nguyHiem).
type TuyChonNhap = { tieuDe?: string; goiY?: string; nutDongY?: string; nutHuy?: string; batBuoc?: boolean };
type NutPhu = { nhan: string; lam: () => void };
type Hop = TuyChonNhap & { noiDung: ReactNode; rong?: boolean; nutPhu?: NutPhu; nguyHiem: boolean; nhap?: string; tra: (ok: boolean, chu?: string) => void };
let hop: Hop | null = null;
const nghe = new Set<() => void>();
const bao = () => nghe.forEach((f) => f());

// Khong dung  (JS khong coi chu co dau la "chu" -> "Xoá" khong khop). So tren chu thuong NFC.
const TU_NGUY_HIEM = /(xóa|xoá|gỡ|hủy|huỷ|tắt mã|tắt |đăng xuất|rút lại|bỏ đơn|từ chối)/;

export function xacNhan(
  noiDung: ReactNode,
  // rong = hop rong cho bang; nutPhu = loi ra thu 3 (dong hop nhu bam Huy roi chay `lam`).
  tuyChon?: { nguyHiem?: boolean; nutDongY?: string; nutHuy?: string; tieuDe?: string; rong?: boolean; nutPhu?: NutPhu },
): Promise<boolean> {
  return new Promise((tra) => {
    hop?.tra(false);
    const nguyHiem = tuyChon?.nguyHiem ?? (typeof noiDung === "string" && TU_NGUY_HIEM.test(noiDung.normalize("NFC").toLowerCase()));
    hop = { ...tuyChon, noiDung, nguyHiem, tra };
    bao();
  });
}

/** Thay `window.prompt`: hoi 1 dong chu (vd ly do huy). Tra ve chu da nhap, hoac null khi bam Huy / Esc (giong prompt cu). batBuoc = de trong thi khoa nut dong y. */
export function nhapChu(noiDung: ReactNode, macDinh = "", tuyChon?: TuyChonNhap): Promise<string | null> {
  return new Promise((tra) => {
    hop?.tra(false);
    hop = { ...tuyChon, noiDung, nguyHiem: false, nhap: macDinh, tra: (ok, chu) => tra(ok ? chu ?? "" : null) };
    bao();
  });
}

/** Gan 1 lan o goc app (main.tsx). */
export function HopXacNhanGoc() {
  const h = useSyncExternalStore(
    (f) => (nghe.add(f), () => nghe.delete(f)),
    () => hop,
    () => null,
  );
  const nutOk = useRef<HTMLButtonElement>(null);
  const oNhap = useRef<HTMLTextAreaElement>(null);
  const [trong, setTrong] = useState(true);
  const dong = (ok: boolean) => {
    const cu = hop;
    const chu = oNhap.current?.value;
    if (ok && cu?.batBuoc && !chu?.trim()) return;
    hop = null;
    bao();
    cu?.tra(ok, chu);
  };
  useEffect(() => {
    if (!h) return;
    setTrong(!h.nhap?.trim());
    if (h.nhap !== undefined) oNhap.current?.focus();
    else nutOk.current?.focus();
    const phim = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        dong(false);
      }
    };
    window.addEventListener("keydown", phim, true);
    return () => window.removeEventListener("keydown", phim, true);
  }, [h]);
  if (!h) return null;
  return createPortal(
    <div className="hxn-phu" onMouseDown={(e) => e.target === e.currentTarget && dong(false)}>
      <div className={`hxn-hop${h.rong ? " rong" : ""}`} role="alertdialog" aria-modal="true" aria-label={t("Xác nhận")}>
        <div className="hxn-tieu">{h.tieuDe ?? (h.nhap !== undefined ? t("Nhập thông tin") : t("Xác nhận"))}</div>
        <div className="hxn-than">{h.noiDung}</div>
        {h.nhap !== undefined && (
          <textarea
            ref={oNhap}
            className="hxn-nhap"
            defaultValue={h.nhap}
            placeholder={h.goiY}
            aria-label={h.goiY}
            onChange={(e) => setTrong(!e.target.value.trim())}
            rows={2}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                dong(true);
              }
            }}
          />
        )}
        <div className="hxn-nut">
          <button type="button" className="hxn-huy" onClick={() => dong(false)}>
            {h.nutHuy ?? t("Huỷ")}
          </button>
          {h.nutPhu && (
            <button type="button" className="hxn-huy" onClick={() => { const lam = h.nutPhu!.lam; dong(false); lam(); }}>
              {h.nutPhu.nhan}
            </button>
          )}
          <button ref={nutOk} type="button" className={`hxn-ok${h.nguyHiem ? " do" : ""} disabled:opacity-40`} disabled={!!h.batBuoc && trong} onClick={() => dong(true)}>
            {h.nutDongY ?? t("Đồng ý")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
