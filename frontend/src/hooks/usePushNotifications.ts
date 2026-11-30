import { useEffect, useState } from "react";
import { api } from "../api/client";

// Bat/tat Web Push tren THIET BI NAY (phan hoi 2026-08-26: "Khi có tin nhắn thông báo mới => đẩy
// thông báo lập tức... nếu dùng điện thoại thì đẩy qua hệ thống thông báo, web thì đẩy 1 thông báo
// popup") - CHI 1 co che (Web Push API chuan qua Service Worker, xem public/sw.js), trinh duyet/OS
// tu quyet dinh hien nhu he thong thong bao (mobile) hay popup goc man hinh (desktop). LUU Y: Safari
// tren iOS CHI ho tro Push khi app da duoc "Cài đặt vào màn hình chính" (khong hoat dong tren tab
// Safari thuong) - "supported" duoi day tu dong false trong truong hop do, nut bat se an di thay vi
// hien loi kho hieu.
//
// 2026-11-30 (doi khoa VAPID): moi lan mo app tu KIEM KHOA - dang ky tren may gan voi khoa cong khai
// nao thi so voi khoa server dang dung. Khac khoa (he thong vua doi khoa) -> tu huy dang ky cu + dang
// ky lai bang khoa moi (da co quyen thi khong hoi lai nguoi dung). Khong tu sua duoc (quyen bi thu
// hoi / chan, dang ky loi) -> canBatLai = true de components/BatLaiThongBao.tsx bao nguoi dung bat lai.
// Co "can bat lai" luu localStorage de mo lai app van con bao cho toi khi bat lai / tu tat.
const SUPPORTED = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
const API = "/push";
const CO_CAN_BAT_LAI = "push_can_bat_lai";
const KENH = "push-trang-thai";

function urlBase64ToUint8Array(base64Url: string): Uint8Array {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

const coQuyen = () => typeof Notification !== "undefined" && Notification.permission === "granted";
const biChan = () => typeof Notification !== "undefined" && Notification.permission === "denied";

function ganCo(can: boolean) {
  try {
    if (can) localStorage.setItem(CO_CAN_BAT_LAI, "1");
    else localStorage.removeItem(CO_CAN_BAT_LAI);
  } catch {
    /* che do an danh / chan storage - bo qua */
  }
}
function docCo(): boolean {
  try {
    return localStorage.getItem(CO_CAN_BAT_LAI) === "1";
  } catch {
    return false;
  }
}

/** true = cung khoa, false = KHAC khoa, null = trinh duyet khong cho biet (coi nhu dung). */
function cungKhoa(sub: PushSubscription, key: Uint8Array): boolean | null {
  const k = sub.options?.applicationServerKey;
  if (!k) return null;
  const a = new Uint8Array(k);
  return a.length === key.length && a.every((b, i) => b === key[i]);
}

async function layKhoa(): Promise<Uint8Array> {
  const { publicKey } = await api.get<{ publicKey: string }>(`${API}/vapid-public-key`);
  if (!publicKey) throw new Error("Hệ thống chưa cấu hình khoá thông báo.");
  return urlBase64ToUint8Array(publicKey);
}

async function huyDangKy(sub: PushSubscription) {
  await api.post(`${API}/unsubscribe`, { endpoint: sub.endpoint }).catch(() => undefined);
  await sub.unsubscribe().catch(() => false);
}

async function luuDangKy(sub: PushSubscription) {
  const json = sub.toJSON();
  await api.post(`${API}/subscribe`, { endpoint: json.endpoint, keys: json.keys });
}

async function dangKyMoi(reg: ServiceWorkerRegistration, key: Uint8Array) {
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key as BufferSource });
  await luuDangKy(sub);
}

interface TrangThai {
  subscribed: boolean;
  canBatLai: boolean;
}

// 1 lan kiem cho ca trang (nhieu component cung dung hook -> khong dang ky lai chong cheo).
let kiemTra: Promise<TrangThai> | null = null;
function phat(tt: TrangThai) {
  kiemTra = Promise.resolve(tt);
  window.dispatchEvent(new CustomEvent<TrangThai>(KENH, { detail: tt }));
}

async function kiemTraKhoa(reg: ServiceWorkerRegistration): Promise<TrangThai> {
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return { subscribed: false, canBatLai: docCo() };
  if (!coQuyen()) {
    ganCo(true);
    return { subscribed: false, canBatLai: true };
  }
  let key: Uint8Array;
  try {
    key = await layKhoa();
  } catch {
    return { subscribed: true, canBatLai: false }; // mat mang / chua dang nhap - lan sau kiem lai
  }
  if (cungKhoa(sub, key) !== false) {
    ganCo(false);
    return { subscribed: true, canBatLai: false };
  }
  // Khoa da doi: dang ky cu khong con nhan duoc thong bao -> tu dang ky lai.
  await huyDangKy(sub);
  try {
    await dangKyMoi(reg, key);
    ganCo(false);
    return { subscribed: true, canBatLai: false };
  } catch {
    ganCo(true);
    return { subscribed: false, canBatLai: true };
  }
}

export function usePushNotifications() {
  const [subscribed, setSubscribed] = useState(false);
  const [canBatLai, setCanBatLai] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!SUPPORTED) {
      setChecked(true);
      return;
    }
    let song = true;
    const nghe = (e: Event) => {
      const tt = (e as CustomEvent<TrangThai>).detail;
      setSubscribed(tt.subscribed);
      setCanBatLai(tt.canBatLai);
    };
    window.addEventListener(KENH, nghe);
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => (kiemTra ??= kiemTraKhoa(reg)))
      .then((tt) => {
        if (!song) return;
        setSubscribed(tt.subscribed);
        setCanBatLai(tt.canBatLai);
      })
      .catch(() => song && setSubscribed(false))
      .finally(() => song && setChecked(true));
    return () => {
      song = false;
      window.removeEventListener(KENH, nghe);
    };
  }, []);

  async function subscribe() {
    if (!SUPPORTED || busy) return;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      // FIX (audit "check bug tinh nang push" 2026-08-27): truoc day return im lang khi nguoi dung tu
      // choi quyen thong bao - nut van hien "Bật thông báo đẩy" nhu chua bam gi, khong giai thich vi
      // sao khong co gi xay ra. Nem loi de noi goi (NotificationBell.tsx) bat duoc va bao qua toast.
      if (permission !== "granted") throw new Error("Bạn chưa cấp quyền thông báo cho trình duyệt/thiết bị này.");
      const reg = await navigator.serviceWorker.ready;
      const key = await layKhoa();
      let sub = await reg.pushManager.getSubscription();
      // Dang ky cu gan khoa cu -> phai huy truoc, khong thi trinh duyet tu choi dang ky khoa moi.
      if (sub && cungKhoa(sub, key) === false) {
        await huyDangKy(sub);
        sub = null;
      }
      if (sub) await luuDangKy(sub);
      else await dangKyMoi(reg, key);
      ganCo(false);
      phat({ subscribed: true, canBatLai: false });
    } finally {
      setBusy(false);
    }
  }

  async function unsubscribe() {
    if (!SUPPORTED || busy) return;
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await api.post(`${API}/unsubscribe`, { endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      ganCo(false);
      phat({ subscribed: false, canBatLai: false });
    } finally {
      setBusy(false);
    }
  }

  return { supported: SUPPORTED, checked, subscribed, busy, canBatLai, biChan: biChan(), subscribe, unsubscribe };
}
