import { ganEnvToanCuc } from "./lib/envToanCuc";
import { Hono } from "hono";
import type { Env } from "./types";
import authRoutes from "./routes/auth";
import usersRoutes from "./routes/users";
import notificationsRoutes from "./routes/notifications";
import lkSettingsRoutes from "./routes/lkSettings";
import settingsDatMuaRoutes from "./routes/settingsDatMua";
import settingsKtvRoutes from "./routes/settingsKtv";
import ktvTonKhoRoutes from "./routes/ktvTonKho";
import datMuaLinhKienRoutes from "./routes/datMuaLinhKien";
import phieuXuatKhoRoutes from "./routes/phieuXuatKho";
import traHangRoutes from "./routes/traHang";
import quyKtvRoutes from "./routes/quyKtv";
import khachLeRoutes from "./routes/khachLe";
import baoCaoTocDoXuLyRoutes from "./routes/baoCaoTocDoXuLy";
import bcKpiThangRoutes from "./routes/bcKpiThang";
import viPhamRoutes from "./routes/viPham";
import { quetViPham } from "./lib/viPham";
import { dayCongNhiemVu } from "./lib/congNhiemVu";
import { dongBoNgayEo } from "./lib/dongBoNgayEo";
import { layTuDong } from "./lib/tonKho3t";
import pushRoutes from "./routes/push";
import dvbhSyncRoutes from "./routes/dvbhSync";
import gia88SyncRoutes from "./routes/gia88Sync";
import etxNhanSuSyncRoutes from "./routes/etxNhanSuSync";
import partnerApiRoutes from "./routes/partnerApi";
import khovanLookupRoutes from "./routes/khovanLookup";
import suachuaPartnerRoutes from "./routes/suachuaPartner";
import doiTacCongNoRoutes from "./routes/doiTacCongNo";
import partnerKhoRoutes from "./routes/partnerKho";
import thieuHangBhRoutes from "./routes/thieuHangBh";
import nhanThieuRoutes, { tuXacNhanVaNhacPxk } from "./routes/nhanThieu";
import { runDvbhSync } from "./lib/dvbhSyncClient";
import { xetLaiDonChoGsDuyet } from "./lib/tuDongDuyet";
import { huyMoiPhieuTrongCu } from "./lib/pxkTuHuy";
import { xoaThongBaoCu } from "./lib/donThongBao";
import { runGia88SyncWithState } from "./lib/gia88Sync";
import { xuLyGiaDoi } from "./lib/doiGia";
import { runEtxNhanSuSyncWithState } from "./lib/etxNhanSuSync";
import { chanGhiTuSiteKhac, gioiHanTanSuat, headerBaoMatApi } from "./lib/baoVe";
import { layCuaSoThongTin } from "./lib/cuaSoThongTin";
import { xaKhovanOutbox } from "./lib/khovanOutbox";
import { apDungVat10 } from "./lib/vatMacDinh";
import gsXacNhanMayRoutes from "./routes/gsXacNhanMay";

// He doc lap "Dat mua linh kien" - tach tu he DVBH goc (xem CLAUDE.md muc "Nguon goc tach he
// thong"). CO 1 cron job DUY NHAT (them 2026-08-28, xem `scheduled` o duoi) - dong bo danh ba KTV/
// danh muc linh kien sang he DVBH goc dinh ky moi gio (xem lib/dvbhSyncClient.ts), ngoai ra khong co
// snapshot/archive/sync-sheet nao khac nhu he goc - he nay nho, moi bao cao tinh truc tiep hoac qua
// cachedReport() compute-on-miss, khong can luoi an toan rieng.
const app = new Hono<{ Bindings: Env }>();

// Request ID nhe (phan hoi audit AUD-007: loi generic khong the truy vet) - gan 1 id ngau nhien cho
// MOI request, dinh kem vao ca log server (console.error) lan response loi generic, de doi chieu 2
// ben khi nguoi dung bao loi. KHONG dung cho cac response loi da co ma ro nghia rieng (NOT_FOUND,
// FORBIDDEN_ROLE...) - chi bo sung cho nhanh catch-all onError ben duoi.
app.use("*", async (c, next) => {
  c.set("requestId", crypto.randomUUID());
  ganEnvToanCuc(c.env); // lib/envToanCuc.ts (2026-10-27)
  await next();
});

// Lop bao ve chung cho moi API (2026-10-08) - header bao mat, gioi han tan suat, chan request ghi tu site khac. Xem
// lib/baoVe.ts. Dat TRUOC moi router de chan som, truoc moi truy van D1.
app.use("/api/*", headerBaoMatApi);
app.use("/api/*", gioiHanTanSuat);
app.use("/api/*", chanGhiTuSiteKhac);
// 14/12/2026 (khovan Đợt 2, migration 0142): sau mỗi request GHI → xả hàng đợi báo khovan (thiếu hàng TLK / THB, trạng thái phiếu xuất / thùng TRA-)
// chạy nền, không chặn phản hồi. Cron mỗi giờ xả bù (lib/khovanOutbox.ts).
app.use("/api/*", async (c, next) => {
  await next();
  if (c.req.method !== "GET" && c.req.method !== "HEAD" && c.req.method !== "OPTIONS") {
    try { c.executionCtx.waitUntil(xaKhovanOutbox(c.env)); } catch { /* không có ExecutionContext — bỏ qua */ }
  }
});

// Cua so thong tin eOffice (2026-11-24): khong can dang nhap - hien ca o man dang nhap.
app.get("/api/cua-so", async (c) => c.json(await layCuaSoThongTin(c.env.CUA_SO_KHOA)));
app.route("/api/auth", authRoutes);
app.route("/api/users", usersRoutes);
app.route("/api/notifications", notificationsRoutes);
app.route("/api/lk-settings", lkSettingsRoutes);
app.route("/api/settings/ktv-lien-he", settingsKtvRoutes);
app.route("/api/settings/ktv-ton-kho", ktvTonKhoRoutes);
app.route("/api/settings", settingsDatMuaRoutes);
app.route("/api/dat-mua-lk", datMuaLinhKienRoutes);
app.route("/api/phieu-xuat-kho", phieuXuatKhoRoutes);
app.route("/api/tra-hang", traHangRoutes);
app.route("/api/quy-ktv", quyKtvRoutes);
app.route("/api/nhan-thieu", nhanThieuRoutes);
app.route("/api/thieu-hang-bh", thieuHangBhRoutes); // Thieu hang bao hanh tu app suachua (2026-11-04, migration 0106)
// "/api/hoi-dap" + "/api/huong-dan" (Hoi dap KTV <-> Mua hang, migration 0089/0102/0103) DA XOA 2026-11-17 (v1.516, chu he thong: "xóa bỏ luôn
// tính năng hỏi đáp"). Bang hoi_dap*, huong_dan con nguyen du lieu tren D1 - chua xoa.
app.route("/api/khach-le", khachLeRoutes);
app.route("/api/doi-tac-cong-no", doiTacCongNoRoutes); // MUA HÀNG CÔNG NỢ ĐỐI TÁC (2026-10-26, migration 0099)
app.route("/api/bao-cao-toc-do", baoCaoTocDoXuLyRoutes);
app.route("/api/bc-kpi-thang", bcKpiThangRoutes); // BC KPIs tháng (2026-12-03, v1.587) - ban chup theo thang, chi tinh lai khi bam "Tính lại"
app.route("/api/vi-pham", viPhamRoutes);
app.route("/api/gs-xac-nhan-may", gsXacNhanMayRoutes); // GS khu vực xác nhận máy từ kho (15/12/2026, migration 0144) // Qua han SLA / giai trinh / gan the vi pham (2026-11-17, migration 0125)
app.route("/api/push", pushRoutes);
app.route("/api/dvbh-sync", dvbhSyncRoutes);
app.route("/api/gia88-sync", gia88SyncRoutes);
app.route("/api/etx-nhan-su", etxNhanSuSyncRoutes);
app.route("/api/partner", partnerApiRoutes);
// KHONG mount duoi "/api/partner/*" - partnerApiRoutes o tren da co san 1 middleware
// "*" xac thuc rieng (X-API-Key, xem lib/partnerApiAuth.ts) khop CA cac duong dan con
// nay (Hono chay middleware theo pattern, khong quan tam sub-app nao dinh nghia route
// cuoi cung) - phat hien qua smoke test that (401 "MISSING_API_KEY" du dung dung
// "X-Khovan-Key" va key hop le). Dung tien to rieng de tranh dung do.
app.route("/api/khovan-partner/box-lookup", khovanLookupRoutes);
app.route("/api/khovan-partner/kho-action", partnerKhoRoutes);
app.route("/api/suachua-partner", suachuaPartnerRoutes);

app.onError((err, c) => {
  const requestId = c.get("requestId") ?? "unknown";
  console.error(`[${requestId}]`, err);
  return c.json({ error: "INTERNAL_ERROR", requestId }, 500);
});

app.get("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default {
  fetch: app.fetch,
  // Cron Trigger (wrangler.jsonc "triggers.crons": "0 * * * *", moi dau gio) - day danh ba KTV/danh
  // muc linh kien thay doi tu lan dong bo truoc sang he DVBH goc. waitUntil() de Cloudflare khong
  // cat request truoc khi cac lenh goi HTTP (qua CASE_LOOKUP_SERVICE) hoan tat.
  scheduled: async (event: ScheduledEvent, env: Env, ctx: ExecutionContext) => {
    ganEnvToanCuc(env);
    // v1.640: ton kho tu API 3T (lib/tonKho3t.ts) - moi ngay tu 8h, thu lai moi 30 phut den khi co ban nap hom nay thi dung.
    ctx.waitUntil(layTuDong(env, (p) => ctx.waitUntil(p)).then((kq) => { if (kq) console.log("[tonKho3t]", JSON.stringify(kq)); }).catch((err) => console.error("[tonKho3t]", err)));
    // Luot phut 30 CHI de lay ton kho - moi viec ben duoi giu nhip dau gio.
    if (event.cron === "30 * * * *") return;
    // v1.659: 00:00 01/01/2027 doi toan bo VAT linh kien sang 10%, dung 1 lan (lib/vatMacDinh.ts).
    ctx.waitUntil(apDungVat10(env.DB).then((n) => { if (n) console.log("[apDungVat10]", n); }).catch((err) => console.error("[apDungVat10]", err)));
    ctx.waitUntil(runDvbhSync(env, env.DB));
    // Xả bù hàng đợi báo khovan (14/12/2026, lib/khovanOutbox.ts) - mỗi giờ.
    ctx.waitUntil(xaKhovanOutbox(env).then((kq) => { if (kq.xu_ly || kq.con) console.log("[khovanOutbox]", JSON.stringify(kq)); }));
    // Qua han SLA tung buoc -> ghi nhan vi pham + gan the khi het han giai trinh (lib/viPham.ts) - moi gio.
    // v1.554: quet xong -> day anh chup du ca "Cho giai trinh" len App Nhiem vu eOffice (lib/congNhiemVu.ts).
    ctx.waitUntil(quetViPham(env).then(() => dayCongNhiemVu(env)).then(() => undefined).catch((err) => console.error("[quetViPham]", err)));
    // Don "Cho GS duyet" vi vuot tran ma cong no da giam -> tu xet lai (v1.533, lib/tuDongDuyet.ts xetLaiDonChoGsDuyet) - moi gio.
    ctx.waitUntil(xetLaiDonChoGsDuyet(env, env.DB, null, "kiểm tra định kỳ", (p) => ctx.waitUntil(p)).then(() => undefined).catch((err) => console.error("[xetLaiDonChoGsDuyet]", err)));
    // v1.568: ngay du kien tren EO Mua hang -> ghi de len ticket thieu hang THB / TLK dang mo (lib/dongBoNgayEo.ts) - moi gio.
    ctx.waitUntil(dongBoNgayEo(env).then((kq) => console.log("[dongBoNgayEo]", JSON.stringify({ ticket: kq.ticket, khop: kq.khop, sua: kq.sua.length, eo_ve_du: kq.ve_du.length, da_dat: kq.da_dat.length, tra_lai: kq.tra_lai.length }))).catch((err) => console.error("[dongBoNgayEo]", err)));
    // Phieu "Dang tao phieu" trong (khong con don) qua 30 phut -> tu huy (v1.538, lib/pxkTuHuy.ts huyMoiPhieuTrongCu) - moi gio.
    ctx.waitUntil(huyMoiPhieuTrongCu(env.DB).then(() => undefined).catch((err) => console.error("[huyMoiPhieuTrongCu]", err)));
    // TDH-065: phan con lai cua hang doi tinh lai tien khi gia danh muc doi (gio 0h da chay ngay sau dong bo gia88).
    if (new Date(event.scheduledTime).getUTCHours() !== 17) ctx.waitUntil(xuLyGiaDoi(env, env.DB).then((kq) => { if (kq.phieu || kq.con) console.log("[xuLyGiaDoi]", JSON.stringify(kq)); }).catch((err) => console.error("[xuLyGiaDoi]", err)));
    // Them 2026-09-12: PULL bang gia tu doi tac gia88 1 lan/dem luc 0h GIO VN = 17h UTC (xem
    // lib/gia88Sync.ts) - tai dung DUNG cron hang gio co san thay vi them 1 entry cron rieng, chi gate
    // theo gio de tranh chay 24 lan/ngay khong can thiet (doi tac chi khuyen nghi "moi ngay/moi ca").
    if (new Date(event.scheduledTime).getUTCHours() === 17) {
      ctx.waitUntil(runGia88SyncWithState(env, env.DB));
      // Don so dem anh tai len cu (lib/anhUpload.ts) - chi can ngay hom nay, giu 30 ngay de tra cuu.
      ctx.waitUntil(env.DB.prepare("DELETE FROM anh_upload_ngay WHERE ngay < date('now', '+7 hours', '-30 days')").run().then(() => undefined));
      // v1.534 (thay quy tac v1.450 "chua doc qua 30 ngay -> da doc"): thong bao chuong qua 10 ngay TU XOA (lib/donThongBao.ts).
      ctx.waitUntil(xoaThongBaoCu(env.DB).then((n) => console.log("[xoaThongBaoCu]", n)).catch((err) => console.error("[xoaThongBaoCu]", err)));
    }
    // Them 2026-09-17: PULL danh ba "ETX nhan su" 1 lan/7 ngay luc 0h thu Hai GIO VN = 17h UTC thu
    // Chu nhat (getUTCDay()===0) - tai dung DUNG cron hang gio co san, gate them theo thu de chi chay
    // 1 lan/tuan (xem lib/etxNhanSuSync.ts).
    if (new Date(event.scheduledTime).getUTCDay() === 0 && new Date(event.scheduledTime).getUTCHours() === 17) {
      ctx.waitUntil(runEtxNhanSuSyncWithState(env, env.DB));
    }
    // 8h sang VN (1h UTC, migration 0075): PXK "Dang gui KTV" qua 10 ngay -> tu "KTV da nhan" + nhac KTV phieu con cho xac nhan.
    if (new Date(event.scheduledTime).getUTCHours() === 1) {
      ctx.waitUntil(tuXacNhanVaNhacPxk(env).then(() => undefined).catch((err) => console.error("[tuXacNhanVaNhacPxk]", err)));
    }
  },
};
