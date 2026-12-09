import { createPortal } from "react-dom";
import { tn } from "../../i18n";
import { useCapTabs, useDich, useNeo } from "../../gd/oDich";
export interface TabItem {
  key: string;
  label: string;
  count?: number;
}

export function Tabs({ tabs, active, onChange }: { tabs: TabItem[]; active: string; onChange: (key: string) => void }) {
  // Giao dien moi (v1.604, gd/oDich.tsx): Tabs CAP 1 cua trang -> cot 2 (menu phu), CAP 2 -> thanh tren (tab chu gach duoi).
  // Moc (span rong) luon nam tai cho de biet thu tu tren trang; giao dien cu / dien thoai / trong popup: ve tai cho nhu truoc.
  const neo = useNeo<HTMLSpanElement>();
  const cap = useCapTabs(neo);
  const c2 = useDich("c2");
  const tren = useDich("tab");
  const dich = cap === 0 ? c2 : cap === 1 ? tren : null;
  const so = (n?: number) => (n ? (n > 99 ? "99+" : n) : null);
  let chuyen: JSX.Element | null = null;
  if (dich && cap === 0) {
    chuyen = createPortal(
          <div className="gdm-c2ds" role="tablist">
            {tabs.map((tab) => (
              <button key={tab.key} type="button" role="tab" aria-selected={active === tab.key} onClick={() => onChange(tab.key)} className={`gdm-c2it${active === tab.key ? " on" : ""}`}>
                <span className="l">{tn(tab.label)}</span>
                {so(tab.count) != null && <span className="n">{so(tab.count)}</span>}
              </button>
            ))}
          </div>,
          dich,
        );
  } else if (dich && cap === 1) {
    chuyen = createPortal(
          <div className="gdm-tabs" role="tablist">
            {tabs.map((tab) => (
              <button key={tab.key} type="button" role="tab" aria-selected={active === tab.key} onClick={() => onChange(tab.key)} className={active === tab.key ? "on" : ""}>
                {tn(tab.label)}
                {so(tab.count) != null && <span className="c">{so(tab.count)}</span>}
              </button>
            ))}
          </div>,
          dich,
        );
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
