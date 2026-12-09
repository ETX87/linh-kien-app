import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { DropdownPortal } from "../components/ui/DropdownPortal";
import { t } from "../i18n";
import { createPortal } from "react-dom";
import { GD_MOI } from "./cheDo";
import { useIsMobile } from "../hooks/useMediaQuery";

// O DICH cua khung giao dien moi (v1.604) - noi module "chuyen cho" phan tu cua minh vao khung ma KHONG viet lai:
//  c2   = cot 2 (menu phu)         <- Tabs cap 1 cua trang
//  c2con = o ngay duoi muc dang chon cua cot 2 <- Tabs cap 2 cua trang (v1.608: tab con lom vao trong cot 2, khong con len thanh tren)
//  tab  = thanh tren, sau tieu de  (con giu cho trang tu dat tab rieng)
//  tren = thanh tren, o cong cu    <- <LenTren>: o tim, bo loc, so dong, Cot, Excel (luat "tim / loc o thanh tren")
//  day  = thanh hanh dong day      <- <LenDay>: nut tac dong / xac nhan (luat "tac dong o thanh day")
// Giao dien cu / dien thoai cho mot so o: tra null -> component tu ve tai cho nhu truoc (khong doi chuc nang).
export type KieuDich = "c2" | "c2con" | "tab" | "tren" | "day" | "mota";
const dich: Record<KieuDich, HTMLElement | null> = { c2: null, c2con: null, tab: null, tren: null, day: null, mota: null };
const nghe = new Set<() => void>();
const bao = () => nghe.forEach((f) => f());
const dangKy = (f: () => void) => {
  nghe.add(f);
  return () => nghe.delete(f);
};

/** KhungApple gan ref cua tung o dich. */
export function datDich(k: KieuDich, el: HTMLElement | null) {
  if (dich[k] === el) return;
  dich[k] = el;
  bao();
}
export function useDich(k: KieuDich): HTMLElement | null {
  return useSyncExternalStore(dangKy, () => dich[k], () => null);
}

// ---------- Tabs: cap theo thu tu tren trang ----------
// Tabs nam TRONG vung noi dung (.gdm-scroll), KHONG trong popup / tam truot (.fixed): cai dau tien (thu tu DOM) -> cot 2,
// cai thu 2 -> thanh tren, con lai giu tai cho. Tinh lai moi khi 1 Tabs mount / unmount.
const tabsDangKy = new Set<HTMLElement>();
let capCua = new Map<HTMLElement, number>();
function tinhCap() {
  const ds = [...tabsDangKy].filter((a) => a.isConnected && a.closest(".gdm-scroll") && !a.closest(".fixed"));
  ds.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  capCua = new Map(ds.map((a, i) => [a, i]));
  bao();
}
/** Tra ve: 0 = len cot 2, 1 = len thanh tren, -1 = giu tai cho. */
export function useCapTabs(neo: React.RefObject<HTMLElement>): number {
  const mobile = useIsMobile();
  useLayoutEffect(() => {
    const a = neo.current;
    if (!GD_MOI || mobile || !a) return;
    tabsDangKy.add(a);
    tinhCap();
    return () => {
      tabsDangKy.delete(a);
      tinhCap();
    };
  }, [neo, mobile]);
  const cap = useSyncExternalStore(dangKy, () => (neo.current ? capCua.get(neo.current) ?? -1 : -1), () => -1);
  if (!GD_MOI || mobile) return -1;
  return cap > 1 ? -1 : cap;
}

/** Chi chuyen khi dang o giao dien moi + may tinh (dien thoai giu tai cho, tru `day`). */
function useDichDung(k: KieuDich, caDienThoai = false): HTMLElement | null {
  const mobile = useIsMobile();
  const el = useDich(k);
  if (!GD_MOI || (mobile && !caDienThoai)) return null;
  return el;
}

/** Cong cu TIM / LOC / XEM cua trang -> thanh tren (giao dien moi, may tinh). Giao dien cu: ve tai cho. */
export function LenTren({ children }: { children: ReactNode }) {
  const el = useDichDung("tren");
  return el ? createPortal(<div className="gdm-cc">{children}</div>, el) : <>{children}</>;
}

/** Nut TAC DONG / XAC NHAN cua trang -> thanh hanh dong day co dinh (ca dien thoai). Giao dien cu: ve tai cho.
 *  `moTa` = 1 dong ben trai thanh day; `chinh` = cum chua NUT CHINH cua man (dung cuoi, cac cum khac ha xuong nut phu). */
export function LenDay({ children, moTa, chinh }: { children: ReactNode; moTa?: ReactNode; chinh?: boolean }) {
  const el = useDichDung("day", true);
  if (!el) return <>{children}</>;
  return createPortal(
    <div className={`gdm-dgr${chinh ? " chinh" : ""}`}>
      {moTa && <span className="gdm-dmota">{moTa}</span>}
      {children}
    </div>,
    el,
  );
}

/** Dung trong component: dang o giao dien moi (de doi cach ve nho, vd an tieu de trung voi thanh tren). */
export function useGdMoi(): boolean {
  const mobile = useIsMobile();
  return GD_MOI && !mobile;
}

/** Ref on dinh cho Tabs. */
export function useNeo<T extends HTMLElement>() {
  return useRef<T>(null);
}

/** Theo doi co phan tu con trong o dich hay khong (an / hien thanh day). */
export function useCoNoiDung(el: HTMLElement | null): boolean {
  const [co, setCo] = useState(false);
  useEffect(() => {
    if (!el) return;
    // co it nhat 1 phan tu bam duoc that (cum LenDay co the rong khi vai tro khong co nut nao -> khong hien thanh day trong)
    const kt = () => setCo(!!el.querySelector("button, a[href], input, label"));
    kt();
    const mo = new MutationObserver(kt);
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [el]);
  return co;
}

/** Nut "≡ Bộ lọc (n)" tren thanh tren (mau khung 3T) - bam mo tam chua cac o loc cua trang. Dung khi trang co NHIEU o loc
 *  (dat het len 1 dong thanh tren se tran). Giao dien cu / dien thoai: ve cac o loc TAI CHO nhu truoc. */
export function BoLocTren({ children, soDangLoc = 0, onXoa }: { children: ReactNode; soDangLoc?: number; onXoa?: () => void }) {
  const el = useDichDung("tren");
  if (!el) return <>{children}</>;
  return createPortal(
    <div className="gdm-cc">
      <NutBoLoc soDangLoc={soDangLoc} onXoa={onXoa}>
        {children}
      </NutBoLoc>
    </div>,
    el,
  );
}
function NutBoLoc({ children, soDangLoc, onXoa }: { children: ReactNode; soDangLoc: number; onXoa?: () => void }) {
  const [mo, setMo] = useState(false);
  const neo = useRef<HTMLButtonElement>(null);
  const tam = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!mo) return;
    const dong = (e: MouseEvent) => {
      const d = e.target as Node;
      if (neo.current?.contains(d) || tam.current?.contains(d)) return;
      setMo(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMo(false);
    document.addEventListener("mousedown", dong);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", dong);
      document.removeEventListener("keydown", esc);
    };
  }, [mo]);
  return (
    <>
      <button ref={neo} type="button" className={`gdm-boloc${soDangLoc > 0 ? " on" : ""}`} aria-expanded={mo} onClick={() => setMo((v) => !v)}>
        ≡ {t("Bộ lọc")}
        {soDangLoc > 0 && <span className="n">{soDangLoc}</span>}
      </button>
      {soDangLoc > 0 && onXoa && (
        <button type="button" className="gdm-boloc-x" title={t("Xóa bộ lọc")} aria-label={t("Xóa bộ lọc")} onClick={onXoa}>
          ×
        </button>
      )}
      <DropdownPortal anchorRef={neo} contentRef={tam} open={mo} matchWidth={false} minWidth={440} maxHeight={560} className="gdm-boloc-tam">
        <div className="gdm-boloc-dau">
          <b>{t("Bộ lọc")}</b>
          <button type="button" className="gdm-icb" onClick={() => setMo(false)} aria-label={t("Đóng")}>
            ×
          </button>
        </div>
        <div className="gdm-boloc-than">{children}</div>
      </DropdownPortal>
    </>
  );
}

/** Khung THAO TAC HANG LOAT (khi tick chon dong): giao dien moi -> thanh day co dinh (luat khung 3T "tick -> thanh viec doi thao tac");
 *  giao dien cu -> khoi div cu voi className cu (khong doi). */
export function KhungHangLoat({ className, children }: { className: string; children: ReactNode }) {
  if (GD_MOI) return <LenDay chinh>{children}</LenDay>;
  return <div className={className}>{children}</div>;
}

/** Khoi MENU PHU cua trang (vd danh sach trang thai co so dem cua Thieu hang) -> cot 2 (giao dien moi, may tinh). Giao dien cu: tai cho. */
export function LenCot2({ children }: { children: ReactNode }) {
  const el = useDichDung("c2");
  return el ? createPortal(<div className="gdm-c2khoi">{children}</div>, el) : <>{children}</>;
}

/** DONG MO TA / GIAI THICH dau trang (v1.611, ra soat muc 12-E): giao dien moi + may tinh -> nut "ⓘ" ngay sau tieu de tren thanh tren,
 *  bam / re chuot xem noi dung (khong chiem 1-3 dong tren bang, moi man cung 1 kieu). Giao dien cu / dien thoai: ve tai cho nhu truoc (`className`). */
export function MoTa({ children, className }: { children: ReactNode; className?: string }) {
  const el = useDichDung("mota");
  if (!el) return <div className={className}>{children}</div>;
  return createPortal(<NutMoTa>{children}</NutMoTa>, el);
}
function NutMoTa({ children }: { children: ReactNode }) {
  const [mo, setMo] = useState(false);
  const neo = useRef<HTMLButtonElement>(null);
  const tam = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!mo) return;
    const dong = (e: MouseEvent) => {
      const d = e.target as Node;
      if (neo.current?.contains(d) || tam.current?.contains(d)) return;
      setMo(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMo(false);
    document.addEventListener("mousedown", dong);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", dong);
      document.removeEventListener("keydown", esc);
    };
  }, [mo]);
  return (
    <>
      <button ref={neo} type="button" className={`gdm-mota${mo ? " on" : ""}`} aria-expanded={mo} title={t("Giải thích màn này")} aria-label={t("Giải thích màn này")} onClick={() => setMo((v) => !v)}>
        i
      </button>
      <DropdownPortal anchorRef={neo} contentRef={tam} open={mo} matchWidth={false} minWidth={360} maxHeight={420} className="gdm-mota-tam">
        <div className="gdm-mota-than">{children}</div>
      </DropdownPortal>
    </>
  );
}
