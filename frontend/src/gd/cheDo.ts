// Che do "Giao dien moi phong cach Apple" (demo 2026-12-08, v1.603).
// Bat/tat bang link: ?gd=moi (bat, nho tren may) · ?gd=cu (tat). Mac dinh = giao dien cu cho toi khi duyet.
// Ap dung chinh thuc sau khi duyet: doi MAC_DINH = true (1 dong) - moi module dung lai nguyen ven, chi doi khung + mau.
const KHOA = "gd_moi";
const MAC_DINH = false;

export function docCheDoGd(): boolean {
  try {
    const u = new URL(window.location.href);
    const q = u.searchParams.get("gd");
    if (q === "moi" || q === "cu") {
      localStorage.setItem(KHOA, q === "moi" ? "1" : "0");
      u.searchParams.delete("gd");
      window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
    }
    const luu = localStorage.getItem(KHOA);
    return luu == null ? MAC_DINH : luu === "1";
  } catch {
    return MAC_DINH;
  }
}

export const GD_MOI = docCheDoGd();
if (GD_MOI) document.documentElement.classList.add("gd-moi");

export function doiCheDoGd(moi: boolean) {
  localStorage.setItem(KHOA, moi ? "1" : "0");
  window.location.reload();
}
