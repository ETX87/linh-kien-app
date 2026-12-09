import { Fragment } from "react";
import { createPortal } from "react-dom";
import { tn } from "../../i18n";
import { datDich, useCapTabs, useDich, useNeo } from "../../gd/oDich";
export interface TabItem {
  key: string;
  label: string;
  count?: number;
}

// O tab con (cap 2) nam ngay duoi muc dang chon cua cot 2 - ref on dinh (ngoai component) de khong dang ky lai moi lan ve.
const refC2con = (el: HTMLDivElement | null) => datDich("c2con", el);

export function Tabs({ tabs, active, onChange }: { tabs: TabItem[]; active: string; onChange: (key: string) => void }) {
  // Giao dien moi (gd/oDich.tsx): Tabs CAP 1 cua trang -> cot 2 (menu phu); CAP 2 -> cung cot 2, lom vao ngay duoi muc cap 1 dang chon
  // (v1.608 - chu he thong: "chuyen tab top sang menu phu 2"; truoc do len thanh tren). Cot 2 khong do Tabs ve (menu giai doan / LenCot2)
  // -> tab cap 2 xep cuoi cot 2. Moc (span rong) luon nam tai cho de biet thu tu tren trang; giao dien cu / dien thoai / trong popup: ve tai cho.
  const neo = useNeo<HTMLSpanElement>();
  const cap = useCapTabs(neo);
  const c2 = useDich("c2");
  const c2con = useDich("c2con");
  const dich = cap === 0 ? c2 : cap === 1 ? c2con ?? c2 : null;
  const so = (n?: number) => (n ? (n > 99 ? "99+" : n) : null);
  const ds = (con: boolean) =>
    tabs.map((tab) => (
      <Fragment key={tab.key}>
        <button type="button" role="tab" aria-selected={active === tab.key} onClick={() => onChange(tab.key)} className={`gdm-c2it${con ? " con" : ""}${active === tab.key ? " on" : ""}`}>
          <span className="l">{tn(tab.label)}</span>
          {so(tab.count) != null && <span className="n">{so(tab.count)}</span>}
        </button>
        {!con && active === tab.key && <div ref={refC2con} className="gdm-c2con" />}
      </Fragment>
    ));
  let chuyen: JSX.Element | null = null;
  if (dich && cap === 0) {
    chuyen = createPortal(<div className="gdm-c2ds" role="tablist">{ds(false)}</div>, dich);
  } else if (dich && cap === 1) {
    chuyen = createPortal(<div className="gdm-c2ds-con" role="tablist">{ds(true)}</div>, dich);
  }
  // Moc luon la CUNG 1 phan tu (vi tri dau Fragment) - doi qua lai giua "tai cho" va "chuyen" khong mount lai moc.
  return (
    <>
    <span ref={neo} className="gdm-neo" />
    {chuyen ?? (
    // DESIGN_GUIDELINES.md §6.3 (chuyen doi 2026-09-26): filter tab dang PILL - active nen primary chu
    // trang, inactive nen #F1F5F9 chu xam (class .filter-tab trong tokens.css). Thay kieu gach chan +
    // nen nhat cu; van giu tin hieu "dang chon" ro rang ma UX audit 2026-09-08 yeu cau.
    <div className="flex items-center gap-1.5 mb-4 overflow-x-auto pb-0.5">
      {tabs.map((tab) => {
        const isActive = active === tab.key;
        // Chi hien badge khi count > 0 - tab "rong" (0) khong can hien "(0)" gay roi mat, vua giup
        // hang tab gon hon vua lam tab co du lieu THUC SU noi bat (giong bao hieu "co tin nhan moi").
        const hasCount = !!tab.count;
        return (
          <button key={tab.key} onClick={() => onChange(tab.key)} className={`focus-ring filter-tab ${isActive ? "active" : ""}`}>
            {tn(tab.label)}
            {hasCount && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--color-danger)] text-white text-[10px] font-bold leading-none">
                {tab.count! > 99 ? "99+" : tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
    )}
    </>
  );
}
