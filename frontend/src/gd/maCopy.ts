// NUT ⧉ SAO CHEP CANH MOI MA / ID (luat skill giao-dien-apple, chu he thong 08/12/2026 "các vị trí có chứa giá trị ID thêm nút copy bên cạnh").
// Giao dien moi (v1.604): THAY vi sua tung cho ve ma (~100 cho trong 60 file), 1 bo quet nhe gan nut ⧉ ngay sau phan tu "la ma":
//  - chu dung dang ma co tien to: DDH-000123, PMH-000035, PXK-PMH-000021, TLK-…, THB-…, TRA-…, MISA-DT-1, LK-DEMO-002
//  - phan tu co class code-link (link mo don / phieu)
//  - chu don cach (font-mono / IBM Plex Mono) khong khoang trang, khong dau tien te (ma LK, ma KTV, ma MISA)
// Bam ⧉ = chep DUNG ma (khong nhan), doi ✓ 1,2 giay, KHONG mo dong / popup (chan lan click).
// v1.625: chay o CA 2 giao dien (goi 1 lan o main.tsx) - giao dien cu quet trong <main> + popup, bo qua Sidebar / TopBar / BottomTabBar.
const RE_MA = /^[A-Z][A-Z0-9]{1,7}(?:-[A-Z0-9][A-Z0-9._]*)+$/i;
const RE_MONO = /^[A-Za-z0-9][\w.\-()/]{2,39}$/;
const LOAI_TRU = /[đ₫%]|^\d{1,3}(\.\d{3})+$|^\d{1,2}[/:]\d{1,2}/; // tien, phan tram, ngay gio

function laMa(el: HTMLElement): string | null {
  if (el.children.length > 0) return null;
  const t = (el.textContent || "").trim();
  if (t.length < 3 || t.length > 40 || /\s/.test(t) || LOAI_TRU.test(t)) return null;
  if (RE_MA.test(t) && /\d/.test(t)) return t;
  const cls = typeof el.className === "string" ? el.className : "";
  if (cls.includes("code-link")) return t.replace(/^#/, ""); // "#PMH-000040" -> chep "PMH-000040"
  if (cls.includes("font-mono") && RE_MONO.test(t) && /\d/.test(t)) return t;
  // o bang thuoc cot co tieu de "Mã …" / "ID …" / "Serial" / "Số phiếu" (ma KTV, ma MISA, ma LK khong co dau gach)
  if (RE_MONO.test(t) && cotLaMa(el)) return t;
  return null;
}

// "Ten linh kien (MA-LK)" / "LK Karofi (9999000001)": ma nam trong ngoac CUOI chuoi co chu (v1.625).
// Lay phan tu SAU NHAT chua chuoi (con khong chua ma); nut ⧉ dat o DAU phan tu (o bang cat … o cuoi van thay nut).
const RE_NGOAC = /\(([^()\s]{4,40})\)$/;
function maNgoac(el: HTMLElement): string | null {
  const t = (el.textContent || "").replace(/[⧉✓]/g, "").trim();
  const m = RE_NGOAC.exec(t);
  if (!m || t === m[0]) return null;
  const ma = m[1];
  if (!/\d/.test(ma) || LOAI_TRU.test(ma)) return null;
  if (!(RE_MA.test(ma) || RE_MONO.test(ma))) return null;
  for (const c of el.children) if (!(c as HTMLElement).classList.contains("gdm-copy") && (c.textContent || "").includes(m[0])) return null;
  return ma;
}

const RE_COT_MA = /^(mã|id|serial|số phiếu|số pxk|pxk|đơn \/ phiếu)(\s|$)/i;
const cotCache = new WeakMap<HTMLTableRowElement, boolean[]>();
function cotLaMa(el: HTMLElement): boolean {
  const td = el.closest("td") as HTMLTableCellElement | null;
  if (!td) return false;
  const bang = td.closest("table");
  if (!bang) return false;
  // cache theo DONG tieu de (bang dang tai thi chua co tieu de - khong duoc nho ket qua rong)
  const th = bang.querySelector("thead tr:last-child") as HTMLTableRowElement | null;
  if (!th) return false;
  let ds = cotCache.get(th);
  if (!ds || ds.length !== th.children.length) {
    ds = [...th.children].map((h) => RE_COT_MA.test((h.textContent || "").replace(/[⧉▲▼▾⇅]/g, "").trim()));
    cotCache.set(th, ds);
  }
  // o phai nam DUNG cot (td.cellIndex), chi lay phan tu dau tien chua chu trong o
  return !!ds[td.cellIndex];
}

function nutMoi(ma: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "gdm-copy";
  b.title = "Sao chép " + ma;
  b.setAttribute("aria-label", "Sao chép " + ma);
  b.dataset.ma = ma;
  b.textContent = "⧉";
  b.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const xong = () => {
      b.textContent = "✓";
      b.classList.add("ok");
      setTimeout(() => {
        b.textContent = "⧉";
        b.classList.remove("ok");
      }, 1200);
    };
    navigator.clipboard?.writeText(b.dataset.ma || "").then(xong, () => {
      const ta = document.createElement("textarea");
      ta.value = b.dataset.ma || "";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      xong();
    });
  });
  // chan mousedown / pointerdown de hang bang / the khong bat dau keo-chon hay mo chi tiet
  b.addEventListener("mousedown", (e) => e.stopPropagation());
  b.addEventListener("pointerdown", (e) => e.stopPropagation());
  return b;
}

const VUNG = ".gdm-scroll, .gdm-mmain, .gdm-top, main, .fixed, [role=dialog]"; // .fixed = moi popup / tam truot (inset-0 lan inset-y-0)
const BO_QUA = "input, textarea, select, option, .gdm-copy, svg, [contenteditable=true], .gdm-nav, .gdm-side, .gdm-tabs, .gdm-c2ds";

function ganDau(host: HTMLElement, ma: string) {
  const dau = host.firstElementChild as HTMLElement | null;
  if (host.dataset.gdMa === ma && dau?.classList.contains("gdm-copy") && dau.dataset.ma === ma) return;
  host.dataset.gdMa = ma;
  const b = nutMoi(ma);
  b.dataset.kieu = "dau";
  b.style.marginLeft = "0";
  b.style.marginRight = "3px";
  host.insertAdjacentElement("afterbegin", b);
}

function gan(host: HTMLElement, ma: string) {
  if (host.dataset.gdMa === ma) {
    const sau = host.tagName === "TD" ? host.lastElementChild : host.nextElementSibling;
    if (sau && (sau as HTMLElement).classList?.contains("gdm-copy") && (sau as HTMLElement).dataset.ma === ma) return;
  }
  host.dataset.gdMa = ma;
  const b = nutMoi(ma);
  // o bang chi co chu -> nut nam TRONG o; con lai -> ngay sau phan tu
  if (host.tagName === "TD") host.appendChild(b);
  else host.insertAdjacentElement("afterend", b);
}

function quet(goc: ParentNode) {
  // don nut mo coi (phan tu ma ben canh da doi / bi go)
  goc.querySelectorAll<HTMLButtonElement>(".gdm-copy").forEach((b) => {
    if (b.dataset.kieu === "dau") {
      const cha = b.parentElement;
      if (!cha || cha.dataset.gdMa !== b.dataset.ma || maNgoac(cha) !== b.dataset.ma) b.remove();
      return;
    }
    const truoc = b.previousElementSibling as HTMLElement | null;
    const cha = b.parentElement;
    const neo = truoc && truoc.dataset.gdMa ? truoc : cha && cha.tagName === "TD" && cha.dataset.gdMa ? cha : null;
    const chu = neo ? (neo.textContent || "").replace(/[⧉✓]/g, "").trim().replace(/^#/, "") : "";
    if (!neo || chu !== b.dataset.ma) b.remove();
  });
  const ds = goc.querySelectorAll<HTMLElement>("a, span, td, div, b, strong, code, p, button");
  ds.forEach((el) => {
    if (el.closest(BO_QUA) || !el.closest(VUNG)) return;
    const ma = laMa(el);
    if (!ma) {
      const mn = maNgoac(el);
      if (mn && !el.closest("button, a[href]")) ganDau(el, mn);
      return;
    }
    // ma nam trong / la 1 nut bam (mo don, mo phieu): gan ⧉ SAU nut, khong long nut trong nut
    const nut = el.closest("button, a[href]") as HTMLElement | null; // dong / the co role=button = vung bam lon -> gan binh thuong
    if (nut && nut !== el) {
      if ((nut.textContent || "").trim() === ma) gan(nut, ma);
      return;
    }
    gan(el, ma);
  });
}

let hen = 0;
export function batMaCopy(): () => void {
  const chay = () => {
    hen = 0;
    try {
      quet(document.body);
    } catch (e) {
      /* khong de loi quet lam hong trang */
      console.warn("maCopy", e);
    }
  };
  const mo = new MutationObserver((ds) => {
    // bo qua thay doi do chinh bo quet gay ra
    if (ds.every((d) => [...d.addedNodes, ...d.removedNodes].every((n) => n instanceof HTMLElement && n.classList.contains("gdm-copy")))) return;
    if (!hen) hen = window.setTimeout(chay, 250);
  });
  mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  chay();
  return () => {
    mo.disconnect();
    if (hen) clearTimeout(hen);
  };
}
