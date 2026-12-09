import { useMemo } from "react";
import { LocCotBar, LocCotButton, useLocCot, type LocCotCfg } from "../components/ui/LocCot";
import { giaTriCotClient, locVaSapXep, type CotClient } from "./locCotClient";
import { t } from "../i18n";
import { useIsMobile } from "../hooks/useMediaQuery";

// LOC + SAP XEP KIEU EXCEL TREN TIEU DE COT cho bang da tai HET ve may (v1.604, ra soat giao dien C4) - boc lai co che v1.601
// (LocCot.tsx giaTriClient + lib/locCotClient.ts) thanh 1 hook de moi bang chi can: khai cot -> dung `dong` thay `rows`
// -> dat `nut(k)` trong <th> -> dat `thanh` ngay tren bang. Cot chu = tick chon nhieu (co o tim, so dong), cot so = khoang Tu - Den.
// Bang phan trang SERVER khong dung hook nay (dung useLocCot + endpoint nhu DonCuaToiTab / PhieuXuatKhoTab).
export interface CotLoc<R> extends CotClient<R> {
  /** Tieu de cot (tieng Viet goc - tu dich qua t()). */
  l: string;
  /** Nhan hien thi cho gia tri trong o loc (vd ma trang thai -> chu co dau). */
  nhan?: (v: string) => string;
}

export function useLocClient<R>(rows: R[], cots: CotLoc<R>[], onDoi?: () => void) {
  const locCot = useLocCot(onDoi);
  const mobile = useIsMobile();
  const dong = useMemo(() => locVaSapXep(rows, cots, locCot.loc, locCot.sapXep, "", () => []), [rows, cots, locCot.loc, locCot.sapXep]);
  const nhan = Object.fromEntries(cots.filter((c) => c.nhan).map((c) => [c.k, c.nhan!]));
  const cfg: LocCotCfg = {
    loc: locCot.loc,
    sapXep: locCot.sapXep,
    setLoc: locCot.setLoc,
    setSapXep: locCot.setSapXep,
    xoaHet: locCot.xoaHet,
    params: {},
    tieuDe: Object.fromEntries(cots.map((c) => [c.k, t(c.l)])),
    giaTriClient: (cot) => giaTriCotClient(rows, cots, locCot.loc, cot),
    kieuSo: cots.filter((c) => c.so).map((c) => c.k),
    nhan,
  };
  const dangLoc = Object.keys(locCot.loc).length > 0 || !!locCot.sapXep;
  /** Nut loc / sap xep dat trong <th> cua cot `k`. */
  const nut = (k: string) => <LocCotButton cfg={cfg} cot={k} />;
  /** Dai chip "cot dang loc ×" + "x / y dòng" - dat ngay tren bang (chi hien khi dang loc). */
  // Dien thoai (v1.607): bang thanh THE / tieu de bi an -> luon hien hang chip moi cot (cuon ngang) de van loc / sap xep duoc.
  const thanh = dangLoc || mobile ? (
    <div className="mb-2 flex items-center gap-2 overflow-x-auto">
      <LocCotBar cfg={cfg} cots={cots.map((c) => c.k)} hienTatCa={mobile} nhan={mobile ? null : undefined} cuonNgang={mobile} />
      <span className="shrink-0 whitespace-nowrap text-xs text-[var(--ink-500)] tabular">
        {t("{a} / {b} dòng", { a: dong.length, b: rows.length })}
      </span>
    </div>
  ) : null;
  return { dong, cfg, nut, thanh, dangLoc, xoaHet: locCot.xoaHet };
}
