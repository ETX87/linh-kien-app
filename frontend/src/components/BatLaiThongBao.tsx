import { useState, type CSSProperties } from "react";
import { usePushNotifications } from "../hooks/usePushNotifications";

// 2026-11-30: the bao "thong bao day tren may nay da ngung" - hien khi hook tu kiem khoa thay dang ky
// tren may khong con dung (he thong doi khoa VAPID ma may khong tu dang ky lai duoc, hoac quyen thong
// bao bi thu hoi / chan). Gan 1 lan o khung app sau dang nhap -> viec kiem khoa chay ngay khi mo app.
// "Để sau" chi an trong phien hien tai (sessionStorage), mo app lan sau van nhac.
const AN = "push_bat_lai_an";

const the: CSSProperties = {
  position: "fixed",
  left: 12,
  right: 12,
  bottom: "calc(16px + env(safe-area-inset-bottom))",
  margin: "0 auto",
  maxWidth: 460,
  zIndex: 9999,
  display: "flex",
  gap: 12,
  padding: 16,
  borderRadius: 20,
  background: "rgba(255,255,255,.94)",
  backdropFilter: "saturate(180%) blur(20px)",
  WebkitBackdropFilter: "saturate(180%) blur(20px)",
  boxShadow: "0 2px 6px rgba(0,0,0,.05), 0 18px 44px rgba(0,0,0,.14)",
  color: "#1d1d1f",
  fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", Roboto, sans-serif',
  fontSize: 14,
  lineHeight: 1.47,
  textAlign: "left",
};
const icon: CSSProperties = {
  flex: "0 0 40px",
  height: 40,
  borderRadius: 11,
  display: "grid",
  placeItems: "center",
  fontSize: 20,
  background: "linear-gradient(180deg,#ffb340,#ff9500)",
  boxShadow: "0 4px 12px rgba(255,149,0,.28)",
};
const nut: CSSProperties = {
  border: 0,
  borderRadius: 980,
  minHeight: 40,
  padding: "0 18px",
  fontSize: 14,
  fontWeight: 500,
  cursor: "pointer",
  fontFamily: "inherit",
};

export function BatLaiThongBao() {
  const push = usePushNotifications();
  const [an, setAn] = useState(() => {
    try {
      return sessionStorage.getItem(AN) === "1";
    } catch {
      return false;
    }
  });
  const [loi, setLoi] = useState("");
  if (!push.supported || !push.checked || !push.canBatLai || push.subscribed || an) return null;

  const deSau = () => {
    try {
      sessionStorage.setItem(AN, "1");
    } catch {
      /* bo qua */
    }
    setAn(true);
  };
  const batLai = () =>
    push
      .subscribe()
      .then(() => setLoi(""))
      .catch((e) => setLoi(e instanceof Error ? e.message : String(e)));

  return (
    <div role="alertdialog" aria-live="polite" aria-label="Thông báo đẩy đã ngừng" style={the}>
      <div style={icon} aria-hidden>
        🔔
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontWeight: 650, fontSize: 15.5, letterSpacing: "-.02em" }}>Thông báo trên máy này đã ngừng</div>
        <div style={{ color: "#515154", marginTop: 2 }}>
          {push.biChan
            ? "Trình duyệt đang chặn thông báo của app. Bấm biểu tượng ổ khoá cạnh địa chỉ trang → Thông báo → Cho phép, rồi bấm Bật lại."
            : "Khoá bảo mật thông báo của hệ thống đã thay đổi, máy này cần bật lại để tiếp tục nhận thông báo khi có việc mới."}
        </div>
        {loi && (
          <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 12, background: "#ffe7e5", color: "#d70015", fontSize: 13 }}>{loi}</div>
        )}
        <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <button type="button" style={{ ...nut, background: "#0071e3", color: "#fff" }} disabled={push.busy} onClick={batLai}>
            {push.busy ? "Đang bật…" : "Bật lại thông báo"}
          </button>
          <button type="button" style={{ ...nut, background: "rgba(0,0,0,.05)", color: "#1d1d1f" }} onClick={deSau}>
            Để sau
          </button>
        </div>
      </div>
    </div>
  );
}
