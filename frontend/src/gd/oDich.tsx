import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GD_MOI } from "./cheDo";
import { useIsMobile } from "../hooks/useMediaQuery";

// O DICH cua khung giao dien moi (v1.604) - noi module "chuyen cho" phan tu cua minh vao khung ma KHONG viet lai:
//  c2   = cot 2 (menu phu)         <- Tabs cap 1 cua trang
//  tab  = thanh tren, sau tieu de  <- Tabs cap 2 cua trang (tab chu gach duoi)
//  tren = thanh tren, o cong cu    <- <LenTren>: o tim, bo loc, so dong, Cot, Excel (luat "tim / loc o thanh tren")
//  day  = thanh hanh dong day      <- <LenDay>: nut tac dong / xac nhan (luat "tac dong o thanh day")
// Giao dien cu / dien thoai cho mot so o: tra null -> component tu ve tai cho nhu truoc (khong doi chuc nang).
export type KieuDich = "c2" | "tab" | "tren" | "day";
const dich: Record<KieuDich, HTMLElement | null> = { c2: null, tab: null, tren: null, day: null };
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
    const kt = () => setCo(el.childElementCount > 0);
    kt();
    const mo = new MutationObserver(kt);
    mo.observe(el, { childList: true });
    return () => mo.disconnect();
  }, [el]);
  return co;
}
