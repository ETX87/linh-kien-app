import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { NAV_GROUPS, MODULE_TITLES, navCount, buocTraHangCuaToi, type NavCounts, type NavItem } from "../layout/navConfig";
import { Icon } from "../components/ui/Icon";
import { TopBarActions } from "../layout/TopBarActions";
import { InstallAppButton } from "../layout/InstallAppButton";
import { api } from "../api/client";
import { pushOverlayClose } from "../lib/overlayStack";
import { APP_VERSION } from "../version";
import type { AppUser } from "../auth/AuthContext";
import type { ViewAsRole } from "../auth/viewAsRoles";
import { t, ChonNgonNgu } from "../i18n";
import { doiCheDoGd } from "./cheDo";
import { datDich, useCoNoiDung, useDich } from "./oDich";
import { batMaCopy } from "./maCopy";

// Ref o dich ON DINH (ham cap module) - ref inline doi moi lan render se goi null/el lien tuc.
const refC2 = (el: HTMLDivElement | null) => datDich("c2", el);
const refTab = (el: HTMLDivElement | null) => datDich("tab", el);
const refTren = (el: HTMLDivElement | null) => datDich("tren", el);
const refDay = (el: HTMLDivElement | null) => datDich("day", el);

// KHUNG GIAO DIEN MOI - phong cach Apple + bo cuc 3 cot (skill giao-dien-apple / khung-giao-dien-3t), demo 2026-12-08 v1.603.
// CHI thay KHUNG (menu, thanh tren, dien thoai) - noi dung moi man van la DUNG module cu (App.tsx truyen children), nen
// moi chuc nang / quyen / so dem / link sau giu nguyen. Diem noi giu y het Sidebar.tsx + TopBar.tsx cu:
//  - so tren menu: cung queryKey "notifications-count" + "dat-mua-lk-don-hang-status-counts/tra_hang" (navCount)
//  - menu giai doan: 3 o "slot" (don / pxk / tra) de DatMuaLinhKienModule portal vao (cot 2)
//  - headerExtra: o tren thanh tren de module portal nut "Cần làm", luong quy trinh, thanh loc don
// Cot 1 = mau thuong hieu cua app (gradient xanh icon app #2466E4 -> #1285E7), icon = bo Icon dang dung, logo /icon-192.png.

type IconCmp = (p: { size?: number; className?: string }) => JSX.Element;
const layIcon = (k: string) => (Icon as Record<string, IconCmp | undefined>)[k];
const so = (v: number) => (v > 99 ? "99+" : String(v));
// Nhan ngan duoi icon cot 1 (10.5px) - ten day du nam o title + cot 2 + thanh tren.
const NHAN_NGAN: Record<string, string> = {
  "trang-chu": "Trang chủ",
  "thieu-lk": "Thiếu hàng",
  "tra-hang": "Hàng trả",
  "dat-mua-lk": "Đơn hàng",
  "phieu-xuat": "Phiếu xuất",
  "danh-muc-lk": "Bảng giá",
  "ton-kho-ktv": "Công nợ",
  "danh-sach-ktv": "KTV",
  "quy-chuyen-tien": "Quỹ",
  "bao-cao-toc-do": "Tốc độ",
  "bc-kpis-thang": "KPIs",
  "vi-pham": "Vi phạm",
  "luong-he-thong": "Luồng",
  settings: "Cài đặt",
  users: "Người dùng",
};
// Muc co menu giai doan (cot 2) -> slot ma DatMuaLinhKienModule portal vao. trang-chu / thieu-lk dung section "don-dat-hang"
// (menu cu nam duoi muc "Đơn hàng" va VAN hien khi dang o 2 muc nay) -> cung slot "don".
const SLOT_CUA: Record<string, "don" | "pxk" | "tra" | undefined> = {
  "trang-chu": "don",
  "thieu-lk": "don",
  "dat-mua-lk": "don",
  "phieu-xuat": "pxk",
  "tra-hang": "tra",
};
const TEN_SLOT = { don: "Đơn hàng", pxk: "Phiếu xuất", tra: "Hàng trả" } as const;

export interface KhungAppleProps {
  active: string;
  chonMuc: (key: string) => void;
  allowedModules: string[];
  isMobile: boolean;
  role: string;
  user: AppUser;
  realIsAdmin: boolean;
  viewAsRole: ViewAsRole | null;
  bannerTren: ReactNode;
  notificationBell: ReactNode;
  onOpenCommandPalette: () => void;
  mobilePreviewOpen: boolean;
  onToggleMobilePreview: () => void;
  setHeaderExtraEl: (el: HTMLDivElement | null) => void;
  stageMenuSlotRefs: Record<"don" | "pxk" | "tra", (el: HTMLDivElement | null) => void>;
  children: ReactNode;
}

function useSoMenu(user: AppUser, allowedModules: string[], isMobile: boolean) {
  const { data: counts } = useQuery({
    queryKey: ["notifications-count"],
    queryFn: () => api.get<NavCounts>("/notifications/count"),
    refetchInterval: 5 * 60_000,
  });
  const coHangTra = !isMobile && allowedModules.includes("tra-hang");
  const { data: traHangCounts } = useQuery({
    queryKey: ["dat-mua-lk-don-hang-status-counts", "tra_hang"],
    queryFn: () => api.get<{ counts: Record<string, number> }>("/dat-mua-lk/don-hang-status-counts?loai_don=tra_hang"),
    enabled: coHangTra,
    refetchInterval: 5 * 60_000,
  });
  const tc = traHangCounts?.counts ?? {};
  const countsDu: NavCounts | undefined = counts ? { ...counts, hangTra: [...buocTraHangCuaToi(user)].reduce((n, b) => n + (tc[b] ?? 0), 0) } : undefined;
  return (it: NavItem) => navCount(it.countKey, countsDu, coHangTra);
}

export function KhungApple(p: KhungAppleProps) {
  const { active, chonMuc, allowedModules, isMobile } = p;
  const soCua = useSoMenu(p.user, allowedModules, isMobile);
  const nhom = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => (i.href || allowedModules.includes(i.key)) && !(i.desktopOnly && isMobile)) })).filter((g) => g.items.length);
  const tieuDe = MODULE_TITLES[active] ? t(MODULE_TITLES[active]) : active;
  // Don hang / Phieu xuat / Hang tra: tieu de do module tu ve (nut "Cần làm" + luong) qua headerExtra - giong ban cu.
  const moduleTuVeTieuDe = active === "dat-mua-lk" || active === "phieu-xuat" || active === "tra-hang";
  const slot = SLOT_CUA[active];
  const [c2An, setC2An] = useState(() => localStorage.getItem("gd_c2_an") === "1");
  const doiC2 = () => setC2An((v) => (localStorage.setItem("gd_c2_an", v ? "0" : "1"), !v));
  const [luoiMo, setLuoiMo] = useState(false);
  useEffect(() => {
    if (!luoiMo) return;
    return pushOverlayClose(() => setLuoiMo(false));
  }, [luoiMo]);
  useEffect(() => setLuoiMo(false), [active]);
  useEffect(() => batMaCopy(), []);
  const oDay = useDich("day");
  const coDay = useCoNoiDung(oDay);

  const mucNav = (it: NavItem) => {
    const Ic = layIcon(it.icon as string);
    const v = soCua(it);
    const on = active === it.key;
    const inner = (
      <>
        {Ic ? <Ic size={20} /> : <span className="gdm-emo">{it.icon}</span>}
        <span className="gdm-nl">{t(NHAN_NGAN[it.key] ?? it.label)}</span>
        {v > 0 && <span className="gdm-bd">{so(v)}</span>}
      </>
    );
    return it.href ? (
      <a key={it.key} href={it.href} title={t(it.label)}>
        {inner}
      </a>
    ) : (
      <button key={it.key} type="button" className={on ? "on" : ""} title={t(it.label)} aria-current={on ? "page" : undefined} onClick={() => chonMuc(it.key)}>
        {inner}
      </button>
    );
  };

  // ---------------- DIEN THOAI ----------------
  if (isMobile) {
    const tong = nhom.flatMap((g) => g.items).reduce((n, it) => n + soCua(it), 0);
    return (
      <div className="gdm-m">
        {p.bannerTren}
        <div className="gdm-mbar">
          <img className="gdm-logo" src="/icon-192.png" alt={t("Đặt hàng linh kiện")} />
          <b className="gdm-mt">{tieuDe}</b>
          <div className="gdm-mbell">{p.notificationBell}</div>
          <button type="button" className="gdm-ib" aria-label={t("Chuyển mục")} onClick={() => setLuoiMo(true)}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="4" y="4" width="6" height="6" rx="1.5" />
              <rect x="14" y="4" width="6" height="6" rx="1.5" />
              <rect x="4" y="14" width="6" height="6" rx="1.5" />
              <rect x="14" y="14" width="6" height="6" rx="1.5" />
            </svg>
            {tong > 0 && <span className="gdm-bd">{so(tong)}</span>}
          </button>
        </div>
        <main className="gdm-mmain">
          <div className="gdm-mhead">
            <div ref={p.setHeaderExtraEl} className="flex flex-1 items-center gap-2 flex-wrap min-w-0" />
          </div>
          {p.children}
        </main>
        <div className={`gdm-dock m${coDay ? " co" : ""}`} role="region" aria-label={t("Thao tác")}>
          <div ref={refDay} className="gdm-dact" />
        </div>
        <div className={`gdm-scrim${luoiMo ? " open" : ""}`} onClick={() => setLuoiMo(false)} />
        <div className={`gdm-sheet${luoiMo ? " open" : ""}`} role="dialog" aria-label={t("Chuyển mục")} aria-hidden={!luoiMo}>
          <div className="gdm-grab" />
          <div className="gdm-sheet-tk">
            <TopBarActions role={p.role} user={p.user} realIsAdmin={p.realIsAdmin} viewAsRole={p.viewAsRole} />
            <ChonNgonNgu />
          </div>
          {nhom.map((g) => (
            <div key={g.label}>
              <h5>{t(g.label)}</h5>
              <div className="gdm-mgrid">
                {g.items.map((it) => {
                  const Ic = layIcon(it.icon as string);
                  const v = soCua(it);
                  return (
                    <button key={it.key} type="button" className={active === it.key ? "on" : ""} onClick={() => chonMuc(it.key)}>
                      <span className="gdm-ic">{Ic ? <Ic size={24} /> : it.icon}</span>
                      <span className="gdm-ml">{t(it.label)}</span>
                      {v > 0 && <span className="gdm-bd">{so(v)}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="gdm-sheet-ft">
            <InstallAppButton onNavigateAway={() => setLuoiMo(false)} />
            <button type="button" className="gdm-lnk" onClick={() => doiCheDoGd(false)}>
              ↩ {t("Về giao diện cũ")}
            </button>
            <div className="gdm-muted">
              {t("Hệ thống nội bộ không chia sẻ dưới mọi hình thức.")} · {t("Phiên bản")} v{APP_VERSION}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- MAY TINH: 3 cot ----------------
  return (
    <div className={`gdm${c2An ? " c2off" : ""}`}>
      <nav className="gdm-nav" aria-label={t("Menu chính")}>
        <img className="gdm-logo" src="/icon-192.png" alt={t("Đặt hàng linh kiện")} title={t("Đặt hàng linh kiện")} />
        {nhom.map((g, gi) => (
          <div key={g.label} className="gdm-ng">
            {gi > 0 && <div className="gdm-sep" />}
            {g.items.map(mucNav)}
          </div>
        ))}
        <div className="gdm-sp" />
        <button type="button" title={t("Tìm kiếm hoặc gõ lệnh...") + " (Ctrl K)"} onClick={p.onOpenCommandPalette}>
          <Icon.search size={20} />
          <span className="gdm-nl">{t("Tìm")}</span>
        </button>
        <div className="gdm-nn">
          <ChonNgonNgu />
        </div>
        <div className="gdm-ver" title={t("Hệ thống nội bộ không chia sẻ dưới mọi hình thức.")}>v{APP_VERSION}</div>
      </nav>

      <aside className="gdm-side" aria-label={t("Menu phụ")}>
        <div className="gdm-shd">
          {/* Don hang / Phieu xuat / Hang tra: ten khu; Trang chu / Thieu hang (dung chung o menu "don") va muc khac: ten trang */}
          <b>{t(slot && (active === "dat-mua-lk" || active === "phieu-xuat" || active === "tra-hang") ? TEN_SLOT[slot] : tieuDe)}</b>
          <button type="button" className="gdm-icb" onClick={doiC2} title={t("Thu gọn cột (rộng chỗ cho bảng)")}>
            «
          </button>
        </div>
        {slot === "don" && <div ref={p.stageMenuSlotRefs.don} className="gdm-slot" />}
        {slot === "pxk" && <div ref={p.stageMenuSlotRefs.pxk} className="gdm-slot" />}
        {slot === "tra" && <div ref={p.stageMenuSlotRefs.tra} className="gdm-slot" />}
        {/* Tabs cap 1 cua trang (components/ui/Tabs) tu chuyen vao day - gd/oDich.tsx */}
        <div ref={refC2} className="gdm-slot gdm-c2tab" />
        <div className="gdm-sft">
          {t("Hệ thống nội bộ không chia sẻ dưới mọi hình thức.")}
          <br />
          {t("Phiên bản")} v{APP_VERSION} ·{" "}
          <button type="button" className="gdm-lnk" onClick={() => doiCheDoGd(false)}>
            {t("Về giao diện cũ")}
          </button>
        </div>
      </aside>

      <main className="gdm-main">
        {p.bannerTren}
        <header className="gdm-top">
          {c2An && (
            <button type="button" className="gdm-icb" onClick={doiC2} title={t("Mở cột menu")}>
              »
            </button>
          )}
          {!moduleTuVeTieuDe && <h1 className="gdm-ttl">{tieuDe}</h1>}
          {/* Tabs cap 2 (tab chu gach duoi) + headerExtra cua module Dat mua + o cong cu tim / loc (LenTren) - CUNG 1 dong */}
          <div ref={refTab} className="gdm-tabwrap" />
          <div ref={p.setHeaderExtraEl} className="gdm-hx" />
          <div ref={refTren} className="gdm-tbcc" />
          <button type="button" className="gdm-srch" onClick={p.onOpenCommandPalette} title="Ctrl K">
            <Icon.search size={15} />
            <span>{t("Tìm kiếm hoặc gõ lệnh...")}</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div className="gdm-act">
            {p.notificationBell}
            <TopBarActions
              role={p.role}
              user={p.user}
              realIsAdmin={p.realIsAdmin}
              viewAsRole={p.viewAsRole}
              mobilePreviewOpen={p.mobilePreviewOpen}
              onToggleMobilePreview={p.onToggleMobilePreview}
              dropdownAlign="right"
            />
          </div>
        </header>
        <div className={`gdm-scroll${coDay ? " codock" : ""}`}>{p.children}</div>
        {/* Thanh hanh dong day CO DINH (flex con cuoi cot 3, khong cuon theo noi dung): nut tac dong / xac nhan cua trang (LenDay) */}
        <div className={`gdm-dock${coDay ? " co" : ""}`} role="region" aria-label={t("Thao tác")}>
          <div className="gdm-dinfo">
            <span className="gdm-step">{tieuDe}</span>
          </div>
          <div ref={refDay} className="gdm-dact" />
        </div>
      </main>
    </div>
  );
}
