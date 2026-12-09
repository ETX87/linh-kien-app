import { LocCotBar, LocCotButton, useLocCot, type LocCotCfg } from "../components/ui/LocCot";
import { t } from "../i18n";
import { useIsMobile } from "../hooks/useMediaQuery";

// LOC + SAP XEP KIEU EXCEL TREN TIEU DE COT cho bang PHAN TRANG SERVER (v1.604, ra soat giao dien C4) - boc useLocCot (LocCot.tsx)
// + cau hinh endpoint "/.../gia-tri-loc" (backend lib/locCot.ts: cf/cs/cd + giaTriCot). Moi bang chi can:
//   const loc = useLocServer("/users/gia-tri-loc", paramsKhac, { email: "Email", ... }, { nhan... }, () => setPage(1));
//   -> gui ...loc.queryParams kem query danh sach, them `filter: loc.nut("email")` vao cot, dat {loc.thanh} tren bang.
export function useLocServer(
  endpoint: string,
  params: Record<string, string | number | undefined>,
  tieuDe: Record<string, string>,
  nhan?: Record<string, (v: string) => string>,
  onDoi?: () => void,
) {
  const locCot = useLocCot(onDoi);
  const mobile = useIsMobile();
  const cfg: LocCotCfg = {
    ...locCot,
    endpoint,
    params,
    tieuDe: Object.fromEntries(Object.entries(tieuDe).map(([k, v]) => [k, t(v)])),
    nhan,
  };
  const dangLoc = Object.keys(locCot.loc).length > 0 || !!locCot.sapXep;
  return {
    cfg,
    queryParams: locCot.queryParams,
    dangLoc,
    xoaHet: locCot.xoaHet,
    /** Nut loc / sap xep dat o `filter` cua cot PaginatedTable (hoac trong <th>). */
    nut: (k: string) => <LocCotButton cfg={cfg} cot={k} />,
    /** Dai chip cot dang loc (chi hien khi dang loc) - dat ngay tren bang. */
    // Dien thoai (v1.607): bang thanh THE -> tieu de cot (noi dat nut loc) bi an -> luon hien hang chip moi cot (cuon ngang) de van loc / sap xep duoc.
    thanh: dangLoc || mobile ? (
      <div className="mb-2 flex items-center gap-2 overflow-x-auto">
        <LocCotBar cfg={cfg} cots={Object.keys(tieuDe)} hienTatCa={mobile} nhan={mobile ? null : undefined} cuonNgang={mobile} />
      </div>
    ) : null,
  };
}
