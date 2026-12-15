import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./auth/AuthContext";
import { ToastProvider } from "./components/ui/Toast";
import { App } from "./App";
import { ErrorBoundary, taiLaiDeLayBanMoi } from "./components/ui/ErrorBoundary";
import { BanMoiBanner } from "./components/ui/BanMoiBanner";
import { CuaSoThongTin } from "./components/CuaSoThongTin";
import { capturePxkDeepLinkFromUrl } from "./lib/pxkDeepLink";
import "./styles/tokens.css";
// Giao dien moi phong cach Apple (demo, ?gd=moi) - moi quy tac nam duoi html.gd-moi, khong anh huong giao dien cu.
import "./gd/cheDo";
import "./gd/apple.css";
import "./gd/apple-man.css";
import { batMaCopy } from "./gd/maCopy";
import { HopXacNhanGoc } from "./components/ui/XacNhan";
import { NgonNguGate } from "./i18n";

// Ghi nho link truy cap truc tiep PXK (vd "/PMH-000001/") CANG SOM CANG TOT, truoc ca khi React mount -
// xem giai thich day du trong lib/pxkDeepLink.ts (can bat duoc URL truoc khi nguoi dung dieu huong sang
// Google OAuth neu chua dang nhap, luc do URL goc se mat).
capturePxkDeepLinkFromUrl();

// Vite bao loi preload chunk (file cua ban cu da bi xoa sau deploy) - tai lai trang lay ban moi thay vi de
// import() loi -> man trang (xem components/ui/ErrorBoundary.tsx).
window.addEventListener("vite:preloadError", (e) => {
  if (taiLaiDeLayBanMoi()) e.preventDefault();
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 2 * 60_000 },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <ErrorBoundary>
            <NgonNguGate>
              <App />
              <BanMoiBanner />
              <CuaSoThongTin />
              <HopXacNhanGoc />
            </NgonNguGate>
          </ErrorBoundary>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);

// Nut ⧉ sao chep canh moi ma / ID - chay o CA giao dien cu lan giao dien moi (v1.625, truoc chi giao dien moi).
batMaCopy();
