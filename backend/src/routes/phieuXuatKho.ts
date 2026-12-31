import { Hono } from "hono";
import { nhanAnhTaiLen, laUrlAnhDrive, laUrlHttp } from "../lib/anhUpload";
import type { Context } from "hono";
import type { Env } from "../types";
import { verifySessionMiddleware } from "../middleware/session";
import { loadUser } from "../middleware/loadUser";
import { requireDatMuaLkArea } from "../middleware/requireDatMuaLkArea";
import { nextSequentialId } from "../lib/idCounter";
import { nowVN } from "../lib/vnTime";
import { tenNguoiMap } from "../lib/tenNguoi";
import { emailsTheoTen, orDonTrongPxk, orEmailIn } from "../lib/timTheoTen";
import { bumpVersions } from "../lib/dataVersions";
import { quaHanLyDoCham, mocTinhHanTn } from "../lib/hanLyDoCham";
import { MIEN_XUAT_LABEL, MIEN_XUAT_SUA_DUOC, mienTuMaKhuVuc, mienTuKhuVucSql, mienXuatHieuLucSql, khuVucHieuLucSql, type MienXuat } from "../lib/mienXuat";
import { autoClaimGs, scopeDatMuaNguoiTao, scopePxkNguoiNhanHang, phuTrachGsSet, khuVucCuaToiSet, khuVucSetWhereSql, khuVucPxkWhereSql, laKhoThuan, doiKhuVucDonSql } from "../lib/scopeDatMua";
import { thongTinThung } from "../lib/thongTinThung";
import { sendPushToUser } from "../lib/webPush";
import { buildMisaExportSheets, resolveMisaTemplateDeXuat, MISA_TEMPLATES, type MisaTemplate } from "../lib/misaExport";
import { notifyWorkflowTask, emailsForRoleOrQC, pastActorsFor, emailGsListForPxk, PXK_ROLES } from "../lib/taskNotify";
import { pushPxkToKhovan, buildWorkUrl } from "../lib/khovanPushClient";
import { pushHoaDonPxkSangDvbh } from "../lib/hoaDonDvbh";
import { timLoaiChietKhauTheoTen, gonTenLoaiChietKhau, choPhepDoiLoaiChietKhau } from "../lib/loaiChietKhau";
import { khoaDonGiaPxk, taiTinhPxk, taiTinhPxkMoCuaKtv, tinhToanPxk, laTruCongNo, laTraHangSuaChua, type PxkCalculation } from "../lib/pxkRecalculate";
import { tienDaBaoChuyen } from "../lib/doiGia";
import { canhBaoGiaCuaPhieu, chenhGiaMoiSql, coCanhBaoGiaSql, daXemCanhBaoGia, soCanhBaoGiaSql } from "../lib/canhBaoGia";
import { TIEN_DON_DOI_TAC_SQL } from "../lib/congNoDoiTac";
import { khoaQuy } from "../lib/quyKhoa";
import { nhomLoaiDeXuat, nhomPhieu, nhomPhieuSql, phieuCungNhomSql, nhomHoaDonSql } from "../lib/nhomLoaiDeXuat";
import { bundleAutoApprovedIntoPxk, taoPhieuChoDonChoTuTach } from "../lib/pxkAutoBundle";
import { tachDonTrongPhieu } from "../lib/tachDon";
import { tienBiBotPxk } from "../lib/tienBiBot";
import { kiemTraGiaNhapTay, gonLyDoGia, lenhGhiNgoaiLe, lenhHetNgoaiLe, moTaNgoaiLe, ngoaiLeCuaCacDon } from "../lib/chanGiaDuPhong";
import { laVanPhong, danhDauVanPhongTacDong, huyPxkNeuTrong, lenhMangTienDon } from "../lib/pxkTuHuy";
import { type CotLoc, docLocCot, sqlLocCot, sqlSapXep, tenNguoiSql, giaTriCot } from "../lib/locCot";
import { ANH_DA_GHI_NHAN_SQL, docAnhBangChung, locTienDocAnh, MAX_ANH_BANG_CHUNG } from "../lib/bangChungChuyenTien";
import { xuLyDonChoThanhToan, xetLaiTonKhiDoiKhuVuc, VUOT_TRAN_GHI_CHU_SQL } from "../lib/tuDongDuyet";
import { daXacNhanCanhBao, donChoLauHon, ghiChuXuatTruoc, loiDonChoLauHon, MA_DON_CHO_LAU_HON, noiGhiChu } from "../lib/canhBaoKho";
import { kiemTraMoLaiPxk, moLaiPxk } from "../lib/moLaiPxk";
import { canBangPxk, duyetKhoanChuyen, lenhNhanTienDaTraDon, lenhGhiKhoanTuChoi, lenhKhoaTrangThaiChuyenTien, moTaCanChuyen, soDuQuy, thongBaoHoanQuyPhieuHuy, tienPhieuVaQuy } from "../lib/quyKtv";

// Phieu xuat kho/giao hang - xem migration 0058_phieu_xuat_kho.sql + 0066_pxk_gop_chuyen_tien.sql.
// Pattern header+log giong phieu_dat. TN tao (gom nhieu dong don hang da "TN da duyet" vao 1
// phieu), Ke toan xu ly AMIS, Kho dong goi/giao, KTV xac nhan nhan hang.
//
// 8 trang thai dung dung theo sheet "Settings" (cot "3. Phieu tra") cua file Excel goc, KHONG tu
// dat ten - xem comment migration 0066: Dang tao phieu -> Cho ke toan -> Da chot xong don xuat ->
// [Dang gui KTV -> KTV da nhan] hoac [Hang tru kho] hoac [Kho da ket thuc] (Kho tu dong khi KTV
// khong phan hoi), + nhanh huy "Ke toan huy" o 2 buoc dau. Ap dung cho loai_don='mua'/'cong_no'.
//
// SUA (phan hoi 2026-08-21, migration 0002_tra_hang_pxk.sql): mo rong them 1 nhanh CHO RIENG
// loai_don='tra_hang' (loai_don nay da duoc CHECK constraint cho phep tu migration 0001 nhung chua co
// code nao tao/xu ly duoc) - dung LAI dung 3 buoc dau (Dang tao phieu -> Cho ke toan -> Da chot xong
// don xuat), roi thay vi [Dang gui KTV -> KTV da nhan] (KTV nhan hang RA), tra hang di THANG toi 1
// trang thai MOI "Kho da nhan hang tra" (Kho xac nhan da nhan hang VE kho) - khong co buoc "dang gui"
// trung gian vi hang khong phai ship di dau (xem giai thich day du o traHang.ts).
//
// "Chuyen tien" (thay the bang phieu_so_tien cu) la 1 DIEU KIEN CHAN rieng tren chinh phieu_xuat_kho
// (cot so_tien_can_chuyen/trang_thai_chuyen_tien/...), khong phai 1 buoc trong chuoi trang_thai
// chinh - chan luc chuyen "Dang tao phieu" -> "Cho ke toan" (xem POST /:id/log). Khong ap dung thuc
// te cho tra_hang (khong co khai niem chuyen tien khi tra linh kien), nhung van la truong TUY CHON
// nen khong can chan them - TN chi don gian bo trong luc tao PXK tra hang.
const phieuXuatKho = new Hono<{ Bindings: Env }>();
phieuXuatKho.use("*", verifySessionMiddleware, loadUser, requireDatMuaLkArea);
// Moi thao tac GHI thanh cong cua van phong (TN/Kho/Ke toan/Admin) len 1 PXK cu the (/:id/...) -> danh dau
// "van phong da thao tac" -> KTV het quyen tu huy don tu duyet trong phieu (chot 2026-09-28, lib/pxkTuHuy.ts).
// Duong dan khong phai id PXK (vd /don-hang/:donHangId/..., /loai-chiet-khau/gan-lai) -> UPDATE khong khop dong nao.
// Doc id TRUOC next(): sau next() Hono tra param cua ROUTE HANDLER da khop - route khong co ":id" (vd
// /don-hang/:donHangId/loai-chiet-khau) ra undefined -> D1 bind loi -> 500 du handler da ghi xong (bug 2026-09-29:
// doi loai chiet khau bao INTERNAL_ERROR, gia thuc te khong duoc luu).
phieuXuatKho.use("/:id/*", async (c, next) => {
  const pxkId = c.req.param("id");
  await next();
  if (!pxkId || c.req.method === "GET" || c.res.status >= 400) return;
  const user = c.get("user");
  if (user && laVanPhong(user)) await danhDauVanPhongTacDong(c.env.DB, pxkId, user.email);
});

const TRANG_THAI_DONG = ["KTV da nhan", "Ke toan huy", "Hang tru kho", "Kho da ket thuc", "Kho da nhan hang tra"] as const;

// Menu "Phiếu đã in" tach khoi "Đã chốt xong đơn xuất" (chot 2026-09-29): 2 sentinel rieng cho menu, 1 phieu "Da chot xong"
// chi thuoc 1 trong 2. Loc "Da chot xong don xuat" thuong GIU NGUYEN (ca da in + chua in) - pipeline "Kho", the "Kho chốt
// đơn xuất", bao cao "Chờ kho gửi" van dem + nhay toi tap day du do.
const DA_IN_COND = "pxk.trang_thai_hien_tai = 'Da chot xong don xuat' AND pxk.da_in_phieu = 1";
const CHOT_CHUA_IN_COND = "pxk.trang_thai_hien_tai = 'Da chot xong don xuat' AND pxk.da_in_phieu = 0";

// Tien to ID theo loai_don (phan hoi 2026-09-09: "ID tự sinh của PXK-000005 đang gây nhầm lẫn với mã
// PXK của misa") - truoc day CA 3 loai_don deu dung chung tien to "PXK", trung voi tien to ma MISA hay
// dung khi TN tu dat ma_xuat_kho dang "PXK-xxx" (2 nguon ID de lan nhau khi doi chieu). Dung LAI CHUNG
// 1 counter "phieu_xuat_kho" (giong cach phieu_dat dung chung 1 counter cho ca XH-/TN-/AD-, xem
// phieuDatPrefix trong datMuaLinhKien.ts) - CHI doi chu tien to hien thi, khong tach rieng tung day so
// theo loai (khong can migration them dong id_counters moi, so tiep tuc noi dai lien tuc tu PXK cu).
function pxkIdPrefix(loaiDon: "mua" | "cong_no" | "tra_hang"): "PMH" | "PCN" | "PTL" {
  if (loaiDon === "mua") return "PMH";
  if (loaiDon === "cong_no") return "PCN";
  return "PTL";
}

// SUA 2026-09-14 (phat hien khi thu tao PXK that de lam tai lieu huong dan TN): TRUOC DAY moi cho can
// biet "trang thai hien tai" cua 1 PXK de GATE chuyen buoc (PATCH /ma-xuat-kho, /ma-misa, /anh-bien-
// ban, /dong-goi, POST /log...) doc qua ham latestStatusExpr() - lay dong CUOI CUNG trong bang
// phieu_xuat_kho_log lam proxy, AN TOAN cho toi khi migration 0028 (2026-09-13) them 6 gia tri
// "log-only" (Da luu ma don hang/Da luu ma MISA/Da tai anh bien ban/Da yeu cau KTV chuyen tien/Da dinh
// bang chung chuyen tien/Ke toan da duyet bang chung chuyen tien) de "Lich su xu ly" tren UI khong con
// trung ten voi cac giai doan chinh. Migration do chi xac nhan notifications.ts an toan (so khop CHUOI
// DUNG voi 2 gia tri workflow) roi QUEN mat dung CHINH cac gate o file nay (va partnerKho.ts) van doc
// "dong log cuoi cung" lam trang thai that - ket qua: bat ky PXK nao da tung luu Ma don hang/Ma MISA/
// tai anh bien ban/yeu cau chuyen tien... deu VINH VIEN khong the chuyen buoc tiep (vd TN khong bao
// gio "Gui ke toan" duoc) DU trang_thai_hien_tai THAT van dung, vi dong log cuoi cung luc do la 1 gia
// tri log-only chu khong phai gia tri workflow. Fix: doc THANG cot trang_thai_hien_tai (mirror luon
// dung, chi doi qua UPDATE CAS o POST /:id/log) - bo han latestStatusExpr().

// Trang thai 1 DONG dat_don_hang (khac PXK o tren) - dung khi loc dong "TN da duyet" cho picker tao
// PXK. Cung cong thuc voi latestDonHangStatusExpr trong datMuaLinhKien.ts (khong dung chung 1 ham
// export - moi route file tu dinh nghia ham rieng cho log table minh doc). An toan vi PXK/dat_don_hang
// (loai_don != 'tra_hang') LUON nhan dong log dau tien ngay luc tao (khac tra_hang - xem bug/fix o
// traHang.ts GET / - tra_hang KHONG nhan log dau tien nen phai doc thang cot mirror thay vi qua day).
function latestDonHangLogStatusExpr(donHangIdCol: string): string {
  return `(SELECT trang_thai FROM dat_don_hang_log WHERE dat_don_hang_id = ${donHangIdCol} ORDER BY id DESC LIMIT 1)`;
}

function canTacNghiep(c: Context<{ Bindings: Env }>): boolean {
  const user = c.get("user");
  return !!user.la_tac_nghiep || user.vai_tro === "Admin";
}

function canKeToan(c: Context<{ Bindings: Env }>): boolean {
  const user = c.get("user");
  return !!user.la_ke_toan || user.vai_tro === "Admin";
}

// Ai duoc tai anh bang chung + xac nhan "KTV da chuyen" thay KTV: chinh nguoi nhan hang, Admin, TN, Ke toan (nhu cu) + (chot 2026-10-21,
// "cho phép người tạo hộ đơn (hoặc giám sát) up ảnh bằng chứng chuyển tiền và xác nhận chuyển tiền thay cho KTV đặt hàng") NGUOI TAO
// 1 don trong phieu hoac GS cua don (dat_don_hang.email_gs = GS khu vuc cua KTV nhan).
async function duocXacNhanChuyenTienHo(c: Context<{ Bindings: Env }>, pxkId: string, nguoiNhanHang: string | null): Promise<boolean> {
  const user = c.get("user");
  if (user.email === nguoiNhanHang || user.vai_tro === "Admin" || canTacNghiep(c) || canKeToan(c)) return true;
  const r = await c.env.DB.prepare(
    `SELECT 1 FROM phieu_xuat_kho_dong pd JOIN dat_don_hang d ON d.id = pd.dat_don_hang_id
     WHERE pd.phieu_xuat_kho_id = ? AND (d.nguoi_tao = ? OR d.email_gs = ?
       OR (? = 'Giam sat' AND COALESCE(d.khu_vuc_chon, d.khu_vuc_ma) IN (SELECT khu_vuc_ma FROM user_khu_vuc WHERE user_email = ?))) LIMIT 1`,
  ).bind(pxkId, user.email, user.email, user.vai_tro, user.email).first();
  return !!r;
}

function canKho(c: Context<{ Bindings: Env }>): boolean {
  const user = c.get("user");
  return !!user.la_kho || user.vai_tro === "Admin";
}

// Ai duoc CHON LAI KHU VUC cua phieu (PATCH /:id/khu-vuc + co `duoc_doi_khu_vuc` o GET /:id): Kho / TN / Ke toan / Admin nhu cu + TBP
// (moi phieu) + Giam sat / nguoi tao don ho khi CO 1 don trong phieu thoa doiKhuVucDonSql (chot 2026-10-22).
async function duocDoiKhuVucPxk(c: Context<{ Bindings: Env }>, pxkId: string): Promise<boolean> {
  const user = c.get("user");
  if (canKho(c) || canTacNghiep(c) || canKeToan(c) || user.la_tp_dvbh) return true;
  const q = doiKhuVucDonSql("d", user);
  const r = await c.env.DB.prepare(
    `SELECT 1 FROM phieu_xuat_kho_dong pd JOIN dat_don_hang d ON d.id = pd.dat_don_hang_id WHERE pd.phieu_xuat_kho_id = ? AND ${q.sql} LIMIT 1`,
  ).bind(pxkId, ...q.binds).first();
  return !!r;
}

// Ai duoc CHUYEN 1 don sang phieu khac (tach thanh phieu moi / them vao phieu co san - POST /:id/dong/:donHangId/chuyen, co
// `duoc_chuyen_don` o GET /:id) (chot 2026-10-23): TN (gom Ke toan) / Kho / Admin + Giam sat khi phieu co don thuoc pham vi GS (nhanh
// GS cua doiKhuVucDonSql). "Chỉ bỏ khỏi phiếu" (DELETE /:id/dong/:donHangId, don ve "Chờ tạo phiếu") van CHI TN / Ke toan.
async function duocChuyenDonPxk(c: Context<{ Bindings: Env }>, pxkId: string): Promise<boolean> {
  const user = c.get("user");
  if (canKho(c) || canTacNghiep(c) || canKeToan(c)) return true;
  if (user.vai_tro !== "Giam sat") return false;
  const q = doiKhuVucDonSql("d", user);
  const r = await c.env.DB.prepare(
    `SELECT 1 FROM phieu_xuat_kho_dong pd JOIN dat_don_hang d ON d.id = pd.dat_don_hang_id WHERE pd.phieu_xuat_kho_id = ? AND ${q.sql} LIMIT 1`,
  ).bind(pxkId, ...q.binds).first();
  return !!r;
}

// Phieu NHAN duoc don chuyen sang tu phieu `nguonId`: cung nguoi nhan + loai + doi tac, con sua dong duoc (MO_SUA_DONG: "Dang tao phieu" /
// "Cho ke toan" - cung dieu kien them don tay POST /:id/dong). Chot 2026-11-07 (v1.454, "cho phép ghép vào phiếu đã có mã misa (nhưng note cảnh
// báo đó là phiếu đã có mã misa)"): BO dieu kien chua Ma MISA / Ke toan chua chot tien (truoc 2026-10-23 giong tu gom). Tien phieu dich tinh lai
// bang taiTinhPxk nhu them don tay: du tien giu "Ke toan da duyet", thieu -> phieu "Cho ke toan" tu ve "Dang tao phieu" (Cho ma HD).
// Phieu "Cho ke toan" chi nhan don "TN da duyet" (kiem tra rieng - DON_CHUA_DUYET_PHIEU_KE_TOAN).
const PHIEU_NHAN_DUOC_SQL = `p.id <> s.id AND p.nguoi_nhan_hang = s.nguoi_nhan_hang AND p.loai_don = s.loai_don AND p.doi_tac_ma IS s.doi_tac_ma
  AND p.trang_thai_hien_tai IN ('Dang tao phieu', 'Cho ke toan')`;

// CHOT (phan hoi nguoi dung: "bỏ quyền tải file form misa" cho KTV/Trạm/CTV/Vệ tinh) - MISA la form
// ke toan noi bo, khong lien quan nghiep vu hien truong. KTV/Trạm/CTV (la_ktv_dvbh) va Vệ tinh
// (la_ve_tinh) KHONG con tai duoc, du van xem duoc tab "Phiếu xuất kho" cua chinh minh binh thuong.
// Giam sat van giu quyen nay (khong nam trong yeu cau thu hep).
function canDownloadMisa(c: Context<{ Bindings: Env }>): boolean {
  const user = c.get("user");
  return canTacNghiep(c) || canKho(c) || canKeToan(c) || user.vai_tro === "Giam sat";
}

// GET /api/phieu-xuat-kho/mo-count - dung cho badge "(N)" o tab "Phiếu xuất kho" tren thanh tab.
// SUA (phan hoi QA 2026-08-31, muc #11: "TN đã chuyển kế toán rồi, sao vẫn đếm số PXK cần xử lý cho
// TN, chỉ đếm các đơn, phiếu đến bước của vai trò cần xử lý thôi") - truoc day dem TAT CA PXK dang mo
// (NOT IN TRANG_THAI_DONG) bat ke da toi luot ai xu ly tiep. Doi sang chi dem cac trang_thai THUC SU
// dang cho dung vai tro dang goi endpoint nay xu ly tiep - anh xa 1-1 voi cac nhanh FORBIDDEN_ROLE cua
// POST /:id/log ben duoi (khong tu bia them, chi doc lai dung logic da co san o do). "Dang gui KTV"
// tinh cho CA Kho (co the bam "Kho da ket thuc" khi KTV khong phan hoi) LAN chinh KTV/Ve tinh nhan
// hang (can xac nhan "KTV da nhan"). QC/Giam sat/la_view khong co hanh dong nao tren PXK (Giam sat/
// la_view chi xem, QC lam viec o tab Tra hang rieng) nen luon ra 0 (danh sach/list GET / KHONG bi anh
// huong - van xem duoc day du "neu bo filter thi van xem duoc" dung yeu cau).
// GET /api/phieu-xuat-kho/tu-choi-chuyen-tien-cua-toi (chot 2026-11-10, "Khi yêu cầu xác nhận chuyển tiền của KTV bị từ chối => ... popup cảnh
// báo nhắc nhở rất lớn"): phieu CUA TOI (nguoi nhan hang) dang "Cho KTV chuyen" vi bi Ke toan tu choi / TN tra lai bang chung ma CHUA bam "Đã đọc"
// (tu_choi_da_doc_luc NULL - migration 0112, tu choi lan moi thi dat lai NULL). FE TuChoiChuyenTienPopup hoi dinh ky.
phieuXuatKho.get("/tu-choi-chuyen-tien-cua-toi", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT p.id, p.ly_do_tu_choi_chuyen_tien AS ly_do, p.tu_choi_chuyen_tien_luc AS luc, p.so_tien_can_chuyen, COALESCE(p.da_thanh_toan, 0) AS da_thanh_toan,
       (SELECT l.nguoi_xu_ly FROM phieu_xuat_kho_log l WHERE l.phieu_xuat_kho_id = p.id
          AND l.trang_thai IN ('Ke toan tu choi bang chung chuyen tien', 'Da yeu cau KTV chuyen tien') ORDER BY l.id DESC LIMIT 1) AS nguoi_tu_choi,
       (SELECT COUNT(*) FROM phieu_xuat_kho_dong d WHERE d.phieu_xuat_kho_id = p.id) AS so_don
     FROM phieu_xuat_kho p
     WHERE p.nguoi_nhan_hang = ? AND p.trang_thai_chuyen_tien = 'Cho KTV chuyen' AND p.tu_choi_chuyen_tien_luc IS NOT NULL
       AND p.tu_choi_da_doc_luc IS NULL AND p.trang_thai_hien_tai = 'Dang tao phieu'
     ORDER BY p.tu_choi_chuyen_tien_luc DESC LIMIT 20`,
  ).bind(c.get("user").email).all();
  return c.json({ rows: results });
});

// POST /api/phieu-xuat-kho/:id/da-doc-tu-choi - nguoi nhan hang bam "Đã đọc" / "Đến phiếu" o popup tu choi chuyen tien.
phieuXuatKho.post("/:id/da-doc-tu-choi", async (c) => {
  await c.env.DB.prepare("UPDATE phieu_xuat_kho SET tu_choi_da_doc_luc = ? WHERE id = ? AND nguoi_nhan_hang = ? AND tu_choi_da_doc_luc IS NULL")
    .bind(nowVN(), c.req.param("id"), c.get("user").email).run();
  return c.json({ ok: true });
});

phieuXuatKho.get("/mo-count", async (c) => {
  const user = c.get("user");
  const scope = scopePxkNguoiNhanHang(c);

  const trangThaiActionable = new Set<string>();
  if (canTacNghiep(c)) trangThaiActionable.add("Dang tao phieu");
  if (canKeToan(c)) trangThaiActionable.add("Cho ke toan");
  if (canKho(c)) {
    trangThaiActionable.add("Da chot xong don xuat");
    trangThaiActionable.add("Dang gui KTV");
  }
  if (user.la_ktv_dvbh || user.la_ve_tinh) trangThaiActionable.add("Dang gui KTV");

  if (trangThaiActionable.size === 0) return c.json({ count: 0 });

  const states = [...trangThaiActionable];
  const placeholders = states.map(() => "?").join(",");
  // KIEM TRA DONG BO TOAN HE THONG (2026-08-31, xem giai thich day du o GET /loai-don-counts trong
  // datMuaLinhKien.ts) - cung 2 lop scope THEM cho TN/Kho/Ke toan khi scope===null: (1) Khu vuc dia ly
  // qua pxk.nguoi_nhan_hang (phieu_xuat_kho khong co nguoi_tao la KTV nen chi 1 cot); (2) "Khu vuc phu
  // trach" GS qua EXISTS noi nguoc phieu_xuat_kho_dong -> dat_don_hang (pxk khong co email_gs truc
  // tiep, dung LAI dung pattern pxkScope cua GET /luong-quy-trinh).
  let extraScopeSql = "";
  const extraScopeBinds: string[] = [];
  if (scope === null) {
    const khuVucSet = await khuVucCuaToiSet(c.env.DB, user);
    if (khuVucSet) {
      const { sql, binds } = khuVucPxkWhereSql(khuVucSet, "pxk", laKhoThuan(c.get("user")));
      extraScopeSql += sql;
      extraScopeBinds.push(...binds);
    }
    if (canTacNghiep(c) || canKho(c) || canKeToan(c)) {
      const gsSet = await phuTrachGsSet(c.env.DB, user.email);
      if (gsSet) {
        const placeholders2 = [...gsSet].map(() => "?").join(",");
        extraScopeSql += ` AND EXISTS (SELECT 1 FROM phieu_xuat_kho_dong pxkd JOIN dat_don_hang ddh2 ON ddh2.id = pxkd.dat_don_hang_id WHERE pxkd.phieu_xuat_kho_id = pxk.id AND ddh2.email_gs IN (${placeholders2}))`;
        extraScopeBinds.push(...gsSet);
      }
    }
  }
  const row = await c.env.DB.prepare(
    `SELECT COUNT(*) as n FROM phieu_xuat_kho pxk WHERE pxk.trang_thai_hien_tai IN (${placeholders})${scope?.whereSql ?? ""}${extraScopeSql}`,
  )
    .bind(...states, ...(scope?.binds ?? []), ...extraScopeBinds)
    .first<{ n: number }>();
  return c.json({ count: row?.n ?? 0 });
});

// GET /api/phieu-xuat-kho?trang_thai= - danh sach. TN/Kho/Ke toan/QC/Admin xem toan bo (can theo doi
// giao hang toan he thong); KTV/Ve tinh/Giam sat bi gioi han qua scopePxkNguoiNhanHang (RA SOAT BAO
// MAT 2026-08-18, phan hoi Codex: truoc day KHONG gioi han cho AI ca, lo gia/cong no/ma MISA/bang
// chung chuyen tien toan he thong cho moi tai khoan trong module).
// Cot loc kieu Excel cua danh sach PXK (2026-09-28) - khoa = key cot o PhieuXuatKhoTab.tsx. "viec_can_lam"/
// "da_in_phieu" PHAI khop pxkViecCanLamTiep()/cot "In phiếu" o frontend (cung chuoi hien thi).
const PXK_DONG_TU = "FROM phieu_xuat_kho_dong lcx JOIN dat_don_hang lcd ON lcd.id = lcx.dat_don_hang_id WHERE lcx.phieu_xuat_kho_id = pxk.id";
// Hinh thuc xuat hoa don cua phieu (2026-11-09 - phieu tach rieng theo hinh thuc hoa don nen moi dong cung 1 gia tri; phieu cu lan thi lay
// 1 gia tri bat ky khac rong). '' = khong yeu cau hoa don. FE to mau + ghi chu cho Ke toan.
const YEU_CAU_HD_PXK_SQL = `(SELECT MAX(${nhomHoaDonSql("lcd.yeu_cau_hoa_don")}) ${PXK_DONG_TU})`;
const PXK_DONG_JOIN = "JOIN phieu_xuat_kho_dong lcx ON lcx.phieu_xuat_kho_id = pxk.id JOIN dat_don_hang lcd ON lcd.id = lcx.dat_don_hang_id";
const PXK_COT_LOC: Record<string, CotLoc> = {
  viec_can_lam: {
    kieu: "don",
    expr: `CASE
      WHEN pxk.trang_thai_hien_tai = 'Dang tao phieu' THEN
        CASE WHEN COALESCE(pxk.ma_xuat_kho_xac_nhan, 0) = 0 THEN 'Cần nhập Mã đơn hàng'
             WHEN pxk.so_tien_can_chuyen IS NOT NULL AND COALESCE(pxk.trang_thai_chuyen_tien, '') != 'TN da duyet' THEN 'Chờ xác nhận chuyển tiền'
             ELSE 'Sẵn sàng gửi Kế toán' END
      WHEN pxk.trang_thai_hien_tai = 'Cho ke toan' THEN CASE WHEN COALESCE(pxk.ma_misa, '') != '' THEN 'Sẵn sàng chốt xong' ELSE 'Cần nhập Mã MISA' END
      WHEN pxk.trang_thai_hien_tai = 'Da chot xong don xuat' THEN CASE WHEN pxk.loai_don = 'tra_hang' THEN 'Chờ Kho xác nhận nhận hàng' ELSE 'Chờ Kho gửi hàng' END
      WHEN pxk.trang_thai_hien_tai = 'Dang gui KTV' THEN 'Chờ KTV xác nhận đã nhận'
      ELSE '' END`,
  },
  da_in_phieu: {
    kieu: "don",
    expr: `CASE WHEN COALESCE(pxk.loai_don, '') != 'tra_hang' AND pxk.trang_thai_hien_tai IN ('Da chot xong don xuat', 'Dang gui KTV', 'KTV da nhan')
      THEN CASE WHEN pxk.da_in_phieu = 1 THEN 'Đã in' ELSE 'Chưa in' END ELSE '' END`,
  },
  trang_thai: { kieu: "don", expr: "pxk.trang_thai_hien_tai" },
  chuyen_tien: { kieu: "don", expr: "CASE WHEN pxk.so_tien_can_chuyen IS NULL THEN 'Khong can' ELSE pxk.trang_thai_chuyen_tien END" },
  nguoi_tao: { kieu: "don", expr: "pxk.nguoi_tao", sortExpr: tenNguoiSql("pxk.nguoi_tao") },
  nguoi_nhan_hang: { kieu: "don", expr: "pxk.nguoi_nhan_hang", sortExpr: tenNguoiSql("pxk.nguoi_nhan_hang") },
  khu_vuc: { kieu: "don", expr: "COALESCE(pxk.khu_vuc_chon, pxk.khu_vuc_ma)", khuVuc: true }, // cot luu san, migration 0042 (+ Kho chon lai 0071)
  // Kho xuat hieu luc ("bac"/"nam", NULL = khu vuc khong ro mien) - migration 0070, lib/mienXuat.ts.
  mien_xuat: { kieu: "don", expr: mienXuatHieuLucSql("pxk") },
  loai_de_xuat: { kieu: "nhieu", tu: PXK_DONG_TU, join: PXK_DONG_JOIN, expr: "lcd.loai_de_xuat" },
  yeu_cau_hoa_don: { kieu: "nhieu", tu: PXK_DONG_TU, join: PXK_DONG_JOIN, expr: "lcd.yeu_cau_hoa_don" },
  // Loai chiet khau "cao nhat" cua phieu - cung cong thuc cot loai_chiet_khau_cao_nhat_id o SELECT danh sach.
  loai_chiet_khau: {
    kieu: "don",
    expr: `(SELECT lcs.id FROM phieu_xuat_kho_dong lcx2 JOIN dat_don_hang lcd2 ON lcd2.id = lcx2.dat_don_hang_id
      JOIN settings_loai_chiet_khau lcs ON lcs.id = lcd2.loai_chiet_khau_id
      WHERE lcx2.phieu_xuat_kho_id = pxk.id ORDER BY lcs.stt DESC, lcs.id DESC LIMIT 1)`,
  },
};

// Dieu kien WHERE cua GET /phieu-xuat-kho (tach ham 2026-09-28 de GET /gia-tri-loc dung lai y het).

async function pxkListWhere(c: Context<{ Bindings: Env }>, boQuaCot?: string): Promise<{ whereSql: string; binds: unknown[] }> {
  const user = c.get("user");
  const scope = scopePxkNguoiNhanHang(c);
  const trangThai = c.req.query("trang_thai");
  const nguoiNhanHang = c.req.query("nguoi_nhan_hang");
  const loaiDon = c.req.query("loai_don");
  // "khu_vuc" (them 2026-08-31, dong bo voi GET /dat-mua-lk/don-hang - xem CLAUDE.md muc kiem tra
  // toan he thong) - danh sach ma Khu vuc cach nhau boi dau phay, khop PXK co nguoi_nhan_hang (KTV
  // nhan PXK, "1 PXK = 1 KTV") thuoc 1 trong cac Khu vuc do. pxk.nguoi_tao la TN tao phieu, KHONG
  // phai KTV nen KHONG dua vao dieu kien nay (khac ddh.nguoi_tao/nguoi_nhan_hang cua GET /don-hang).
  const khuVuc = c.req.query("khu_vuc")?.trim();
  // Them 2026-08-21 (dong bo UI voi GET /dat-mua-lk/don-hang) - tim theo ma PXK/ma don hang/ma
  // MISA/ma van don/nguoi tao/nguoi nhan hang.
  // .normalize("NFC") - xem giai thich day du o settingsKtv.ts GET / (cung fix, cung ngay).
  const q = c.req.query("q")?.trim().normalize("NFC");
  // GD4 (phan hoi Codex #17): endpoint nay truoc day tra VE TOAN BO dong khop bo loc, frontend tu
  // slice 20 dong/trang o client - moi lan doi trang van tai lai het du lieu tu D1. Them phan trang
  // server-side, cung pattern voi GET /dat-mua-lk/don-hang.
  // KHONG truyen page -> tra HET (nut "Tải danh sách chi tiết", them 2026-09-13, mirror settingsKtv.ts).
  let whereSql = "1=1" + (scope?.whereSql ?? "");
  const binds: unknown[] = [...(scope?.binds ?? [])];
  // Loc theo NGAY TAO phieu (2026-11-09, "bổ sung thêm filter tháng tạo ở đơn hàng và phiếu") - FE chon tu ngay / den ngay hoac
  // 1 thang (quy ve ngay dau - ngay cuoi thang). Cung kieu voi GET /dat-mua-lk/don-hang (ngay_tao gio VN "YYYY-MM-DD HH:MM:SS").
  const tuNgay = c.req.query("tu_ngay")?.trim();
  const denNgay = c.req.query("den_ngay")?.trim();
  if (tuNgay && /^\d{4}-\d{2}-\d{2}$/.test(tuNgay)) {
    whereSql += " AND pxk.ngay_tao >= ?";
    binds.push(tuNgay);
  }
  if (denNgay && /^\d{4}-\d{2}-\d{2}$/.test(denNgay)) {
    whereSql += " AND pxk.ngay_tao <= ?";
    binds.push(denNgay + " 23:59:59");
  }
  // FIX (phan hoi nguoi dung: "đồng bộ danh sách theo badge" cho Khu vuc phu trach GS) - xem giai
  // thich day du o GET /dat-mua-lk/don-hang (cung 1 fix, cung ngay) - truoc day chi anh huong
  // /mo-count/status-counts, KHONG anh huong chinh danh sach nay.
  if (scope === null && (canTacNghiep(c) || canKho(c) || canKeToan(c))) {
    const gsSet = await phuTrachGsSet(c.env.DB, user.email);
    if (gsSet) {
      whereSql += ` AND EXISTS (SELECT 1 FROM phieu_xuat_kho_dong pxkd JOIN dat_don_hang ddh2 ON ddh2.id = pxkd.dat_don_hang_id WHERE pxkd.phieu_xuat_kho_id = pxk.id AND ddh2.email_gs IN (${[...gsSet].map(() => "?").join(",")}))`;
      binds.push(...gsSet);
    }
  }
  if (trangThai === "__OPEN__") {
    // Sentinel "con ton" (them 2026-09-23, phan hoi "tổng phiếu sẽ chỉ hiện phiếu tồn... ấn vào tổng
    // phiếu sẽ có sẵn filter, ấn tắt sẽ hiện cả phiếu huỷ") - dung 1 pattern voi __OPEN__ cua GET
    // /don-hang va GET /tra-hang (xem DON_HANG_TRANG_THAI_DONG/TRA_HANG_TRANG_THAI_DONG_COUNTS): loc
    // NOT IN 5 trang thai dong TRANG_THAI_DONG (khai bao dau file). Day la 1 CHIP LOC nguoi dung co the
    // tu tat (chon lai "Tất cả" tren dropdown) de xem lai CA phieu da huy/hoan tat, khong phai gioi han
    // cung nhu View.
    whereSql += ` AND pxk.trang_thai_hien_tai NOT IN (${TRANG_THAI_DONG.map(() => "?").join(",")})`;
    binds.push(...TRANG_THAI_DONG);
  } else if (trangThai === "CHO_TIEN") {
    // Sentinel rieng (phan hoi 2026-08-24: "2 thẻ chờ tiền và pxk hình như đang là 1... ấn giữa 2
    // button này không có phản hồi") - "cho tien" la 1 DIEU KIEN CHAN tren so_tien_can_chuyen/
    // trang_thai_chuyen_tien (xem comment dau file), KHONG phai 1 gia tri trang_thai_hien_tai that
    // nen KHONG the loc bang so sanh = nhu cac trang thai khac - truoc day nut "Chờ tiền" tren
    // pipeline tro TAM ve filter="Dang tao phieu" (trung voi nut "Tạo PXK" ben canh, khien 2 nut
    // nhu lam 1 viec). Gio loc DUNG dieu kien that, doc lap voi trang_thai_hien_tai.
    // FIX (phan hoi 2026-09-23 "vẫn đếm cả đơn đã hủy"): them "trang_thai_hien_tai = 'Dang tao phieu'"
    // - truoc day dieu kien nay dua vao bat bien "chi Dang tao phieu moi co the co tien chua duyet xong"
    // (dung khi viet, vi MISSING_CHUYEN_TIEN_APPROVED chan cung viec roi buoc nay khi con tien treo) -
    // nhung tinh nang "Huỷ (phiếu lỗi)"/"Huỷ (không còn nhu cầu)" (2026-09-22) cho huy PXK tu ca "Dang
    // tao phieu" lan "Cho ke toan" KHONG qua gate do, nen 1 PXK "Ke toan huy" van co the con mang
    // so_tien_can_chuyen chua duyet, bi dem nham la "Chờ tiền" that su.
    whereSql += " AND pxk.trang_thai_hien_tai = 'Dang tao phieu' AND pxk.so_tien_can_chuyen IS NOT NULL AND pxk.trang_thai_chuyen_tien != 'TN da duyet'";
  } else if (trangThai === "CHO_KT_TIEN") {
    // v1.450 (o "Cần làm" cua Ke toan tren Trang chu): KTV da bao chuyen, cho Ke toan xac nhan tien - CUNG dieu kien voi choKeToanTien (notifications.ts).
    whereSql += " AND pxk.trang_thai_hien_tai IN ('Dang tao phieu', 'Cho ke toan') AND pxk.trang_thai_chuyen_tien = 'KTV da chuyen'";
  } else if (trangThai === "CANH_BAO_GIA") {
    // Phieu da khoa tien ma gia danh muc doi, Ke toan chua bam "Đã xem" (TDH-065) - chi Ke toan / Admin.
    whereSql += canKeToan(c) ? ` AND ${coCanhBaoGiaSql("pxk")}` : " AND 0";
  } else if (trangThai === "DA_IN") {
    whereSql += ` AND ${DA_IN_COND}`;
  } else if (trangThai === "CHOT_CHUA_IN") {
    whereSql += ` AND ${CHOT_CHUA_IN_COND}`;
  } else if (trangThai === "Dang tao phieu") {
    // CHOT (phan hoi 2026-08-24: "khi pxk đang chờ tiền, thì tính nó thành chờ tiền, khi cập nhật
    // tiền xong thì mới chuyển thành pxk") - loai tru PXK dang thoa dieu kien CHO_TIEN o tren khoi
    // chinh trang thai "Dang tao phieu", de 1 PXK CHI thuoc DUNG 1 trong 2 nhom tai 1 thoi diem. An
    // toan: PXK co tien CHUA chuyen xong khong bao gio roi khoi "Dang tao phieu" duoc (POST /:id/log
    // chan cung boi MISSING_CHUYEN_TIEN_APPROVED), nen dieu kien loai tru nay khong bao gio anh
    // huong cac trang_thai_hien_tai khac.
    whereSql += " AND pxk.trang_thai_hien_tai = ? AND NOT (pxk.so_tien_can_chuyen IS NOT NULL AND pxk.trang_thai_chuyen_tien != 'TN da duyet')";
    binds.push(trangThai);
  } else if (trangThai) {
    // RA SOAT CHI PHI D1 2026-08-18 (phan hoi Codex #11/#13, migration 0087+0088): doc thang cot
    // trang_thai_hien_tai (co index idx_pxk_trang_thai_nhan_hang) thay vi correlated subquery.
    whereSql += " AND pxk.trang_thai_hien_tai = ?";
    binds.push(trangThai);
  } else if (!q) {
    // v1.538 ("Đơn trống nhưng không có nút hủy bỏ vẫn hiện đơn trống"): xem tat ca -> an phieu DA HUY khong con don nao (tu huy khi don cuoi
    // roi phieu - khong con gi de xem); loc trang thai "Ke toan huy" van thay.
    // v1.555 ("phiếu này sao không tìm thấy" - PMH-001702 tu huy, tien di theo don): CO go tu khoa tim thi KHONG an - tim ma phieu phai ra.
    whereSql += " AND NOT (pxk.trang_thai_hien_tai = 'Ke toan huy' AND NOT EXISTS (SELECT 1 FROM phieu_xuat_kho_dong x_tr WHERE x_tr.phieu_xuat_kho_id = pxk.id))";
  }
  if (nguoiNhanHang) {
    whereSql += " AND pxk.nguoi_nhan_hang = ?";
    binds.push(nguoiNhanHang);
  }
  if (loaiDon) {
    whereSql += " AND pxk.loai_don = ?";
    binds.push(loaiDon);
  }
  if (khuVuc) {
    const khuVucList = khuVuc.split(",").map((s) => s.trim()).filter(Boolean);
    if (khuVucList.length > 0) {
      const { sql, binds: khuVucBinds } = khuVucPxkWhereSql(new Set(khuVucList), "pxk", laKhoThuan(c.get("user")));
      whereSql += sql;
      binds.push(...khuVucBinds);
    }
  }
  if (q) {
    // + tim theo TEN nguoi tao/nguoi nhan hang (2026-09-28, xem lib/timTheoTen.ts).
    const theoTen = orEmailIn(["pxk.nguoi_tao", "pxk.nguoi_nhan_hang"], await emailsTheoTen(c.env.DB, q));
    const theoDon = orDonTrongPxk(q); // + ma don / ma yeu cau su co chinh-bo sung cua dong trong phieu (2026-09-29)
    whereSql += ` AND (pxk.id LIKE ? OR pxk.ma_xuat_kho LIKE ? OR pxk.ma_misa LIKE ? OR pxk.ma_van_don LIKE ? OR pxk.nguoi_tao LIKE ? OR pxk.nguoi_nhan_hang LIKE ?${theoDon.sql}${theoTen.sql})`;
    binds.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, ...theoDon.binds, ...theoTen.binds);
  }

  // Loc cot kieu Excel (2026-09-28, lib/locCot.ts).
  const locCot = sqlLocCot(PXK_COT_LOC, docLocCot(c.req.query("cf"), PXK_COT_LOC), boQuaCot);
  whereSql += locCot.sql;
  binds.push(...locCot.binds);
  return { whereSql, binds };
}



// GET /api/phieu-xuat-kho/gia-tri-loc?cot=<cot>&<cung bo loc GET /> - gia tri + so phieu cua 1 cot cho o loc kieu
// Excel (2026-09-28). Dang ky TRUOC "/:id".
phieuXuatKho.get("/gia-tri-loc", async (c) => {
  const cot = c.req.query("cot") ?? "";
  const def = Object.hasOwn(PXK_COT_LOC, cot) ? PXK_COT_LOC[cot] : undefined;
  if (!def) return c.json({ error: "COT_KHONG_HOP_LE" }, 400);
  const { whereSql, binds } = await pxkListWhere(c, cot);
  return c.json({ rows: await giaTriCot(c.env.DB, def, "FROM phieu_xuat_kho pxk", "pxk.id", whereSql, binds) });
});

phieuXuatKho.get("/", async (c) => {
  const pageParam = c.req.query("page");
  const page = Math.max(1, (Math.trunc(Number(pageParam)) || 1));
  const pageSize = Math.min(1000, Math.max(1, (Math.trunc(Number(c.req.query("pageSize"))) || 20)));
  const offset = (page - 1) * pageSize;
  const { whereSql, binds } = await pxkListWhere(c);
  const sapXep = sqlSapXep(PXK_COT_LOC, c.req.query("cs"), c.req.query("cd"));
  const countRow = await c.env.DB.prepare(`SELECT COUNT(*) as total FROM phieu_xuat_kho pxk WHERE ${whereSql}`)
    .bind(...binds)
    .first<{ total: number }>();
  const { results } = await c.env.DB.prepare(
    `SELECT pxk.id, pxk.ma_xuat_kho, pxk.ma_xuat_kho_xac_nhan, pxk.ma_misa, pxk.ma_van_don, pxk.anh_bien_ban_url,
       pxk.nguoi_tao, pxk.ngay_tao, pxk.ghi_chu, pxk.nguoi_nhan_hang, pxk.loai_don, COALESCE(pxk.cho_hang, 0) AS cho_hang,
       pxk.mien_xuat, ${mienXuatHieuLucSql("pxk")} as mien_xuat_hieu_luc,
       pxk.so_tien_can_chuyen, pxk.trang_thai_chuyen_tien, pxk.da_in_phieu, pxk.da_thanh_toan,
       pxk.bang_chung_chuyen_tien_anh, pxk.bang_chung_chuyen_tien_url,
       pxk.bang_chung_tien_doc, pxk.bang_chung_chuyen_tien_ghi_chu, pxk.gia_doi, pxk.ly_do_tu_choi_chuyen_tien, pxk.ngay_ktv_chuyen,
       ${ANH_DA_GHI_NHAN_SQL("pxk")} as anh_da_ghi_nhan,
       (SELECT COALESCE(SUM(k.so_tien_thuc_nhan), 0) FROM khoan_chuyen_tien k
          WHERE k.phieu_xuat_kho_id = pxk.id AND k.trang_thai = 'Da duyet') as tien_thuc_chuyen,
       pxk.trang_thai_hien_tai as trang_thai, COALESCE(pxk.quy_kh, 0) as quy_kh,
       (SELECT COUNT(*) FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = pxk.id) as so_dong,
       -- Ghi chu Kho nhap luc gui thung hang (lan "Dang gui KTV" moi nhat, cung nguon v1.589) - cot file tai ve (v1.594).
       (SELECT l.ghi_chu FROM phieu_xuat_kho_log l WHERE l.phieu_xuat_kho_id = pxk.id AND l.trang_thai = 'Dang gui KTV' ORDER BY l.id DESC LIMIT 1) as ghi_chu_gui_ktv,
       -- Cot "Loai phieu" (2026-09-30) = cac loai de xuat KHAC NHAU cua dong don trong phieu (JSON mang - binh thuong 1
       -- phan tu vi 1 phieu chi gom 1 loai). Loc/sap xep cot nay dung PXK_COT_LOC.loai_de_xuat (cung quan he).
       (SELECT json_group_array(DISTINCT lcd.loai_de_xuat) ${PXK_DONG_TU} AND lcd.loai_de_xuat IS NOT NULL) as loai_phieu,
       -- Loai chiet khau "dang duoc huong" cua CA phieu (phan hoi 2026-09-28 "theo loại chiết khấu cao
       -- nhất") = loai co stt LON NHAT trong cac dong (thu tu Settings > Loai chiet khau: Khong CK < Dinh
       -- tu < 200k-500k < Gia KTV < Gia du phong) - vd phieu co ca dong Dinh tu + Gia KTV -> Gia KTV.
       (SELECT slck.id FROM phieu_xuat_kho_dong pxkd
          JOIN dat_don_hang ddh ON ddh.id = pxkd.dat_don_hang_id
          JOIN settings_loai_chiet_khau slck ON slck.id = ddh.loai_chiet_khau_id
          WHERE pxkd.phieu_xuat_kho_id = pxk.id
          ORDER BY slck.stt DESC, slck.id DESC LIMIT 1) as loai_chiet_khau_cao_nhat_id,
       EXISTS(
         SELECT 1 FROM phieu_xuat_kho_dong pxkd JOIN dat_don_hang ddh ON ddh.id = pxkd.dat_don_hang_id
         WHERE pxkd.phieu_xuat_kho_id = pxk.id AND ddh.uu_tien = 1
       ) as co_don_uu_tien,
       EXISTS(
         SELECT 1 FROM phieu_xuat_kho_dong pxkd JOIN dat_don_hang ddh ON ddh.id = pxkd.dat_don_hang_id
         WHERE pxkd.phieu_xuat_kho_id = pxk.id AND ddh.khieu_nai = 1
       ) as co_khieu_nai,
       ${YEU_CAU_HD_PXK_SQL} as yeu_cau_hd,
       EXISTS(
         SELECT 1 FROM phieu_xuat_kho_dong pxkd JOIN yeu_cau_huy_don y ON y.dat_don_hang_id = pxkd.dat_don_hang_id
         WHERE pxkd.phieu_xuat_kho_id = pxk.id AND y.trang_thai = 'Cho dong y'
       ) as co_yeu_cau_huy${canKeToan(c) ? `,
       ${soCanhBaoGiaSql("pxk")} as canh_bao_gia, ${chenhGiaMoiSql("pxk")} as chenh_gia_moi` : ""}
     FROM phieu_xuat_kho pxk WHERE ${whereSql} ORDER BY ${sapXep ? `${sapXep}, ` : ""}pxk.ngay_tao DESC
     ${pageParam ? "LIMIT ? OFFSET ?" : ""}`,
  )
    .bind(...binds, ...(pageParam ? [pageSize, offset] : []))
    .all();
  return c.json({ rows: results, page, pageSize, total: countRow?.total ?? 0 });
});

// GET /api/phieu-xuat-kho/misa-export?<cung bo loc voi GET /> - ban gop, xuat TOAN BO PXK dang khop
// bo loc hien tai cua thẻ "Phiếu xuất kho" (bo qua phan trang - khac GET / tra ve du lieu list). Sao
// chep dung logic dung whereSql/binds cua GET / (khong tach ham chung - dung quy uoc san co cua file
// nay, xem GET /status-counts cung lam vay) de tranh lech bo loc giua "xem" va "xuat".
phieuXuatKho.get("/misa-export", async (c) => {
  if (!canDownloadMisa(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  // SUA 2026-11-04 (v1.438): dung CHUNG pxkListWhere() voi GET / (truoc day chep tay, thieu loc cot `cf` -> xuat nhieu phieu hon
  // man dang xem). Danh sach phieu dua vao buildMisaExportSheets bang 1 bind JSON (truoc 1 "?" moi phieu, > 100 phieu = loi D1).
  const { whereSql, binds } = await pxkListWhere(c);
  const { results } = await c.env.DB.prepare(`SELECT pxk.id FROM phieu_xuat_kho pxk WHERE ${whereSql} ORDER BY pxk.ngay_tao`)
    .bind(...binds)
    .all<{ id: string }>();
  // Moi phieu mau Ban hang can ~5 truy van tinh tien (tinhToanPxk) - D1 gioi han 1000 truy van / request -> chan som, bao ro so phieu.
  if (results.length > MISA_GOP_TOI_DA) return c.json({ error: "QUA_NHIEU_PHIEU_MISA", so_phieu: results.length, toi_da: MISA_GOP_TOI_DA }, 400);
  const result = await buildMisaExportSheets(c.env, results.map((r) => r.id), parseMisaTemplate(c));
  return c.json(result);
});
const MISA_GOP_TOI_DA = 150;

// GET /api/phieu-xuat-kho/status-counts?loai_don= - dem tinh theo tung trang_thai (dropdown loc, xem
// comment tai GET /api/dat-mua-lk/don-hang-status-counts) - scope GIONG HET GET / (scopePxkNguoiNhanHang),
// khong cong them nguoi_nhan_hang/khu_vuc/q dang loc phu. RIENG "loai_don" VAN nhan (khac cac tab kia)
// vi PhieuXuatKhoTab.tsx LUON truyen xemLoaiDon khi goi GET / (khong co gia tri "rong/gop" nhu
// DonCuaToiTab) - day la truc dieu huong sub-tab, khong phai bo loc phu, bo qua se ra so SAI (dem gop
// ca mua/cong_no/tra_hang trong khi dang xem 1 sub-tab rieng). "CHO_TIEN" la 1 DIEU KIEN CHAN (khong
// phai gia tri trang_thai_hien_tai that, xem comment goc tai GET /) nen tach rieng - PXK dang thoa dieu
// kien nay LUON co trang_thai_hien_tai='Dang tao phieu' nen loai truoc khoi GROUP BY de "Dang tao
// phieu" khong bi dem trung voi "Chờ chuyển tiền".
phieuXuatKho.get("/status-counts", async (c) => {
  const user = c.get("user");
  const scope = scopePxkNguoiNhanHang(c);
  const loaiDon = c.req.query("loai_don");
  let whereSql = "1=1" + (scope?.whereSql ?? "");
  const binds: unknown[] = [...(scope?.binds ?? [])];
  if (loaiDon) {
    whereSql += " AND pxk.loai_don = ?";
    binds.push(loaiDon);
  }
  // FIX (phat hien qua ra soat QA "click StageMenu/StatCard hien it phieu hon so tren the") - comment
  // goc o tren ("khong cong them nguoi_nhan_hang/khu_vuc/q dang loc phu") gia dinh khu_vuc la 1 bo loc
  // PHU nguoi dung phai tu bam, nhung PhieuXuatKhoTab.tsx thuc te TU DONG ap dung Khu vuc cua chinh tai
  // khoan lam gia tri MAC DINH tu lan tai dau (khuVucDefaultAppliedRef) - voi TN/Kho/Ke toan DA duoc
  // gan Khu vuc rieng (user_khu_vuc, xac nhan co that tren production), so o day (khong loc khu_vuc)
  // LON HON so phieu thuc su hien ra o danh sach mac dinh. /mo-count (badge "(N)" tren tab, sua
  // 2026-08-31) DA co dung fix nay - /status-counts (them sau, 2026-09-11) bi sot, tai su dung LAI y het
  // pattern cua /mo-count o tren.
  if (scope === null) {
    const khuVucSet = await khuVucCuaToiSet(c.env.DB, user);
    if (khuVucSet) {
      const { sql, binds: kvBinds } = khuVucPxkWhereSql(khuVucSet, "pxk", laKhoThuan(c.get("user")));
      whereSql += sql;
      binds.push(...kvBinds);
    }
    if (canTacNghiep(c) || canKho(c) || canKeToan(c)) {
      const gsSet = await phuTrachGsSet(c.env.DB, user.email);
      if (gsSet) {
        whereSql += ` AND EXISTS (SELECT 1 FROM phieu_xuat_kho_dong pxkd JOIN dat_don_hang ddh2 ON ddh2.id = pxkd.dat_don_hang_id WHERE pxkd.phieu_xuat_kho_id = pxk.id AND ddh2.email_gs IN (${[...gsSet].map(() => "?").join(",")}))`;
        binds.push(...gsSet);
      }
    }
  }
  // FIX (phan hoi 2026-09-23 "vẫn đếm cả đơn đã hủy", day chinh la nguon gay lech badge "Tổng phiếu
  // xuất") - them "trang_thai_hien_tai = 'Dang tao phieu'" - xem giai thich day du o GET / (cung 1 fix,
  // cung ngay). Neu khong co dieu kien nay, 1 PXK "Ke toan huy" con treo tien chua duyet se bi loai
  // khoi GROUP BY ben duoi (WHERE ... AND NOT choTienCond) va "nuot" vao rieng bucket CHO_TIEN thay vi
  // bucket "Ke toan huy" - khien badge dua tren pxkStatusCounts["Ke toan huy"] khong tru dung.
  const choTienCond = "pxk.trang_thai_hien_tai = 'Dang tao phieu' AND pxk.so_tien_can_chuyen IS NOT NULL AND pxk.trang_thai_chuyen_tien != 'TN da duyet'";
  // "__OPEN__" (them 2026-09-23, phan hoi "tổng phiếu = tổng phiếu đang tồn") - dem PXK KHONG thuoc 5
  // trang thai dong TRANG_THAI_DONG, khop dung dieu kien cua GET /?trang_thai=__OPEN__ o tren - de
  // "Tổng phiếu xuất" (frontend) doc THANG tu day thay vi tu tinh bang cach tru tung bucket dong.
  const openCond = `pxk.trang_thai_hien_tai NOT IN (${TRANG_THAI_DONG.map(() => "?").join(",")})`;
  // v1.450 (ra soat Trang chu): 1 lan quet thay vi 6 (5 COUNT con + 1 GROUP BY, moi cai lap lai WHERE pham vi). Nhom theo trang thai +
  // co "cho tien" - phieu dang cho tien KHONG tinh vao "Dang tao phieu" (giu dung quy uoc cu).
  const { results } = await c.env.DB.prepare(
    `SELECT pxk.trang_thai_hien_tai as trang_thai, CASE WHEN ${choTienCond} THEN 1 ELSE 0 END as cho_tien, COUNT(*) as n,
       SUM(CASE WHEN ${openCond} THEN 1 ELSE 0 END) as mo,
       SUM(CASE WHEN ${DA_IN_COND} THEN 1 ELSE 0 END) as da_in,
       SUM(CASE WHEN ${CHOT_CHUA_IN_COND} THEN 1 ELSE 0 END) as chot_chua_in,
       ${canKeToan(c) ? `SUM(CASE WHEN ${coCanhBaoGiaSql("pxk")} THEN 1 ELSE 0 END)` : "0"} as canh_bao_gia
     FROM phieu_xuat_kho pxk WHERE ${whereSql} GROUP BY pxk.trang_thai_hien_tai, 2`,
  )
    .bind(...TRANG_THAI_DONG, ...binds)
    .all<{ trang_thai: string; cho_tien: number; n: number; mo: number; da_in: number; chot_chua_in: number; canh_bao_gia: number }>();
  const tong = (k: "n" | "mo" | "da_in" | "chot_chua_in" | "canh_bao_gia") => results.reduce((x, r) => x + (r[k] ?? 0), 0);
  const counts: Record<string, number> = {
    "": tong("n"), __OPEN__: tong("mo"), DA_IN: tong("da_in"), CHOT_CHUA_IN: tong("chot_chua_in"), CANH_BAO_GIA: tong("canh_bao_gia"),
    CHO_TIEN: results.filter((r) => r.cho_tien).reduce((x, r) => x + r.n, 0),
  };
  for (const r of results) if (!r.cho_tien) counts[r.trang_thai ?? ""] = (counts[r.trang_thai ?? ""] ?? 0) + r.n;
  return c.json({ counts });
});

// Don Mua/Cong no duoc dua vao phieu (tao phieu tay, them dong, danh sach kha dung): "TN da duyet" + "Cho thanh toan" (2026-10-20,
// v1.371 - don cho thanh toan da roi phieu khong co duong vao lai; "Gửi kế toán" van chan DON_CHUA_DUYET toi khi Ke toan xac nhan tien).
const DON_VAO_PHIEU_DUOC = "'TN da duyet', 'Cho thanh toan'";
// Them / bot / chuyen / tach dong duoc toi khi Ke toan chot xong don xuat (v1.442, chot 2026-11-05 - "nếu kế toán chưa xác nhận chốt xong phiếu
// (gửi sang kho) thì vẫn có thể thêm bớt linh kiện như ở bước trước khi nhập mã misa"). Tien tinh lai o taiTinhPxk (thieu tien -> ve Cho ma HD).
const MO_SUA_DONG = ["Dang tao phieu", "Cho ke toan"];
async function soDongPxk(db: D1Database, pxkId: string): Promise<number> {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ?").bind(pxkId).first<{ n: number }>();
  return r?.n ?? 0;
}

// GET /api/phieu-xuat-kho/don-hang-kha-dung - danh sach dong dat_don_hang DA "TN da duyet" VA CHUA
// gan vao PXK nao (ma_xuat_kho IS NULL) - nguon cho picker chon dong luc "Tao phieu xuat kho".
// CHOT 2026-08-14 (ra soat UX toan dien): truoc day o nay la 1 o nhap tay/dan chuoi ID tu do, nhung
// khong noi nao trong UI tung hien dat_don_hang.id cho nguoi dung xem - TN khong co cach nao biet
// ID de go vao ngoai DevTools. Thay bang picker doc tu endpoint nay.
//
// SUA (migration 0002_tra_hang_pxk.sql): "TN da duyet" la trang thai san sang gom PXK cho CA 2
// nhanh, nhung NGUON DOC KHAC nhau - mua/cong_no qua dat_don_hang_log (latestDonHangLogStatusExpr,
// LUON co dong log dau tien), tra_hang qua THANG cot trang_thai_hien_tai (dong tra_hang KHONG dam
// bao co dong log dau tien - xem giai thich bug o traHang.ts GET /).
// Loc "don kha dung" theo DUNG bo loc TN dang chon o danh sach PXK ben ngoai (2026-09-29: "TN đang nhìn thấy cả danh
// sách Đơn khả dụng của các ktv khác khu vực phụ trách => chỉ hiện theo đúng filter họ đang chọn bên ngoài"): chip Khu
// vuc (`khu_vuc`, cung khuVucSetWhereSql voi GET / - theo KTV nhan hang = KTV cua phieu se tao), loc Nguoi nhan hang
// (`nguoi_nhan_hang`) va loc cot Excel (`cf`) cua 2 cot khu_vuc/nguoi_nhan_hang. Cac bo loc khac cua danh sach PXK (trang
// thai phieu, tim ma phieu...) la thuoc tinh cua PHIEU, khong ap duoc cho don chua vao phieu.
const KHA_DUNG_COT_LOC: Record<string, CotLoc> = {
  nguoi_nhan_hang: { kieu: "don", expr: "ddh.nguoi_nhan_hang" },
  khu_vuc: { kieu: "don", expr: "COALESCE(ddh.khu_vuc_chon, ddh.khu_vuc_ma)", khuVuc: true },
};
function khaDungLocNgoai(c: Context<{ Bindings: Env }>): { sql: string; binds: unknown[] } {
  let sql = "";
  const binds: unknown[] = [];
  const khuVucList = (c.req.query("khu_vuc") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  if (khuVucList.length > 0) {
    const kv = khuVucSetWhereSql(new Set(khuVucList), ["ddh.nguoi_nhan_hang"]);
    sql += kv.sql;
    binds.push(...kv.binds);
  }
  const nguoiNhanHang = c.req.query("nguoi_nhan_hang")?.trim();
  if (nguoiNhanHang) {
    sql += " AND ddh.nguoi_nhan_hang = ?";
    binds.push(nguoiNhanHang);
  }
  const loc = sqlLocCot(KHA_DUNG_COT_LOC, docLocCot(c.req.query("cf"), KHA_DUNG_COT_LOC));
  return { sql: sql + loc.sql, binds: [...binds, ...loc.binds] };
}

phieuXuatKho.get("/don-hang-kha-dung", async (c) => {
  if (!canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const loaiDon = c.req.query("loai_don");
  const isTraHang = loaiDon === "tra_hang";
  let whereSql = (isTraHang ? "ddh.loai_don = 'tra_hang'" : "ddh.loai_don != 'tra_hang'") + " AND ddh.ma_xuat_kho IS NULL";
  const binds: unknown[] = [];
  if (!isTraHang && loaiDon) {
    whereSql += " AND ddh.loai_don = ?";
    binds.push(loaiDon);
  }
  whereSql += isTraHang ? " AND ddh.trang_thai_hien_tai = 'TN da duyet'" : ` AND ${latestDonHangLogStatusExpr("ddh.id")} IN (${DON_VAO_PHIEU_DUOC})`;
  const locNgoai = khaDungLocNgoai(c);
  whereSql += locNgoai.sql;
  binds.push(...locNgoai.binds);
  const { results } = await c.env.DB.prepare(
    `SELECT ddh.id, ddh.ma_lk, ddh.ten_lk_snapshot, ddh.so_luong_de_xuat, ddh.gia_chot, ddh.gia_de_xuat,
       ddh.updated_at, ddh.nguoi_nhan_hang, ddh.loai_don, ddh.loai_de_xuat, ddh.so_luong_thuc_xuat, ddh.so_tien_cong_no, ddh.ngay_tao,
       ddh.ma_yeu_cau_su_co, ddh.ma_lada, ddh.yeu_cau_hoa_don, ddh.tien_da_tra, ddh.tien_da_tra_pxk, ddh.trang_thai_hien_tai
     FROM dat_don_hang ddh
     WHERE ${whereSql}
     ORDER BY ddh.nguoi_nhan_hang, ddh.updated_at`,
  )
    .bind(...binds)
    .all();
  return c.json({ rows: results });
});

// GET /api/phieu-xuat-kho/don-hang-kha-dung-counts - dem so dong kha dung tao PXK THEO tung loai_don
// (mua/cong_no/tra_hang) - dung cho nhan "(x123)" canh 3 nut chon Loai phieu trong modal "Tao phieu
// xuat kho" (phan hoi QA 2026-08-31, muc #8: "cho TN biet co bao nhieu KTV dang cho len PXK"). Dung
// CHUNG dieu kien hop le voi GET /don-hang-kha-dung ngay tren (cung 2 nguon doc khac nhau cho mua/
// cong_no vs tra_hang, xem comment o do) - chi khac la GROUP BY loai_don thay vi tra tung dong.
phieuXuatKho.get("/don-hang-kha-dung-counts", async (c) => {
  if (!canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const locNgoai = khaDungLocNgoai(c); // cung bo loc ngoai voi GET /don-hang-kha-dung (2026-09-29)
  const muaCongNo = await c.env.DB.prepare(
    `SELECT ddh.loai_don as loai_don, COUNT(*) as n FROM dat_don_hang ddh
     WHERE ddh.loai_don != 'tra_hang' AND ddh.ma_xuat_kho IS NULL AND ${latestDonHangLogStatusExpr("ddh.id")} IN (${DON_VAO_PHIEU_DUOC})${locNgoai.sql}
     GROUP BY ddh.loai_don`,
  ).bind(...locNgoai.binds).all<{ loai_don: string; n: number }>();
  const traHang = await c.env.DB.prepare(
    `SELECT COUNT(*) as n FROM dat_don_hang ddh WHERE ddh.loai_don = 'tra_hang' AND ddh.ma_xuat_kho IS NULL AND ddh.trang_thai_hien_tai = 'TN da duyet'${locNgoai.sql}`,
  ).bind(...locNgoai.binds).first<{ n: number }>();
  const counts: Record<"mua" | "cong_no" | "tra_hang", number> = { mua: 0, cong_no: 0, tra_hang: traHang?.n ?? 0 };
  for (const r of muaCongNo.results as { loai_don: string; n: number }[]) {
    if (r.loai_don === "mua" || r.loai_don === "cong_no") counts[r.loai_don] = r.n;
  }
  return c.json({ counts });
});

// CHOT thuat toan tinh "so_tien_can_chuyen" GOI Y cho PXK (phan hoi nguoi dung 2026-09-13, muc 6a-e) -
// Ban dau CHI ap dung cho dong 'MUA DỰ TRỮ'; CHOT 2026-09-28: ap dung cho MOI dong mua (+ "TRỪ CÔNG NỢ"),
// rieng gia du phong (buoc 4-5) van chi cho dong MUA DỰ TRỮ - nguon that o lib/pxkRecalculate.ts. 6 buoc (CHOT qua nhieu vong AskUserQuestion, xem plan
// Task E):
//   1) Dong "Đình tủ" (linh_kien.don_vi, so khong dau qua laDinhTu(), "Đỉnh tủ" go nham cung tinh) luon tinh
//      gia_ban*0.85 (chiet khau 15% co dinh), doc lap voi cac buoc duoi.
//   2) D = tong gia_ban CUA TOAN BO dong mua cua KTV trong phieu (ke ca Dinh tu) - nguong xac dinh "gia KTV hieu luc"
//      o buoc 3.
//   3) Gia KTV hieu luc (cho dong KHONG phai Dinh tu): D<200k -> gia_ban; 200k<=D<500k -> gia_ban*0.7;
//      D>=500k -> gia_tri_cong_no.
//   4) G_dp = tong gia_du_phong cac dong MUA DỰ TRỮ KHONG phai Dinh tu.
//   5) So sanh G_dp voi "moc du phong con kha dung" cua KTV (computeMocDuPhongHienTai) - TAT CA hoac
//      KHONG (theo ca PXK, khong chia nho tung dong): moc >= G_dp -> tinh gia_du_phong; nguoc lai ->
//      tinh gia KTV hieu luc (buoc 3).
// Gom theo nguoi_nhan_hang (thuc te 1 PXK chi 1 KTV nen chi co 1 nhom, viet tong quat cho an toan).
// Logic tinh tien/loai chiet khau nam tai lib/pxkRecalculate.ts de route don hang, them/bo dong va
// luong tu dong gom PXK deu goi cung mot nguon.
async function computeGoiYSoTienChuyen(db: D1Database, datDonHangIds: string[]): Promise<number> {
  return (await tinhToanPxk(db, datDonHangIds)).total;
}

// Gan (lai) loai chiet khau he thong cho MOI dong cua 1 PXK (goi sau khi tao PXK / them / bo dong -
// nguong 200k/500k phu thuoc tap dong trong phieu nen phai tinh lai CA phieu). Bo qua dong TN da tu chon
// (loai_chiet_khau_thu_cong = 1) - TRU khi `datLaiThuCong`: phan hoi 2026-09-26 "tất cả các linh kiện
// trong PXK A được hưởng chiết khấu theo PXK đó... TN thêm hoặc bớt LK thì các đơn bên trong cũng thay đổi
// tương ứng" -> them/bo dong = thanh phan phieu doi = tinh lai TOAN BO, ke ca dong TN da chon tay truoc do
// (lua chon cu la cho thanh phan cu). Loai he thong dang TAT trong Settings -> de trong (khong gan).
export async function ganLoaiChietKhauChoPxk(
  db: D1Database,
  pxkId: string,
  datLaiThuCong = false,
  capNhatTongTien = true,
  nguoiXuLy?: string,
  nguoiCanBangQuy: string | undefined = nguoiXuLy,
): Promise<PxkCalculation> {
  return taiTinhPxk(db, pxkId, datLaiThuCong, capNhatTongTien, nguoiXuLy, nguoiCanBangQuy);
}

/** Dong bi go khoi PXK -> khong con huong chiet khau cua phieu nao -> xoa han (ke ca loai TN da chon). */
function xoaLoaiChietKhauTuDong(db: D1Database, donHangId: string) {
  return db.prepare("UPDATE dat_don_hang SET loai_chiet_khau_id = NULL, loai_chiet_khau_thu_cong = 0 WHERE id = ?").bind(donHangId);
}

// PATCH /api/phieu-xuat-kho/don-hang/:donHangId/loai-chiet-khau - { loai_chiet_khau_id?: number | null,
// ten_moi?: string } - TN chon lai loai chiet khau khi he thong gan sai (2026-09-26). `ten_moi` = TN tu
// them 1 loai CHUA ton tai (trung ten khong phan biet hoa/thuong -> dung lai loai co san). Chi doi NHAN,
// khong dung toi so tien (chot voi nguoi dung). Danh dau thu_cong = 1 de lan tinh lai tu dong (vd KTV
// chuyen tien...) khong ghi de - chi bi tinh lai khi thanh phan PXK doi (xem ganLoaiChietKhauChoPxk).
phieuXuatKho.patch("/don-hang/:donHangId/loai-chiet-khau", async (c) => {
  if (!canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const donHangId = c.req.param("donHangId");
  const user = c.get("user");
  const body = await c.req.json<{ loai_chiet_khau_id?: number | null; ten_moi?: string }>();
  const don = await c.env.DB.prepare("SELECT loai_don FROM dat_don_hang WHERE id = ?").bind(donHangId).first<{ loai_don: string }>();
  if (!don) return c.json({ error: "NOT_FOUND" }, 404);
  if (don.loai_don === "tra_hang") return c.json({ error: "TRA_HANG_KHONG_CO_CHIET_KHAU" }, 400);
  const pxkCuaDon = await c.env.DB.prepare(
    `SELECT pxk.trang_thai_hien_tai as trang_thai, pxk.so_tien_can_chuyen, pxk.trang_thai_chuyen_tien
     FROM phieu_xuat_kho_dong pxkd JOIN phieu_xuat_kho pxk ON pxk.id = pxkd.phieu_xuat_kho_id WHERE pxkd.dat_don_hang_id = ?`,
  )
    .bind(donHangId)
    .first<{ trang_thai: string | null; so_tien_can_chuyen: number | null; trang_thai_chuyen_tien: string | null }>();
  if (!pxkCuaDon) return c.json({ error: "KHONG_THUOC_PXK" }, 400);
  if (!choPhepDoiLoaiChietKhau(pxkCuaDon)) return c.json({ error: "DA_CHOT_CHUYEN_TIEN" }, 409);

  let loaiId: number | null = null;
  const tenMoi = body.ten_moi ? gonTenLoaiChietKhau(body.ten_moi) : "";
  if (tenMoi) {
    const coSan = await timLoaiChietKhauTheoTen(c.env.DB, tenMoi);
    if (coSan && !coSan.bat_tat) return c.json({ error: "LOAI_DANG_TAT" }, 409);
    if (coSan) {
      loaiId = coSan.id;
    } else {
      const row = await c.env.DB.prepare(
        `INSERT INTO settings_loai_chiet_khau (ten, stt, nguoi_cap_nhat, ngay_cap_nhat)
         VALUES (?, (SELECT COALESCE(MAX(stt), 0) + 1 FROM settings_loai_chiet_khau), ?, ?) RETURNING id`,
      )
        .bind(tenMoi, user.email, nowVN())
        .first<{ id: number }>();
      loaiId = row?.id ?? null;
    }
  } else if (body.loai_chiet_khau_id != null) {
    const loai = await c.env.DB.prepare("SELECT id FROM settings_loai_chiet_khau WHERE id = ? AND bat_tat = 1")
      .bind(body.loai_chiet_khau_id)
      .first<{ id: number }>();
    if (!loai) return c.json({ error: "LOAI_KHONG_HOP_LE" }, 400);
    loaiId = loai.id;
  }
  await c.env.DB.prepare("UPDATE dat_don_hang SET loai_chiet_khau_id = ?, loai_chiet_khau_thu_cong = 1, updated_at = ? WHERE id = ?")
    .bind(loaiId, nowVN(), donHangId)
    .run();
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true, loai_chiet_khau_id: loaiId });
});

// POST /api/phieu-xuat-kho/loai-chiet-khau/gan-lai - Admin: gan loai chiet khau cho cac PXK tao TRUOC khi
// co tinh nang nay (migration 0033 khong chay duoc logic JS de backfill). Chi dong CHUA co loai va chua
// bi TN chon tay; bo qua PXK da huy.
phieuXuatKho.post("/loai-chiet-khau/gan-lai", async (c) => {
  if (c.get("user").vai_tro !== "Admin") return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const { results } = await c.env.DB.prepare(
    `SELECT DISTINCT pxk.id FROM phieu_xuat_kho pxk
     JOIN phieu_xuat_kho_dong pxkd ON pxkd.phieu_xuat_kho_id = pxk.id
     JOIN dat_don_hang ddh ON ddh.id = pxkd.dat_don_hang_id
     WHERE pxk.trang_thai_hien_tai != 'Ke toan huy' AND ddh.loai_don != 'tra_hang'
       AND ddh.loai_chiet_khau_id IS NULL AND ddh.loai_chiet_khau_thu_cong = 0`,
  ).all<{ id: string }>();
  for (const r of results) await ganLoaiChietKhauChoPxk(c.env.DB, r.id, false, false);
  if (results.length) c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true, so_phieu: results.length });
});

// POST /api/phieu-xuat-kho/tao-phieu-cho-don-cho - Admin, bam tay khi can (het vai tro TN - chot 2026-12-02): gom cac don
// "TN da duyet" / "Cho thanh toan" (mua/cong_no) dang KHONG o trong phieu nao (ma_xuat_kho IS NULL - vi du bi go tay khoi
// phieu ma khong ai them lai) vao PHIEU MOI rieng theo (nguoi nhan hang, loai don, ...). Xem lib/pxkAutoBundle.ts
// taoPhieuChoDonChoTuTach(). Khong anh huong don dang nam trong 1 phieu nao do.
phieuXuatKho.post("/tao-phieu-cho-don-cho", async (c) => {
  const user = c.get("user");
  if (user.vai_tro !== "Admin") return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const { donDaXuLy, phieuTao } = await taoPhieuChoDonChoTuTach(c.env, c.env.DB, user.email);
  if (phieuTao.length) c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true, so_don: donDaXuLy.length, so_phieu: phieuTao.length, don: donDaXuLy, phieu: phieuTao });
});

// POST /api/phieu-xuat-kho/tinh-lai-tien-dang-mo - Admin, chay 1 lan sau khi doi cong thuc tinh tien
// (2026-09-28: backend tu tinh tong, cong_no chi tinh dong "TRỪ CÔNG NỢ", uu tien gia chot, SL thuc xuat) -
// tinh lai MOI PXK con "Dang tao phieu". Phieu nao lech so -> reset chuyen tien ve "Cho KTV chuyen" +
// ghi log (chot nguoi dung). Giu loai chiet khau TN da chon tay. Phieu da qua buoc khong dung toi.
phieuXuatKho.post("/tinh-lai-tien-dang-mo", async (c) => {
  const user = c.get("user");
  if (user.vai_tro !== "Admin") return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const { results } = await c.env.DB.prepare(
    // Bo qua PXK da duoc Ke toan duyet chuyen tien - da khoa (chot 2026-09-28).
    "SELECT id, so_tien_can_chuyen FROM phieu_xuat_kho WHERE trang_thai_hien_tai = 'Dang tao phieu' AND loai_don != 'tra_hang' AND COALESCE(trang_thai_chuyen_tien, '') != 'TN da duyet'",
  ).all<{ id: string; so_tien_can_chuyen: number | null }>();
  const doi: string[] = [];
  for (const r of results) {
    const ketQua = await taiTinhPxk(c.env.DB, r.id, false, true, user.email);
    if ((ketQua.total > 0 ? ketQua.total : null) !== r.so_tien_can_chuyen) doi.push(r.id);
  }
  if (results.length) c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true, so_phieu: results.length, so_phieu_doi: doi.length, phieu_doi: doi });
});

// GET /api/phieu-xuat-kho/goi-y-so-tien?ids=ID1,ID2,... - so tien chuyen khoan GOI Y (TN/Ke toan van
// sua tay duoc, khong khoa field) theo thuat toan gia du tru "MUA DỰ TRỮ" (xem computeGoiYSoTienChuyen
// o tren) - goi lai moi khi TN doi tich chon dong trong modal "Tao phieu xuat kho" (them 2026-09-13,
// mirror tinh than debounce cua GET /du-doan-duyet ben datMuaLinhKien.ts).
phieuXuatKho.get("/goi-y-so-tien", async (c) => {
  if (!canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const ids = (c.req.query("ids") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  // Them 2026-09-28 (modal tao PXK hien bang giong "Dòng đơn hàng"): tra THEM tien uoc tinh + loai chiet
  // khau DU KIEN tung dong (cung 1 lan tinh voi tong - tinhToanPxk, nguon duy nhat).
  const tinh = await tinhToanPxk(c.env.DB, ids);
  const dong = ids.map((id) => ({ id, tien_uoc_tinh: tinh.tienUocTinhTheoDong.get(id) ?? null, ma_chiet_khau: tinh.maTheoDong.get(id) ?? null }));
  return c.json({ goi_y: tinh.total, dong });
});

// POST /api/phieu-xuat-kho - TN tao, gan ma_xuat_kho vao tung dong don hang lien quan va tu tinh
// so_tien_can_chuyen tu toan bo thanh phan cua phieu. Truong tien client gui len chi duoc giu trong
// contract de tuong thich client cu, backend khong tin gia tri nay.
//
// CHOT 2026-08-15 (Dot 2, muc C): "Ma don hang" (ma_xuat_kho) gio la TUY CHON luc tao - luc nay
// thuong CHUA biet vi KTV chua chuyen tien xong. Neu khong truyen, he thong tu dien PLACEHOLDER
// bang chinh id PXK (luon duy nhat, thoa UNIQUE) va danh dau ma_xuat_kho_xac_nhan = 0; TN nhap ma
// that sau qua PATCH /:id/ma-xuat-kho, luc do moi duoc gui "Cho ke toan" (xem POST /:id/log).
phieuXuatKho.post("/", async (c) => {
  if (!canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const body = await c.req.json<{
    ma_xuat_kho?: string; ghi_chu?: string; dat_don_hang_ids: string[]; so_tien_can_chuyen?: number;
    nguoi_nhan_hang: string; loai_don: "mua" | "cong_no" | "tra_hang";
  }>();
  if (!Array.isArray(body.dat_don_hang_ids) || body.dat_don_hang_ids.length === 0) return c.json({ error: "MISSING_DON_HANG" }, 400);
  if (!body.nguoi_nhan_hang?.trim()) return c.json({ error: "MISSING_NGUOI_NHAN_HANG" }, 400);
  if (body.loai_don !== "mua" && body.loai_don !== "cong_no" && body.loai_don !== "tra_hang") return c.json({ error: "MISSING_LOAI_DON" }, 400);
  const nguoiNhanHang = body.nguoi_nhan_hang.trim();
  const isTraHang = body.loai_don === "tra_hang";

  // Xac nhan tung dong that su hop le (da "TN da duyet" + chua gan PXK nao) truoc khi ghi - tranh
  // gan nham dong dang "Cho TN duyet"/da co ma_xuat_kho tu 1 PXK khac (vd 2 tab cung mo, hoac ID cu
  // con luu trong bo nho trinh duyet). SUA (migration 0002_tra_hang_pxk.sql): tra_hang doc thang cot
  // trang_thai_hien_tai thay vi latestDonHangLogStatusExpr - xem giai thich o GET /don-hang-kha-dung.
  const placeholders = "SELECT value FROM json_each(?)";
  const { results: hopLe } = await c.env.DB.prepare(
    isTraHang
      ? `SELECT id FROM dat_don_hang ddh WHERE ddh.id IN (${placeholders}) AND ddh.loai_don = 'tra_hang' AND ddh.ma_xuat_kho IS NULL
           AND ddh.trang_thai_hien_tai = 'TN da duyet'`
      : `SELECT id FROM dat_don_hang ddh WHERE ddh.id IN (${placeholders}) AND ddh.loai_don != 'tra_hang' AND ddh.ma_xuat_kho IS NULL
           AND ${latestDonHangLogStatusExpr("ddh.id")} IN (${DON_VAO_PHIEU_DUOC})`,
  )
    .bind(JSON.stringify(body.dat_don_hang_ids))
    .all<{ id: string }>();
  const hopLeIds = new Set((hopLe as { id: string }[]).map((r) => r.id));
  const khongHopLe = body.dat_don_hang_ids.filter((id) => !hopLeIds.has(id));
  if (khongHopLe.length > 0) return c.json({ error: "DON_HANG_KHONG_HOP_LE", ids: khongHopLe }, 400);

  // Chot nghiep vu 2026-08-15: 1 PXK CHI duoc gan cho 1 KTV duy nhat - kiem tra moi dong chon deu
  // thuoc dung nguoi_nhan_hang da khai bao (xem migration 0074).
  const { results: ktvRows } = await c.env.DB.prepare(
    `SELECT DISTINCT ddh.nguoi_nhan_hang FROM dat_don_hang ddh WHERE ddh.id IN (${placeholders})`,
  )
    .bind(JSON.stringify(body.dat_don_hang_ids))
    .all<{ nguoi_nhan_hang: string | null }>();
  const ktvSet = new Set((ktvRows as { nguoi_nhan_hang: string | null }[]).map((r) => r.nguoi_nhan_hang));
  if (ktvSet.size !== 1 || !ktvSet.has(nguoiNhanHang)) return c.json({ error: "NHIEU_KTV_TRONG_1_PXK" }, 400);

  // Chot 2026-08-16 (dot 3 gop y #8): 1 PXK CHI duoc gom dong CUNG 1 loai_don (mua/cong_no) - khong
  // bao gio tron 2 loai trong 1 phieu (tra_hang da bi loai o buoc kiem tra hopLe o tren).
  const { results: loaiDonRows } = await c.env.DB.prepare(
    `SELECT DISTINCT ddh.loai_don FROM dat_don_hang ddh WHERE ddh.id IN (${placeholders})`,
  )
    .bind(JSON.stringify(body.dat_don_hang_ids))
    .all<{ loai_don: string }>();
  const loaiDonSet = new Set((loaiDonRows as { loai_don: string }[]).map((r) => r.loai_don));
  if (loaiDonSet.size !== 1 || !loaiDonSet.has(body.loai_don)) return c.json({ error: "NHIEU_LOAI_TRONG_1_PXK" }, 400);
  // MUA HÀNG CÔNG NỢ ĐỐI TÁC (v1.403): 1 phieu CHI gom don cung 1 doi tac (hoac toan don thuong) - phieu doi tac khong can chuyen tien.
  const { results: dtDon } = await c.env.DB.prepare(`SELECT DISTINCT doi_tac_ma FROM dat_don_hang WHERE id IN (${placeholders})`)
    .bind(JSON.stringify(body.dat_don_hang_ids))
    .all<{ doi_tac_ma: string | null }>();
  if (dtDon.length !== 1) return c.json({ error: "NHIEU_DOI_TAC_TRONG_1_PXK" }, 400);
  const doiTacPhieu = dtDon[0].doi_tac_ma;
  // Tach phieu theo LOAI DE XUAT (chot 2026-10-28, lib/nhomLoaiDeXuat.ts): 1 phieu chi 1 nhom loai de xuat (MUA HÀNG + MUA HÀNG CÓ ID chung nhom).
  // + tach theo HINH THUC HOA DON + KH chuyen khoan (2026-11-09, nhomPhieu): MUA HÀNG khong HĐ / HĐ khong thu phi / co thu phi / xuat cho
  // tram la cac phieu RIENG; don KH chuyen khoan (tieu Quỹ KH chuyển khoản) cung phieu rieng.
  const { results: ldeDon } = await c.env.DB.prepare(
    `SELECT DISTINCT loai_de_xuat, yeu_cau_hoa_don, COALESCE(kh_chuyen_khoan, 0) AS kh_chuyen_khoan FROM dat_don_hang WHERE id IN (${placeholders})`,
  )
    .bind(JSON.stringify(body.dat_don_hang_ids))
    .all<{ loai_de_xuat: string | null; yeu_cau_hoa_don: string | null; kh_chuyen_khoan: number }>();
  const nhomLdeTao = new Set(ldeDon.map((r) => nhomLoaiDeXuat(r.loai_de_xuat)));
  if (nhomLdeTao.size > 1) return c.json({ error: "NHIEU_LOAI_DE_XUAT_TRONG_1_PXK", loai_de_xuat: [...nhomLdeTao] }, 400);
  if (new Set(ldeDon.map((r) => nhomPhieu(r))).size > 1) return c.json({ error: "NHIEU_HINH_THUC_HOA_DON_TRONG_1_PXK" }, 400);
  const quyKhPhieu = ldeDon[0]?.kh_chuyen_khoan ? 1 : 0;

  // Tong tien la du lieu dan xuat: backend tu tinh tu toan bo dong thay vi tin gia tri client gui len.
  // Tra hang khong co tien; cong_no chi tinh dong "TRỪ CÔNG NỢ" (xem laTruCongNo, lib/pxkRecalculate.ts).
  const soTienCanChuyen = body.loai_don === "tra_hang" || doiTacPhieu ? 0 : await computeGoiYSoTienChuyen(c.env.DB, body.dat_don_hang_ids);

  const user = c.get("user");
  const now = nowVN();
  const id = await nextSequentialId(c.env.DB, "phieu_xuat_kho", pxkIdPrefix(body.loai_don), 6);
  const coChuyenTien = soTienCanChuyen > 0;
  const maXuatKhoNhap = body.ma_xuat_kho?.trim();
  if (maXuatKhoNhap && !(await giaiPhongMaPhieuHuy(c.env.DB, maXuatKhoNhap, id, user.email))) {
    return c.json({ error: "MA_XUAT_KHO_DA_TON_TAI" }, 409);
  }
  const maXuatKho = maXuatKhoNhap || id;
  const maXacNhan = maXuatKhoNhap ? 1 : 0;
  // Moi don da chon CUNG 1 khu vuc xu ly (dat_don_hang.khu_vuc_chon, 2026-10-15) -> phieu mang theo khu vuc do; lan khu vuc -> theo KTV.
  const { results: kvChonDon } = await c.env.DB.prepare(`SELECT DISTINCT khu_vuc_chon FROM dat_don_hang WHERE id IN (${placeholders})`)
    .bind(JSON.stringify(body.dat_don_hang_ids))
    .all<{ khu_vuc_chon: string | null }>();
  const kvChonPhieu = kvChonDon.length === 1 ? kvChonDon[0].khu_vuc_chon : null;

  const statements = [
    c.env.DB.prepare(
      "INSERT INTO phieu_xuat_kho (id, ma_xuat_kho, ma_xuat_kho_xac_nhan, nguoi_tao, ngay_tao, ghi_chu, so_tien_can_chuyen, trang_thai_chuyen_tien, nguoi_nhan_hang, loai_don, trang_thai_hien_tai, khu_vuc_chon, doi_tac_ma, quy_kh) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(id, maXuatKho, maXacNhan, user.email, now, body.ghi_chu?.trim() || null, coChuyenTien ? soTienCanChuyen : null, coChuyenTien ? "Cho KTV chuyen" : null, nguoiNhanHang, body.loai_don, "Dang tao phieu", kvChonPhieu, doiTacPhieu, quyKhPhieu),
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly) VALUES (?, ?, ?, ?)").bind(
      id,
      "Dang tao phieu",
      user.email,
      now,
    ),
    ...body.dat_don_hang_ids.flatMap((donHangId) => [
      c.env.DB.prepare("INSERT INTO phieu_xuat_kho_dong (phieu_xuat_kho_id, dat_don_hang_id) VALUES (?, ?)").bind(id, donHangId),
      c.env.DB.prepare("UPDATE dat_don_hang SET ma_xuat_kho = ?, updated_at = ? WHERE id = ?").bind(maXuatKho, now, donHangId),
      ...lenhNhanTienDaTraDon(c.env.DB, id, donHangId, user.email, now),
    ]),
  ];

  await c.env.DB.batch(statements);
  const ketQuaTaiTinh = await ganLoaiChietKhauChoPxk(c.env.DB, id, false, true, undefined, user.email);
  const tienPhieu = await tienPhieuVaQuy(c.env.DB, id);
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  // Bao KTV "co tien can chuyen" (phan hoi 2026-09-05) - chi khi PXK nay THAT SU can chuyen tien luc
  // tao (coChuyenTien), nguoi phai xu ly la dung 1 KTV = nguoiNhanHang.
  if (ketQuaTaiTinh.total > 0) {
    c.executionCtx.waitUntil(
      (async () => {
        const emailGsList = await emailGsListForPxk(c.env.DB, id);
        await notifyWorkflowTask(c.env, c.env.DB, {
          cat1Emails: [nguoiNhanHang],
          otherRoles: PXK_ROLES,
          emailGsList,
          pastActors: [],
          title: "Phiếu xuất kho",
          body: moTaCanChuyen(id, tienPhieu),
          linkType: "phieu_xuat_kho",
          linkId: id,
        });
      })(),
    );
  }
  await danhDauVanPhongTacDong(c.env.DB, id, user.email);
  return c.json({ id }, 201);
});

// Canh bao "Giá LK đã đổi" cua phieu da khoa tien (TDH-065 phan 4) - Ke toan / Admin. Chi xem + danh dau da xem, khong doi tien phieu.
phieuXuatKho.get("/:id/canh-bao-gia", async (c) => {
  if (!canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  return c.json({ rows: await canhBaoGiaCuaPhieu(c.env.DB, c.req.param("id")) });
});
phieuXuatKho.post("/:id/canh-bao-gia/da-xem", async (c) => {
  if (!canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const body = await c.req.json<{ ds?: { id: number; doi_luc: string }[] }>().catch(() => null);
  if (!Array.isArray(body?.ds) || body.ds.length === 0 || body.ds.length > 500) return c.json({ error: "INVALID_BODY" }, 400);
  const so = await daXemCanhBaoGia(c.env.DB, c.req.param("id"), body.ds, c.get("user").email);
  if (so > 0) c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ da_xem: so });
});

// GET /api/phieu-xuat-kho/:id - chi tiet + dong don hang + log. Ap dung scopePxkNguoiNhanHang giong
// GET / (RA SOAT BAO MAT 2026-08-18) - tra 404 (khong phai 403) khi ngoai pham vi, tranh lo cho
// nguoi ngoai pham vi biet 1 ID PXK co that su ton tai hay khong.
phieuXuatKho.get("/:id", async (c) => {
  const id = c.req.param("id");
  const scope = scopePxkNguoiNhanHang(c);
  // SUA (2026-11-05, v1.443 - "tài khoản giám sát khi xem 1 đơn hàng, click vào mã phiếu xuất ... không hiện UI phiếu mà đẩy ra màn hình đơn hàng"):
  // pham vi xem DON cua GS / KTV (scopeDatMuaNguoiTao: don minh dat ho, email_gs = minh, khu vuc xem them...) rong hon pham vi PXK (theo nguoi nhan
  // hang) -> mo chi tiet don duoc nhung phieu chua don do tra 404. Chi tiet phieu: xem duoc them khi phieu chua >= 1 don minh XEM DUOC (danh sach
  // phieu giu nguyen pham vi cu).
  const scopeDon = scope ? scopeDatMuaNguoiTao(c) : null;
  const whereSql = "pxk.id = ?" + (scope
    ? ` AND ((1=1${scope.whereSql})${scopeDon ? ` OR EXISTS (SELECT 1 FROM phieu_xuat_kho_dong pdx JOIN dat_don_hang ddh ON ddh.id = pdx.dat_don_hang_id
         WHERE pdx.phieu_xuat_kho_id = pxk.id${scopeDon.whereSql})` : ""})`
    : "");
  const binds = [id, ...(scope?.binds ?? []), ...(scope && scopeDon ? scopeDon.binds : [])];
  const pxk = await c.env.DB.prepare(
    `SELECT pxk.*, pxk.trang_thai_hien_tai as trang_thai, ${ANH_DA_GHI_NHAN_SQL("pxk")} as anh_da_ghi_nhan, ${YEU_CAU_HD_PXK_SQL} as yeu_cau_hd,
       (SELECT ten_misa FROM doi_tac_cong_no WHERE ma_misa = pxk.doi_tac_ma) as doi_tac_ten,
       ${mienXuatHieuLucSql("pxk")} as mien_xuat_hieu_luc, ${mienTuKhuVucSql(khuVucHieuLucSql("pxk"))} as mien_khu_vuc,
       (SELECT ten FROM khu_vuc WHERE ma = pxk.khu_vuc_ma) as khu_vuc_tu_dong_ten, (SELECT ten FROM khu_vuc WHERE ma = pxk.khu_vuc_chon) as khu_vuc_chon_ten,
       CASE WHEN pxk.mien_xuat IS NOT NULL THEN (SELECT l.nguoi_xu_ly FROM phieu_xuat_kho_log l WHERE l.phieu_xuat_kho_id = pxk.id
         AND l.trang_thai = 'Da chuyen kho xuat' ORDER BY l.id DESC LIMIT 1) END as mien_xuat_nguoi_chuyen
     FROM phieu_xuat_kho pxk WHERE ${whereSql}`,
  )
    .bind(...binds)
    .first();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);

  // "Cho TN duyet" MOI NHAT tung dong dung de tinh han "Ly do cham" (xem lib/hanLyDoCham.ts) - hien
  // canh bao "qua han" ngay tren modal chi tiet PXK, truoc khi TN bam "Gui ke toan" bi chan cung o
  // POST /:id/log (xem duoi). SUA (phan hoi QA 2026-08-31, muc #5): them lan_giai_trinh_gan_nhat
  // (migration 0014) lam moc tinh han THAY vi "co ly_do_cham hay khong" (khoa vinh vien sau lan dau).
  const { results: donHang } = await c.env.DB.prepare(
    `SELECT ddh.*, lk.gia_ban as lk_gia_ban, lk.gia_tri_cong_no as lk_gia_tri_cong_no, lk.gia_du_phong as lk_gia_du_phong, lk.gia_eu as lk_gia_eu,
       ${VUOT_TRAN_GHI_CHU_SQL("ddh")} as vuot_tran_ghi_chu,
       (SELECT y.bo_phan FROM yeu_cau_huy_don y WHERE y.dat_don_hang_id = ddh.id AND y.trang_thai = 'Cho dong y') as yeu_cau_huy_bo_phan,
       CASE WHEN ddh.loai_don = 'tra_hang' THEN NULL ELSE (SELECT ngay_xu_ly FROM dat_don_hang_log WHERE dat_don_hang_id = ddh.id AND trang_thai = 'Cho TN duyet' ORDER BY id DESC LIMIT 1) END as cho_tn_duyet_at,
       CASE WHEN ddh.loai_don = 'tra_hang' THEN NULL ELSE (SELECT MAX(ngay_tao) FROM dat_don_hang_giai_trinh WHERE dat_don_hang_id = ddh.id) END as last_giai_trinh_at
     FROM phieu_xuat_kho_dong pxkd JOIN dat_don_hang ddh ON ddh.id = pxkd.dat_don_hang_id
     LEFT JOIN linh_kien lk ON lk.ma_linh_kien = ddh.ma_lk
     WHERE pxkd.phieu_xuat_kho_id = ?`,
  )
    .bind(id)
    .all<{ id: string; ly_do_cham: string | null; cho_tn_duyet_at: string | null; last_giai_trinh_at: string | null }>();
  // Muc #5: lich su giai trinh CHO CA CAC DONG trong phieu nay - phan hoi QA "hiện tại đang không thể
  // xem được lý do giải trình chậm của đơn trong PXK" - truoc day chi co field ly_do_cham don (1 dong
  // text moi nhat), gio tra ca lich su day du de FE hien theo tung dong don hang (nhom theo
  // dat_don_hang_id, xem cach dung o PhieuXuatKhoTab.tsx).
  const donHangIds = (donHang as { id: string }[]).map((d) => d.id);
  const tinhTien = await tinhToanPxk(c.env.DB, donHangIds);
  const giaiTrinhRows =
    donHangIds.length > 0
      ? (
          await c.env.DB.prepare(
            `SELECT id, dat_don_hang_id, noi_dung, nguoi_tao, ngay_tao FROM dat_don_hang_giai_trinh
             WHERE dat_don_hang_id IN (SELECT value FROM json_each(?)) ORDER BY id DESC`,
          )
            .bind(JSON.stringify(donHangIds))
            .all<{ id: number; dat_don_hang_id: string; noi_dung: string; nguoi_tao: string; ngay_tao: string }>()
        ).results
      : [];
  const { results: logs } = await c.env.DB.prepare("SELECT * FROM phieu_xuat_kho_log WHERE phieu_xuat_kho_id = ? ORDER BY id DESC").bind(id).all();
  // "Mau MISA de xuat" (them 2026-09-10) - de FE to mau noi bat 1 trong 3 nut tai MISA - xem
  // lib/misaExport.ts resolveMisaTemplateDeXuat.
  const misaTemplateDeXuat = await resolveMisaTemplateDeXuat(c.env, id);

  // Ly do gia ngoai le (v1.643): CHI van phong xem - KTV khong thay ly do noi bo.
  const ngoaiLe = laVanPhong(c.get("user")) ? await ngoaiLeCuaCacDon(c.env.DB, donHangIds) : new Map();

  const now = nowVN();
  const donHangWithFlag = (donHang as { id: string; ly_do_cham: string | null; cho_tn_duyet_at: string | null; last_giai_trinh_at: string | null }[]).map(
    (d) => {
      const mocThoiGian = mocTinhHanTn(d.last_giai_trinh_at, d.cho_tn_duyet_at);
      return {
        ...d,
        gia_ngoai_le: ngoaiLe.get(d.id) ?? null,
        tien_uoc_tinh: tinhTien.tienUocTinhTheoDong.get(d.id) ?? 0,
        // Co so chiet khau (v1.434): dong con tinh lai duoc -> lan tinh vua xong; dong da khoa -> moc da luu (ddh.ck_co_so).
        ck_co_so: tinhTien.coSoTheoDong.has(d.id) ? JSON.stringify(tinhTien.coSoTheoDong.get(d.id)) : (d as { ck_co_so?: string | null }).ck_co_so ?? null,
        qua_han_ly_do_cham: !!mocThoiGian && quaHanLyDoCham(mocThoiGian, now),
        giaiTrinh: (giaiTrinhRows as { dat_don_hang_id: string }[]).filter((g) => g.dat_don_hang_id === d.id),
      };
    },
  );

  // Quy du cua nguoi nhan hang + cac lan Ke toan duyet/tu choi khoan chuyen cua phieu (migration 0047).
  // Quy CUA PHIEU: phieu KH chuyen khoan -> "Quỹ KH chuyển khoản" (migration 0111), con lai quy du KTV.
  const pxkQ = pxk as { nguoi_nhan_hang?: string | null; quy_kh?: number | null };
  const quyDu = pxkQ.nguoi_nhan_hang ? await soDuQuy(c.env.DB, khoaQuy(pxkQ.nguoi_nhan_hang, pxkQ.quy_kh)) : 0;
  const { results: khoanChuyen } = await c.env.DB.prepare(
    `SELECT id, trang_thai, tong_phieu, da_thanh_toan_truoc, so_tien_can_chuyen, so_tien_thuc_nhan, ly_do_tu_choi, nguoi_duyet, duyet_luc, lich_su,
       thuc_nhan_goc, sua_luc, ly_do_sua, huy_luc, ly_do_huy
     FROM khoan_chuyen_tien WHERE phieu_xuat_kho_id = ? ORDER BY id DESC`,
  ).bind(id).all();

  return c.json({ phieuXuatKho: { ...pxk, duoc_doi_khu_vuc: await duocDoiKhuVucPxk(c, id), duoc_chuyen_don: await duocChuyenDonPxk(c, id), tien_bi_bot: await tienBiBotPxk(c.env.DB, id),
    duoc_tach_cho_hang: (await tachChoHangDuoc(c, id)).ok, phieu_cho_hang_lien_quan: await phieuChoHangLienQuan(c.env.DB, id),
    canh_bao_gia_ds: canKeToan(c) ? await canhBaoGiaCuaPhieu(c.env.DB, id) : [],
    mo_lai: await moLaiChoNguoiXem(c, pxk as { trang_thai_hien_tai?: string }, id) }, donHang: donHangWithFlag, tongTienUocTinh: tinhTien.total, logs, misaTemplateDeXuat, quyDu, khoanChuyen });
});

// "template" query param dung chung cho ca 2 endpoint misa-export ben duoi (them 2026-09-02, phan
// hoi "tạo 3 button, TN muốn tải mẫu nào thì tải") - TN/Ke toan bam 1 trong 3 nut mau tren UI, EP
// TOAN BO dong duoc xuat vao dung mau da chon (xem forceTemplate o lib/misaExport.ts). Khong truyen
// (hoac gia tri la) -> giu hanh vi tu dong resolveTemplate cu.
function parseMisaTemplate(c: Context<{ Bindings: Env }>): MisaTemplate | undefined {
  const raw = c.req.query("template");
  if (!raw) return undefined;
  return (MISA_TEMPLATES as readonly string[]).includes(raw) ? (raw as MisaTemplate) : undefined;
}

// GET /api/phieu-xuat-kho/:id/misa-export - du lieu de FE dung xay 1-3 sheet Excel (Xuat kho/Chuyen
// kho/Ban hang) import MISA CHO DUNG 1 PXK nay (nut o modal chi tiet PXK, canh o "Mã đơn hàng" - xem
// lib/misaExport.ts). Scope giong GET /:id (tra 404 khi ngoai pham vi).
phieuXuatKho.get("/:id/misa-export", async (c) => {
  if (!canDownloadMisa(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");
  const scope = scopePxkNguoiNhanHang(c);
  const whereSql = "pxk.id = ?" + (scope?.whereSql ?? "");
  const binds = [id, ...(scope?.binds ?? [])];
  const pxk = await c.env.DB.prepare(`SELECT pxk.id FROM phieu_xuat_kho pxk WHERE ${whereSql}`).bind(...binds).first<{ id: string }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);

  const result = await buildMisaExportSheets(c.env, [pxk.id], parseMisaTemplate(c));
  return c.json(result);
});

// Ma don hang (ma_xuat_kho) la UNIQUE (0001_init) - phieu DA HUY van giu ma cu nen truoc day tao/nhap lai CUNG ma cho phieu
// moi bi chan (bug 2026-09-30). Ma dang nam o phieu "Ke toan huy" -> GIAI PHONG: phieu huy tra ve ma = ID cua no (+ log ghi
// lai ma cu). Tra ve false neu ma dang thuoc 1 phieu CON HIEU LUC (van chan MA_XUAT_KHO_DA_TON_TAI).
async function giaiPhongMaPhieuHuy(db: D1Database, maXuatKho: string, phieuMoi: string, email: string): Promise<boolean> {
  const cu = await db.prepare("SELECT id, trang_thai_hien_tai FROM phieu_xuat_kho WHERE ma_xuat_kho = ? AND id != ?")
    .bind(maXuatKho, phieuMoi)
    .first<{ id: string; trang_thai_hien_tai: string | null }>();
  if (!cu) return true;
  if (cu.trang_thai_hien_tai !== "Ke toan huy") return false;
  await db.batch([
    db.prepare(
      "UPDATE phieu_xuat_kho SET ma_xuat_kho = id, ma_xuat_kho_xac_nhan = 0 WHERE id = ? AND NOT EXISTS (SELECT 1 FROM phieu_xuat_kho p2 WHERE p2.ma_xuat_kho = ? AND p2.id != ?)",
    ).bind(cu.id, cu.id, cu.id),
    db.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
      cu.id, "Da luu ma don hang", email, nowVN(), `Phiếu đã hủy — trả mã đơn hàng ${maXuatKho} để dùng cho phiếu ${phieuMoi}`,
    ),
  ]);
  const conTrung = await db.prepare("SELECT 1 FROM phieu_xuat_kho WHERE ma_xuat_kho = ? AND id != ?").bind(maXuatKho, phieuMoi).first();
  return !conTrung;
}

// PATCH /api/phieu-xuat-kho/:id/ma-xuat-kho - { ma_xuat_kho } TN nhap MA DON HANG THAT sau khi KTV
// da chuyen tien xong (Dot 2, muc C) - chi khi PXK con "Dang tao phieu" (chua gui ke toan). Dong bo
// lai dat_don_hang.ma_xuat_kho cua moi dong trong phieu cho khop (tra cuu nguoc dung ma that).
phieuXuatKho.patch("/:id/ma-xuat-kho", async (c) => {
  if (!canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");
  const body = await c.req.json<{ ma_xuat_kho: string }>();
  const maXuatKho = body.ma_xuat_kho?.trim();
  if (!maXuatKho) return c.json({ error: "MISSING_MA_XUAT_KHO" }, 400);

  // Doc thang cot mirror trang_thai_hien_tai - xem giai thich o comment "SUA 2026-09-14" dau file
  // (latestStatusExpr() da bi bo vi bi "log-only" pollution tu migration 0028 lam sai lech).
  const pxk = await c.env.DB.prepare("SELECT trang_thai_hien_tai as trang_thai FROM phieu_xuat_kho WHERE id = ?").bind(id).first<{ trang_thai: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if ((pxk.trang_thai ?? "Dang tao phieu") !== "Dang tao phieu") return c.json({ error: "INVALID_STATE" }, 409);

  const user = c.get("user");
  if (!(await giaiPhongMaPhieuHuy(c.env.DB, maXuatKho, id, user.email))) return c.json({ error: "MA_XUAT_KHO_DA_TON_TAI" }, 409);

  const now = nowVN();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE phieu_xuat_kho SET ma_xuat_kho = ?, ma_xuat_kho_xac_nhan = 1 WHERE id = ?").bind(maXuatKho, id),
    c.env.DB.prepare(
      "UPDATE dat_don_hang SET ma_xuat_kho = ?, updated_at = ? WHERE id IN (SELECT dat_don_hang_id FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ?)",
    ).bind(maXuatKho, now, id),
    // FIX (phan hoi QA 2026-08-31, muc #6): truoc day khong ghi log khi luu Ma don hang.
    // SUA (phan hoi nguoi dung 2026-09-13, muc 6: "log đang bị trùng tên của các giai đoạn") - dung
    // trang_thai LOG-ONLY rieng thay vi tai su dung pxk.trang_thai (luon la "Dang tao phieu" luc nay) -
    // xem migration 0028.
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
      id, "Da luu ma don hang", user.email, now, `Đã lưu mã đơn hàng: ${maXuatKho}`,
    ),
  ]);
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true });
});

// PATCH /api/phieu-xuat-kho/:id/ma-misa - { ma_misa } Ke toan dien tren CHINH PXK (Dot 2, muc D,
// thay the cho dien tung dong dat_don_hang.ma_misa cu) - chi khi PXK dang "Cho ke toan".
phieuXuatKho.patch("/:id/ma-misa", async (c) => {
  if (!canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");
  const body = await c.req.json<{ ma_misa: string }>();
  const maMisa = body.ma_misa?.trim();
  if (!maMisa) return c.json({ error: "MISSING_MA_MISA" }, 400);

  const pxk = await c.env.DB.prepare("SELECT trang_thai_hien_tai as trang_thai FROM phieu_xuat_kho WHERE id = ?").bind(id).first<{ trang_thai: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if (pxk.trang_thai !== "Cho ke toan") return c.json({ error: "INVALID_STATE" }, 409);

  const user = c.get("user");
  // FIX (phan hoi QA 2026-08-31, muc #6): truoc day khong ghi log khi luu Ma MISA.
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE phieu_xuat_kho SET ma_misa = ? WHERE id = ?").bind(maMisa, id),
    // SUA 2026-09-13 (xem giai thich o PATCH /:id/ma-xuat-kho phia tren): trang_thai log-only rieng
    // thay vi tai su dung pxk.trang_thai ("Cho ke toan").
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
      id, "Da luu ma MISA", user.email, nowVN(), `Đã lưu Mã MISA: ${maMisa}`,
    ),
  ]);
  return c.json({ ok: true });
});

// PATCH /api/phieu-xuat-kho/:id/mien-xuat - { mien_xuat: "bac" | "nam" | null, ghi_chu? } - TN/Ke toan CHUYEN kho xuat
// MB/MN cua CA phieu (chot 2026-10-07, xem lib/mienXuat.ts) khi phieu chua giao sang Kho ("Dang tao phieu"/"Cho ke
// toan"). Chon dung mien suy tu khu vuc (hoac null) = bo chuyen, luu NULL. Anh huong: file MISA (kho theo mien moi) +
// bo loc khu vuc cua TN/Kho/Ke toan (khuVucPxkWhereSql - phieu thay o CA khu vuc cu lan mien moi) + bao viec cho TN
// mien moi (chot 2026-10-15: nguoi chuyen van chiu trach nhiem theo doi phieu, TN mien moi duoc bao de cung xu ly).
phieuXuatKho.patch("/:id/mien-xuat", async (c) => {
  // + Kho (chot 2026-10-15 "cho phép kế toán + TN + kho sửa miền") - cung gioi han trang thai (truoc khi Ke toan chot giao Kho).
  if (!canTacNghiep(c) && !canKeToan(c) && !canKho(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");
  const body = await c.req.json<{ mien_xuat: string | null; ghi_chu?: string }>().catch(() => null);
  if (!body || (body.mien_xuat !== null && body.mien_xuat !== "bac" && body.mien_xuat !== "nam")) {
    return c.json({ error: "MIEN_XUAT_KHONG_HOP_LE" }, 400);
  }
  const pxk = await c.env.DB.prepare("SELECT trang_thai_hien_tai as trang_thai, mien_xuat, COALESCE(khu_vuc_chon, khu_vuc_ma) as khu_vuc_ma FROM phieu_xuat_kho WHERE id = ?")
    .bind(id)
    .first<{ trang_thai: string | null; mien_xuat: MienXuat | null; khu_vuc_ma: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if (!MIEN_XUAT_SUA_DUOC.includes(pxk.trang_thai ?? "Dang tao phieu")) return c.json({ error: "DA_GUI_KHO" }, 409);

  const mienKhuVuc = mienTuMaKhuVuc(pxk.khu_vuc_ma);
  const moi: MienXuat | null = body.mien_xuat === mienKhuVuc ? null : (body.mien_xuat as MienXuat | null);
  if (moi === pxk.mien_xuat) return c.json({ ok: true, mien_xuat: moi, khong_doi: true });

  const nhan = (m: MienXuat | null) => (m ? MIEN_XUAT_LABEL[m] : "chưa xác định");
  const tu = pxk.mien_xuat ?? mienKhuVuc;
  const den = moi ?? mienKhuVuc;
  const lyDo = body.ghi_chu?.trim();
  const ghiChu = `Chuyển kho xuất: ${nhan(tu)} → ${nhan(den)}${moi === null ? " (theo khu vực)" : ""}${lyDo ? ` — ${lyDo}` : ""}`;
  const user = c.get("user");
  // CAS: trang thai + mien cu khong doi giua luc doc va ghi (Ke toan chot xong cung luc -> khong chuyen nua).
  const upd = await c.env.DB.prepare(
    `UPDATE phieu_xuat_kho SET mien_xuat = ? WHERE id = ? AND COALESCE(trang_thai_hien_tai, 'Dang tao phieu') IN (${MIEN_XUAT_SUA_DUOC.map(() => "?").join(",")}) AND mien_xuat IS ?`,
  )
    .bind(moi, id, ...MIEN_XUAT_SUA_DUOC, pxk.mien_xuat)
    .run();
  if (!upd.meta.changes) return c.json({ error: "CONFLICT" }, 409);
  await c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, 'Da chuyen kho xuat', ?, ?, ?)")
    .bind(id, user.email, nowVN(), ghiChu)
    .run();
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  // Bao viec cho TN co Khu vuc (user_khu_vuc) thuoc mien DUOC CHUYEN TOI (tru nguoi chuyen) - chi khi thuc su chuyen
  // sang mien khac mien cua khu vuc (bo chuyen ve theo khu vuc = phieu ve lai TN cu, khong bao).
  if (moi !== null) {
    c.executionCtx.waitUntil(
      (async () => {
        const { results } = await c.env.DB.prepare(
          `SELECT DISTINCT u.email FROM users u JOIN user_khu_vuc ukv ON ukv.user_email = u.email
           WHERE u.la_tac_nghiep = 1 AND u.bi_khoa = 0 AND u.email != ? AND ${mienTuKhuVucSql("ukv.khu_vuc_ma")} = ?`,
        )
          .bind(user.email, moi)
          .all<{ email: string }>();
        if (results.length === 0) return;
        const tenNguoiChuyen = (await tenNguoiMap(c.env.DB, [user.email])).get(user.email) ?? user.email;
        await notifyWorkflowTask(c.env, c.env.DB, {
          cat1Emails: results.map((r) => r.email),
          otherRoles: [],
          emailGsList: [],
          pastActors: [],
          title: "Phiếu chuyển kho xuất",
          body: `Phiếu ${id} được chuyển kho xuất sang ${nhan(moi)} bởi ${tenNguoiChuyen} (người chuyển chịu trách nhiệm theo dõi)${lyDo ? ` — ${lyDo}` : ""}`,
          linkType: "phieu_xuat_kho",
          linkId: id,
        });
      })(),
    );
  }
  return c.json({ ok: true, mien_xuat: moi });
});

// PATCH /api/phieu-xuat-kho/:id/khu-vuc - { khu_vuc_ma, ghi_chu? } - KHO chon lai khu vuc cho phieu SAI khu vuc (chot
// 2026-10-07, migration 0071): ghi khu_vuc_chon cho CA phieu + moi don trong phieu (chon dung khu vuc tu tinh = bo chon,
// luu NULL) -> bo loc khu vuc (khuVucSetWhereSql) chi con khop khu vuc moi: Kho/Ke toan/TN khu vuc do thay phieu + don,
// khu vuc cu khong con thay mac dinh. Xoa luon chuyen kho xuat cua TN (mien_xuat) - mien theo khu vuc moi (file MISA cung
// vay). Duoc doi khi phieu chua dong.
phieuXuatKho.patch("/:id/khu-vuc", async (c) => {
  // + TN / Ke toan (chot 2026-10-15) + TBP / Giam sat / nguoi tao don ho (2026-10-22) - cung dieu kien phieu chua dong.
  const id = c.req.param("id");
  if (!(await duocDoiKhuVucPxk(c, id))) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const body = await c.req.json<{ khu_vuc_ma: string; ghi_chu?: string }>().catch(() => null);
  const ma = body?.khu_vuc_ma?.trim();
  if (!ma) return c.json({ error: "MISSING_KHU_VUC" }, 400);
  const kv = await c.env.DB.prepare("SELECT ma, ten FROM khu_vuc WHERE ma = ?").bind(ma).first<{ ma: string; ten: string }>();
  if (!kv) return c.json({ error: "KHU_VUC_KHONG_TON_TAI" }, 400);
  const pxk = await c.env.DB.prepare(
    `SELECT trang_thai_hien_tai as trang_thai, khu_vuc_ma, khu_vuc_chon, mien_xuat,
       (SELECT ten FROM khu_vuc WHERE ma = COALESCE(phieu_xuat_kho.khu_vuc_chon, phieu_xuat_kho.khu_vuc_ma)) as ten_cu
     FROM phieu_xuat_kho WHERE id = ?`,
  )
    .bind(id)
    .first<{ trang_thai: string | null; khu_vuc_ma: string | null; khu_vuc_chon: string | null; mien_xuat: string | null; ten_cu: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if (pxk.trang_thai && (TRANG_THAI_DONG as readonly string[]).includes(pxk.trang_thai)) return c.json({ error: "PHIEU_DA_DONG" }, 409);

  const moi = ma === pxk.khu_vuc_ma ? null : ma;
  if (moi === pxk.khu_vuc_chon && !pxk.mien_xuat) return c.json({ ok: true, khu_vuc_chon: moi, khong_doi: true });

  const user = c.get("user");
  // CAS: khu vuc chon + trang thai khong doi giua luc doc va ghi.
  const upd = await c.env.DB.prepare(
    "UPDATE phieu_xuat_kho SET khu_vuc_chon = ?, mien_xuat = NULL WHERE id = ? AND khu_vuc_chon IS ? AND trang_thai_hien_tai IS ?",
  )
    .bind(moi, id, pxk.khu_vuc_chon, pxk.trang_thai)
    .run();
  if (!upd.meta.changes) return c.json({ error: "CONFLICT" }, 409);
  const lyDo = body?.ghi_chu?.trim();
  const ghiChu = `Chuyển khu vực phiếu: ${pxk.ten_cu ?? pxk.khu_vuc_chon ?? pxk.khu_vuc_ma ?? "?"} → ${kv.ten}${moi === null ? " (khu vực tự động)" : ""}${pxk.mien_xuat ? " — bỏ chuyển kho xuất cũ" : ""}${lyDo ? ` — ${lyDo}` : ""}`;
  const r = await c.env.DB.batch([
    c.env.DB.prepare("UPDATE dat_don_hang SET khu_vuc_chon = ? WHERE id IN (SELECT dat_don_hang_id FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ?)").bind(moi, id),
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, 'Da chuyen khu vuc', ?, ?, ?)").bind(
      id, user.email, nowVN(), ghiChu,
    ),
  ]);
  // Xet lai ton kho CA 2 CHIEU cho moi don trong phieu theo khu vuc moi (chot 2026-10-22, xetLaiTonKhiDoiKhuVuc): don "Cho thanh toan"
  // du -> tu duyet; don "TN da duyet" thieu -> roi phieu mang theo tien, "Cho hang" + ticket (chi khi phieu "Dang tao phieu" + Ke toan chua
  // chot tien - con lai giu nguyen, tra `giu_nguyen` de nguoi doi biet).
  const { results: donTrongPhieu } = await c.env.DB.prepare("SELECT dat_don_hang_id AS id FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ?")
    .bind(id).all<{ id: string }>();
  const xet = await xetLaiTonKhiDoiKhuVuc(c.env, c.env.DB, donTrongPhieu.map((d) => d.id), user.email,
    `phiếu ${id} chuyển khu vực ${pxk.ten_cu ?? pxk.khu_vuc_chon ?? pxk.khu_vuc_ma ?? "?"} → ${kv.ten}`, (p) => c.executionCtx.waitUntil(p));
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true, khu_vuc_chon: moi, so_don: r[0].meta.changes ?? 0, tu_duyet: xet.tuDuyet, cho_hang: xet.choHang, giu_nguyen: xet.giuNguyen });
});

// PATCH /api/phieu-xuat-kho/:id/da-in-phieu - { da_in_phieu } - co PHU rieng cua Kho de theo doi phieu
// nao da in/chua in luc chuan bi giao hang (phan hoi 2026-09-24: "ở giai đoạn chờ kho gửi hàng cho ktv,
// thêm 1 trạng thái phụ là đã in phiếu/ chưa in phiếu... chỉ là trạng thái phụ để theo dõi, không thay
// đổi luồng công việc") - KHONG gate theo trang_thai_hien_tai (chi la co theo doi, khong phai buoc
// workflow), KHONG ghi phieu_xuat_kho_log (qua nho/co the bam nham lai nhieu lan, khong phai 1 "lich su
// xu ly" dang luu).
phieuXuatKho.patch("/:id/da-in-phieu", async (c) => {
  if (!canKho(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");
  const body = await c.req.json<{ da_in_phieu: boolean }>();
  const pxk = await c.env.DB.prepare("SELECT id FROM phieu_xuat_kho WHERE id = ?").bind(id).first();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  await c.env.DB.prepare("UPDATE phieu_xuat_kho SET da_in_phieu = ? WHERE id = ?").bind(body.da_in_phieu ? 1 : 0, id).run();
  return c.json({ ok: true });
});

// POST /api/phieu-xuat-kho/:id/anh-bien-ban - upload BINARY THO (Content-Type = mime anh) len Google
// Drive (Dot 2, muc F) - CHI nguoi_nhan_hang duoc upload (khong tinh Admin - anh bien ban phai dung
// nguoi thuc te chup), chi khi PXK dang "Dang gui KTV". Khong bat buoc goi truoc "KTV da nhan".
phieuXuatKho.post("/:id/anh-bien-ban", async (c) => {
  const id = c.req.param("id");
  const user = c.get("user");
  const pxk = await c.env.DB.prepare(
    "SELECT nguoi_nhan_hang, trang_thai_hien_tai as trang_thai FROM phieu_xuat_kho WHERE id = ?",
  )
    .bind(id)
    .first<{ nguoi_nhan_hang: string | null; trang_thai: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if (user.email !== pxk.nguoi_nhan_hang) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  if (pxk.trang_thai !== "Dang gui KTV") return c.json({ error: "INVALID_STATE" }, 409);

  // Dinh dang / <= 10MB / <= 20 anh/ngay/tai khoan + tai len Drive - xem lib/anhUpload.ts.
  const uploaded = await nhanAnhTaiLen(c, (ext) => `bien-ban-${id}-${Date.now()}.${ext}`);
  if (uploaded instanceof Response) return uploaded;

  // FIX (phan hoi QA 2026-08-31, muc #6): truoc day khong ghi log khi tai anh bien ban.
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE phieu_xuat_kho SET anh_bien_ban_url = ? WHERE id = ?").bind(uploaded.thumbnailUrl, id),
    // SUA 2026-09-13 (xem giai thich o PATCH /:id/ma-xuat-kho phia tren): trang_thai log-only rieng
    // thay vi tai su dung pxk.trang_thai ("Dang gui KTV").
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
      id, "Da tai anh bien ban", user.email, nowVN(), "Đã tải ảnh biên bản giao nhận",
    ),
  ]);
  return c.json({ ok: true, url: uploaded.thumbnailUrl, han_muc_anh: uploaded.hanMucAnh });
});

// POST /api/phieu-xuat-kho/:id/bang-chung-chuyen-tien - upload BINARY THO anh bang chung chuyen
// tien len Google Drive (phan hoi 2026-08-19: "cho phép upload ảnh") - CUNG dieu kien quyen/trang
// thai voi nhanh "KTV da chuyen" o PATCH /:id/chuyen-tien phia tren (chi nguoi_nhan_hang hoac Admin,
// chi khi dang "Cho KTV chuyen"), CHI upload anh va tra URL - client tu goi PATCH /:id/chuyen-tien
// sau do de thuc su chuyen trang thai (giong 2 buoc cua "Ma xuat kho"), tranh 1 endpoint lam 2 viec.
phieuXuatKho.post("/:id/bang-chung-chuyen-tien", async (c) => {
  const id = c.req.param("id");
  const user = c.get("user");
  const pxk = await c.env.DB.prepare("SELECT trang_thai_chuyen_tien, nguoi_nhan_hang, bang_chung_chuyen_tien_anh FROM phieu_xuat_kho WHERE id = ?")
    .bind(id)
    .first<{ trang_thai_chuyen_tien: string | null; nguoi_nhan_hang: string | null; bang_chung_chuyen_tien_anh: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  // Toi da 5 anh / phieu (2026-09-29) - tinh tren anh DA LUU; anh vua tai chua xac nhan client tu gioi han.
  if (docAnhBangChung(pxk.bang_chung_chuyen_tien_anh).length >= MAX_ANH_BANG_CHUNG) return c.json({ error: "QUA_SO_ANH_BANG_CHUNG" }, 400);
  // FIX (bao cao 2026-08-26: "Vai trò TN thử up hình ảnh bằng chứng chuyển tiền thì bị báo lỗi") -
  // truoc day CHI KTV (nguoi_nhan_hang that su) hoac Admin upload duoc, nhung thuc te KTV thuong gui
  // anh chuyen khoan qua Zalo/tin nhan roi TN (nguoi xu ly PXK) up HO len he thong, khong tu dang
  // nhap upload. Them dieu kien canTacNghiep(c) (la_tac_nghiep hoac Admin, dung cung dinh nghia voi
  // moi noi khac trong file nay) vao truong hop duoc phep.
  // SUA (phan hoi nguoi dung 04/09/2026: "bước 1: KTV xác nhận thông tin chuyển tiền (hoặc TN/Kế
  // toán xác nhận hộ)") - them canKeToan(c) vao danh sach duoc phep xac nhan ho, giu nguyen TN/Admin/
  // chinh KTV nhu cu.
  if (!(await duocXacNhanChuyenTienHo(c, id, pxk.nguoi_nhan_hang))) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  if (pxk.trang_thai_chuyen_tien !== "Cho KTV chuyen") return c.json({ error: "INVALID_STATE" }, 409);

  // Dinh dang / <= 10MB / <= 20 anh/ngay/tai khoan + tai len Drive - xem lib/anhUpload.ts.
  const uploaded = await nhanAnhTaiLen(c, (ext) => `bang-chung-chuyen-tien-${id}-${Date.now()}.${ext}`);
  if (uploaded instanceof Response) return uploaded;
  return c.json({ ok: true, url: uploaded.thumbnailUrl, han_muc_anh: uploaded.hanMucAnh });
});

// POST /api/phieu-xuat-kho/:id/chuyen-tien - { so_tien } TN (tao moi hoac dat lai) 1 khoan can KTV
// chuyen - dua PXK ve "Cho KTV chuyen", xoa bang chung/ngay cu (neu dang dat lai sau khi bi tu choi).
phieuXuatKho.post("/:id/chuyen-tien", async (c) => {
  if (!canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");

  const pxk = await c.env.DB.prepare("SELECT id FROM phieu_xuat_kho WHERE id = ?").bind(id).first<{ id: string }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);

  const ketQuaTaiTinh = await taiTinhPxk(c.env.DB, id);
  if (ketQuaTaiTinh.total <= 0) return c.json({ error: "MISSING_SO_TIEN" }, 400);

  // FIX (phan hoi QA 2026-08-31, muc #6): truoc day chi UPDATE, khong ghi log - "Lich su xu ly"
  // khong the hien duoc thoi diem TN yeu cau chuyen tien. trang_thai cua dong log dung LAI trang thai
  // CHINH hien tai cua phieu (CHECK constraint chi cho 8-9 gia tri workflow chinh, khong co "buoc con"
  // rieng cho chuyen tien) - ghi_chu la noi mo ta THAT SU hanh dong nay lam gi.
  const user = c.get("user");
  const now = nowVN();
  await c.env.DB.batch([
    c.env.DB.prepare(
      // GIU bang chung cu (2026-09-29) - KTV bo sung anh neu can roi xac nhan lai.
      "UPDATE phieu_xuat_kho SET so_tien_can_chuyen = ?, trang_thai_chuyen_tien = 'Cho KTV chuyen', ngay_ktv_chuyen = NULL WHERE id = ?",
    ).bind(ketQuaTaiTinh.total, id),
    // SUA 2026-09-13 (xem giai thich o PATCH /:id/ma-xuat-kho phia tren): trang_thai log-only rieng
    // thay vi tai su dung pxk.trang_thai.
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
      id, "Da yeu cau KTV chuyen tien", user.email, now, `Yêu cầu KTV chuyển ${ketQuaTaiTinh.total.toLocaleString("vi-VN")}đ`,
    ),
  ]);
  await canBangPxk(c.env.DB, id, user.email); // tru quy du (du thi tu thanh toan)
  // FIX (phat hien 04/09/2026 khi kiem thu bao cao Toc do xu ly): thieu bump version domain
  // "dat_mua_lk" - GET /bao-cao-toc-do/xep-hang (cachedReport) khong bao gio thay du lieu chuyen tien
  // moi neu khong co 1 ghi khac (vd duyet don) tinh co xay ra gan do de tu bump ho. Them dung pattern
  // 3 endpoint khac trong file nay da lam (POST /, PATCH /:id/ma-xuat-kho, POST /:id/log).
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true }, 201);
});

// PATCH /api/phieu-xuat-kho/:id/chuyen-tien - { trang_thai: "KTV da chuyen" | "TN da duyet",
// bang_chung_chuyen_tien_url? } - KTV dinh bang chung (CHI DUNG nguoi_nhan_hang cua chinh PXK do,
// hoac Admin/TN/Ke toan xac nhan thay - RA SOAT BAO MAT 2026-08-18 phan hoi Codex: truoc day KHONG
// check gi ca, bat ky tai khoan da duyet nao cung PATCH duoc trang thai "da chuyen tien" kem link
// bang chung tuy y cho PXK cua nguoi khac), hoac Ke toan duyet lai bang chung da dinh (buoc nay CHUYEN
// TU TN SANG KE TOAN 04/09/2026 - xem nhanh "TN da duyet" ben duoi, gia tri DB giu nguyen ten cu).
phieuXuatKho.patch("/:id/chuyen-tien", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{
    trang_thai: string; bang_chung_chuyen_tien_url?: string; bang_chung_chuyen_tien_anh?: string[]; bang_chung_chuyen_tien_ghi_chu?: string;
    ly_do_tu_choi?: string; so_tien_thuc_nhan?: number; bang_chung_tien_doc?: Record<string, unknown>; rut_lai?: boolean;
  }>();
  const pxk = await c.env.DB.prepare(
    "SELECT trang_thai_hien_tai, trang_thai_chuyen_tien, nguoi_nhan_hang, bang_chung_tien_doc, gia_doi FROM phieu_xuat_kho WHERE id = ?",
  ).bind(id).first<{ trang_thai_hien_tai: string | null; trang_thai_chuyen_tien: string | null; nguoi_nhan_hang: string | null; bang_chung_tien_doc: string | null; gia_doi: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  const now = nowVN();
  // FIX (phan hoi QA 2026-08-31, muc #6): 2 nhanh duoi day truoc chi UPDATE, khong ghi
  // phieu_xuat_kho_log - xem giai thich chung o POST /:id/chuyen-tien phia tren.

  if (body.trang_thai === "KTV da chuyen") {
    const user = c.get("user");
    // FIX (bao cao 2026-08-26, cung ly do voi POST /:id/bang-chung-chuyen-tien o duoi): cho phep TN
    // (canTacNghiep) xac nhan ho buoc nay - KTV thuong gui anh/tin nhan qua kenh khac, TN la nguoi
    // thao tac tren he thong thay vi tu KTV dang nhap.
    // SUA (phan hoi nguoi dung 04/09/2026): them canKeToan(c) - xem giai thich o POST
    // /:id/bang-chung-chuyen-tien phia tren.
    if (!(await duocXacNhanChuyenTienHo(c, id, pxk.nguoi_nhan_hang))) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    if (pxk.trang_thai_chuyen_tien !== "Cho KTV chuyen") return c.json({ error: "INVALID_STATE" }, 409);
    // migration 0091 (phan hoi 2026-08-19: "cho phép upload ảnh hoặc ghi chú thông tin chuyển
    // tiền") - bat buoc CO IT NHAT 1 trong 2 (anh that qua Drive HOAC ghi chu van ban), khong con
    // bat buoc rieng URL nhu truoc.
    // Nhieu anh (2026-09-29): `bang_chung_chuyen_tien_anh` = DANH SACH DAY DU sau khi KTV them/bo (anh cu + moi);
    // client cu chi gui 1 `bang_chung_chuyen_tien_url` -> coi la danh sach 1 anh.
    const anh = [...new Set((Array.isArray(body.bang_chung_chuyen_tien_anh) ? body.bang_chung_chuyen_tien_anh : [body.bang_chung_chuyen_tien_url ?? ""])
      .map((u) => (typeof u === "string" ? u.trim() : "")).filter(Boolean))];
    if (anh.length > MAX_ANH_BANG_CHUNG) return c.json({ error: "QUA_SO_ANH_BANG_CHUNG" }, 400);
    // CHI link Drive do chinh /:id/bang-chung-chuyen-tien tra ve - anh ngoai co the bi doi noi dung sau khi Ke toan duyet.
    if (anh.some((u) => !laUrlAnhDrive(u))) return c.json({ error: "INVALID_URL" }, 400);
    if (anh.length === 0 && !body.bang_chung_chuyen_tien_ghi_chu?.trim()) {
      return c.json({ error: "MISSING_BANG_CHUNG" }, 400);
    }
    // So tien may KTV tu doc tren tung anh (migration 0051, chi de canh bao Ke toan): giu so cu cua anh con dinh kem,
    // ghi de bang so client gui (chi nhan anh dang dinh kem, so nguyen 0..5 ty hoac null = khong doc duoc).
    const tienDoc = locTienDocAnh(pxk.bang_chung_tien_doc, body.bang_chung_tien_doc, anh);
    await c.env.DB.batch([
      c.env.DB.prepare(
        // Xoa ly do Ke toan tu choi (migration 0046) - KTV da xu ly lai, lich su con trong log.
        "UPDATE phieu_xuat_kho SET trang_thai_chuyen_tien = 'KTV da chuyen', gia_doi = CASE WHEN gia_doi IS NOT NULL THEN json_set(gia_doi, '$.xong', 1) END, bang_chung_chuyen_tien_url = ?, bang_chung_chuyen_tien_anh = ?, bang_chung_chuyen_tien_ghi_chu = ?, bang_chung_tien_doc = ?, ngay_ktv_chuyen = ?, ly_do_tu_choi_chuyen_tien = NULL, tu_choi_chuyen_tien_luc = NULL WHERE id = ?",
      ).bind(anh[0] ?? null, anh.length > 0 ? JSON.stringify(anh) : null, body.bang_chung_chuyen_tien_ghi_chu?.trim() || null, tienDoc, now, id),
      // SUA 2026-09-13 (xem giai thich o PATCH /:id/ma-xuat-kho phia tren): trang_thai log-only rieng
      // thay vi tai su dung logTrangThai (trang_thai chinh hien tai cua phieu).
      c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
        id, "Da dinh bang chung chuyen tien", user.email, now, anh.length > 0 ? `Đã đính ${anh.length} ảnh bằng chứng${body.bang_chung_chuyen_tien_ghi_chu?.trim() ? " + ghi chú" : ""} chuyển tiền` : "Đã đính ghi chú chuyển tiền",
      ),
    ]);
    // Bao Ke toan "cho duyet chuyen tien" (phan hoi 2026-09-05) - buoc 2 gio la Ke toan duyet (xem
    // nhanh "TN da duyet" ben duoi, ten bien giu nguyen theo gia tri DB cu).
    c.executionCtx.waitUntil(
      (async () => {
        const emailGsList = await emailGsListForPxk(c.env.DB, id);
        const [cat1Emails, pastActors] = await Promise.all([
          emailsForRoleOrQC(c.env.DB, "la_ke_toan", emailGsList),
          pastActorsFor(c.env.DB, "phieu_xuat_kho_log", "phieu_xuat_kho_id", id, user.email),
        ]);
        await notifyWorkflowTask(c.env, c.env.DB, {
          cat1Emails,
          otherRoles: PXK_ROLES.filter((r) => r !== "la_ke_toan"),
          emailGsList,
          pastActors,
          title: "Phiếu xuất kho",
          body: `PXK ${id} đang chờ bạn duyệt chuyển tiền`,
          linkType: "phieu_xuat_kho",
          linkId: id,
        });
      })(),
    );
  } else if (body.trang_thai === "TN da duyet") {
    // SUA (phan hoi nguoi dung 04/09/2026: "Bước 2: 'Kế toán duyệt chuyển tiền'") - nguoi duyet buoc
    // cuoi chuyen tu TN sang Ke toan (gate doi canTacNghiep -> canKeToan). GIU NGUYEN gia tri DB
    // "TN da duyet" (khong doi CHECK constraint/khong migration - xem cac noi doc gia tri nay:
    // MISSING_CHUYEN_TIEN_APPROVED phia tren, misaExport.ts phuong_thuc_thanh_toan, GET /bao-cao-tong-the),
    // chi doi AI duoc phep thuc hien hanh dong nay.
    if (!canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    if (pxk.trang_thai_chuyen_tien !== "KTV da chuyen") return c.json({ error: "INVALID_STATE" }, 409);
    // QUY DU (2026-09-29, migration 0047): Ke toan nhap SO TIEN THUC NHAN - du vao quy, thieu thi phieu ve "Cho KTV
    // chuyen" so con thieu (chot nguoi dung). Client cu khong gui -> coi nhu nhan dung so con phai chuyen.
    const user = c.get("user");
    let thucNhan = body.so_tien_thuc_nhan;
    if (thucNhan == null) thucNhan = Math.max((await tienPhieuVaQuy(c.env.DB, id)).conPhaiChuyen, tienDaBaoChuyen(pxk.gia_doi));
    // Thuc nhan 0d CHI hop le khi phieu da duoc tra du (bang quy du) - Ke toan chi xac nhan, khong co tien moi.
    const conPhaiChuyen = (await tienPhieuVaQuy(c.env.DB, id)).conPhaiChuyen;
    if (!Number.isInteger(thucNhan) || thucNhan < 0 || (thucNhan === 0 && conPhaiChuyen > 0) || thucNhan > 10_000_000_000) {
      return c.json({ error: "INVALID_SO_TIEN_THUC_NHAN" }, 400);
    }
    let ketQua;
    try {
      ketQua = await duyetKhoanChuyen(c.env.DB, id, thucNhan, user.email);
    } catch {
      return c.json({ error: "STATE_CHANGED" }, 409); // vua co nguoi duyet/tu choi/doi tien phieu nay
    }
    if (!ketQua) return c.json({ error: "NOT_FOUND" }, 404);
    await khoaDonGiaPxk(c.env.DB, id); // Ke toan duyet du tien = khoa tien -> luu don gia tung dong (TDH-065)
    // Tu dong duyet 100% (chot 2026-10-14): phieu da du tien -> don "Cho thanh toan" (thieu hang) trong phieu kiem tra ton lai: du ->
    // tu duyet, van thieu -> roi phieu mang theo tien sang "Cho hang" (mo ticket cho Kho).
    if (ketQua.conThieu === 0) await xuLyDonChoThanhToan(c.env, c.env.DB, id, user.email, (p) => c.executionCtx.waitUntil(p));
    // Bao KTV ket qua (du vao quy / con thieu phai chuyen bo sung).
    const tienVnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;
    const du = Math.max(0, thucNhan - ketQua.canChuyen);
    const noiDung = ketQua.conThieu > 0
      ? `PXK ${id}: Kế toán xác nhận nhận ${tienVnd(thucNhan)}, còn thiếu ${tienVnd(ketQua.conThieu)} — vui lòng chuyển bổ sung`
      : `PXK ${id}: Kế toán đã xác nhận nhận ${tienVnd(thucNhan)}` + (du > 0 ? `, dư ${tienVnd(du)} vào quỹ (quỹ còn ${tienVnd(ketQua.soDuQuy)})` : "");
    c.executionCtx.waitUntil(
      (async () => {
        const emailGsList = await emailGsListForPxk(c.env.DB, id);
        const pastActors = await pastActorsFor(c.env.DB, "phieu_xuat_kho_log", "phieu_xuat_kho_id", id, user.email);
        await notifyWorkflowTask(c.env, c.env.DB, {
          cat1Emails: pxk.nguoi_nhan_hang ? [pxk.nguoi_nhan_hang] : [],
          otherRoles: [],
          emailGsList,
          pastActors,
          title: "Phiếu xuất kho",
          body: noiDung,
          linkType: "phieu_xuat_kho",
          linkId: id,
        });
      })(),
    );
    c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
    return c.json({ ok: true, ...ketQua });
  } else if (body.trang_thai === "Cho KTV chuyen" && body.rut_lai === true) {
    // KTV RUT LAI xac nhan de sua / huy anh bang chung up nham (chot 2026-10-21, "thêm nút hủy ảnh bằng chứng khi ktv up ảnh xong nhưng
    // bị up nhầm (trước khi kế toán duyệt)"): "KTV da chuyen" -> "Cho KTV chuyen", GIU anh + ghi chu (form hien lai, bo anh bang ✕ roi
    // "Đã chuyển" lai). Cung nguoi duoc xac nhan (duocXacNhanChuyenTienHo); KHONG ghi so khoan_chuyen_tien, khong bat ly do, khong bao ai.
    const user = c.get("user");
    if (!(await duocXacNhanChuyenTienHo(c, id, pxk.nguoi_nhan_hang))) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    if (pxk.trang_thai_chuyen_tien !== "KTV da chuyen" || pxk.trang_thai_hien_tai === "Ke toan huy") return c.json({ error: "INVALID_STATE" }, 409);
    try {
      await c.env.DB.batch([
        lenhKhoaTrangThaiChuyenTien(c.env.DB, id, "KTV da chuyen"), // chan bam 2 lan / Ke toan vua duyet
        c.env.DB.prepare("UPDATE phieu_xuat_kho SET trang_thai_chuyen_tien = 'Cho KTV chuyen', ngay_ktv_chuyen = NULL WHERE id = ?").bind(id),
        c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
          id, "Da yeu cau KTV chuyen tien", user.email, now, "Rút lại xác nhận đã chuyển để sửa / hủy ảnh bằng chứng (trước khi Kế toán duyệt)",
        ),
      ]);
    } catch {
      return c.json({ error: "STATE_CHANGED" }, 409);
    }
    await canBangPxk(c.env.DB, id, user.email, { khiTraDu: "giu" });
  } else if (body.trang_thai === "Cho KTV chuyen") {
    // KE TOAN TU CHOI / DAY LAI (2026-09-29, migration 0046, phan hoi "bổ sung chức năng đẩy lại các trường hợp sai
    // tiền, thiếu bằng chứng... khi đẩy sẽ cho phép tạo ghi chú lý do từ chối") - "KTV da chuyen" -> "Cho KTV chuyen",
    // bat buoc ly do. GIU anh + ghi chu KTV da gui (KTV bo/them anh roi xac nhan lai - cung co che khi tong tien doi);
    // ly do hien cho KTV/TN o khoi "Chuyển tiền" toi khi KTV xac nhan chuyen lai.
    // + TN (chot 2026-09-30, phan hoi "cho phép tác nghiệp đẩy trạng thái lùi lại sau khi KTV xác nhận đã chuyển tiền - KTV
    // xác nhận nhầm hoặc thiếu tiền"): cung duong nay nhung KHONG ghi vao so khoan_chuyen_tien (so do la quyet dinh cua Ke
    // toan) - log 'Da yeu cau KTV chuyen tien' ghi ro TN; ly do luu kem tien to "(TN)".
    const laKeToanDay = canKeToan(c);
    if (!laKeToanDay && !canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    // Phieu da huy -> khong day lai (tranh bao KTV chuyen tien cho phieu khong con hieu luc).
    if (pxk.trang_thai_chuyen_tien !== "KTV da chuyen" || pxk.trang_thai_hien_tai === "Ke toan huy") return c.json({ error: "INVALID_STATE" }, 409);
    const lyDoNhap = body.ly_do_tu_choi?.trim();
    if (!lyDoNhap) return c.json({ error: "MISSING_LY_DO" }, 400);
    const lyDo = laKeToanDay ? lyDoNhap : `(TN) ${lyDoNhap}`;
    const user = c.get("user");
    const pxkDay = await c.env.DB.prepare(
      "SELECT id, nguoi_nhan_hang, so_tien_can_chuyen, da_thanh_toan, bang_chung_chuyen_tien_anh, bang_chung_chuyen_tien_ghi_chu, ngay_ktv_chuyen, bang_chung_tien_doc FROM phieu_xuat_kho WHERE id = ?",
    ).bind(id).first<{
      id: string; nguoi_nhan_hang: string | null; so_tien_can_chuyen: number | null; da_thanh_toan: number;
      bang_chung_chuyen_tien_anh: string | null; bang_chung_chuyen_tien_ghi_chu: string | null; ngay_ktv_chuyen: string | null;
      bang_chung_tien_doc: string | null;
    }>();
    try {
      await c.env.DB.batch([
        lenhKhoaTrangThaiChuyenTien(c.env.DB, id, "KTV da chuyen"), // chan bam 2 lan
        // So quan ly chuyen tien (migration 0047) ghi ca lan tu choi.
        ...(laKeToanDay && pxkDay?.nguoi_nhan_hang ? [lenhGhiKhoanTuChoi(c.env.DB, { ...pxkDay, nguoi_nhan_hang: pxkDay.nguoi_nhan_hang }, lyDo, user.email, now)] : []),
        c.env.DB.prepare(
          "UPDATE phieu_xuat_kho SET trang_thai_chuyen_tien = 'Cho KTV chuyen', gia_doi = NULL, ngay_ktv_chuyen = NULL, ly_do_tu_choi_chuyen_tien = ?, tu_choi_chuyen_tien_luc = ?, tu_choi_da_doc_luc = NULL WHERE id = ?",
        ).bind(lyDo, now, id),
        c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
          id, laKeToanDay ? "Ke toan tu choi bang chung chuyen tien" : "Da yeu cau KTV chuyen tien", user.email, now,
          laKeToanDay ? lyDo : `TN đẩy lại "Chờ KTV chuyển" (KTV xác nhận nhầm/thiếu tiền): ${lyDoNhap}`,
        ),
      ]);
    } catch {
      return c.json({ error: "STATE_CHANGED" }, 409);
    }
    // ve "Cho KTV chuyen" -> quy du (neu co) tru tiep. TN day lai: da du tien thi GIU "Cho KTV chuyen" (khong tu cho duyet lai).
    // KE TOAN tu choi ma quy da tra DU phieu (2026-11-25 v1.560, bug PMH-003000: tu choi "trùng sao kê" -> phieu ket "Chờ KTV chuyển" voi
    // cần chuyển 0đ, Ke toan khong bam duyet duoc vi nut duyet chi nhan "KTV da chuyen") -> dong luon "Ke toan da duyet": tien tu quy
    // (Ke toan da xac nhan tu truoc), khong con gi de KTV chuyen.
    await canBangPxk(c.env.DB, id, user.email, { khiTraDu: laKeToanDay ? "ke-toan" : "giu" });
    await khoaDonGiaPxk(c.env.DB, id);
    // Bao KTV nhan hang (nguoi chuyen tien) + TN "viec moi": chuyen lai/bo sung bang chung.
    c.executionCtx.waitUntil(
      (async () => {
        const emailGsList = await emailGsListForPxk(c.env.DB, id);
        const [tnEmails, pastActors] = await Promise.all([
          emailsForRoleOrQC(c.env.DB, "la_tac_nghiep", emailGsList),
          pastActorsFor(c.env.DB, "phieu_xuat_kho_log", "phieu_xuat_kho_id", id, user.email),
        ]);
        await notifyWorkflowTask(c.env, c.env.DB, {
          cat1Emails: [...(pxk.nguoi_nhan_hang ? [pxk.nguoi_nhan_hang] : []), ...tnEmails],
          otherRoles: PXK_ROLES.filter((r) => r !== "la_tac_nghiep"),
          emailGsList,
          pastActors,
          title: laKeToanDay ? "⚠ Chuyển tiền bị Kế toán từ chối" : "⚠ Chuyển tiền bị Tác nghiệp trả lại",
          body: `PXK ${id}: ${laKeToanDay ? "Kế toán từ chối" : "Tác nghiệp trả lại"} bằng chứng chuyển tiền — ${lyDoNhap}. Mở phiếu để chuyển lại / bổ sung.`,
          linkType: "phieu_xuat_kho",
          linkId: id,
        });
      })(),
    );
  } else {
    return c.json({ error: "INVALID_TRANG_THAI" }, 400);
  }

  // FIX (xem giai thich o POST /:id/chuyen-tien phia tren) - cung thieu bump version domain "dat_mua_lk".
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true });
});

// Endpoint tuong thich cho client cu: tong tien nay khong con nhan gia tri nhap tay ma duoc tinh lai
// tu toan bo dong trong phieu, cung quy tac voi cac luong sua/them/bo don.
phieuXuatKho.patch("/:id/so-tien-can-chuyen", async (c) => {
  if (!canTacNghiep(c) && !canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");
  const user = c.get("user");

  const pxk = await c.env.DB.prepare("SELECT trang_thai_hien_tai as trang_thai FROM phieu_xuat_kho WHERE id = ?")
    .bind(id)
    .first<{ trang_thai: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if (pxk.trang_thai !== "Dang tao phieu") return c.json({ error: "INVALID_STATE" }, 409);

  const ketQua = await taiTinhPxk(c.env.DB, id, false, true, user.email);
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true, so_tien_can_chuyen: ketQua.total });
});

// PATCH /api/phieu-xuat-kho/:id/dong/:donId/tien - { tien: number | null, ly_do } - SUA TAY "Tiền cần chuyển" cua 1 dong (2026-11-26 v1.570,
// PMH-003012 "đơn này bị sai tiền, tiền chưa được kế toán duyệt thì cho phép sửa tiền"). Ghi dat_don_hang.gia_chot = tien / SL tinh tien (gia
// chot LUON thang gia theo chiet khau - tinhToanPxk) roi tinh lai phieu (taiTinhPxk -> canBangPxk hoan / tru quy). tien = null -> bo gia chot,
// ve gia tu tinh. Ke toan / TN / Admin; CHI khi phieu "Dang tao phieu" VA Ke toan CHUA duyet tien (trang_thai_chuyen_tien <> 'TN da duyet').
phieuXuatKho.patch("/:id/dong/:donId/tien", async (c) => {
  if (!canTacNghiep(c) && !canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");
  const donId = c.req.param("donId");
  const user = c.get("user");
  type Gui = { tien?: number | null; ly_do?: string; ly_do_gia?: string };
  const body = await c.req.json<Gui>().catch((): Gui => ({}));
  const lyDo = (body.ly_do ?? "").trim().slice(0, 500);
  if (!lyDo) return c.json({ error: "MISSING_LY_DO" }, 400);
  const tien = body.tien == null ? null : Number(body.tien);
  if (tien != null && !(Number.isInteger(tien) && tien >= 0 && tien <= 10_000_000_000)) return c.json({ error: "INVALID_SO_TIEN" }, 400);

  const pxk = await c.env.DB.prepare(
    "SELECT trang_thai_hien_tai, trang_thai_chuyen_tien, loai_don, doi_tac_ma FROM phieu_xuat_kho WHERE id = ?",
  ).bind(id).first<{ trang_thai_hien_tai: string | null; trang_thai_chuyen_tien: string | null; loai_don: string | null; doi_tac_ma: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if (pxk.trang_thai_hien_tai !== "Dang tao phieu" || pxk.trang_thai_chuyen_tien === "TN da duyet") return c.json({ error: "KE_TOAN_DA_DUYET_TIEN" }, 409);
  if (pxk.loai_don === "tra_hang") return c.json({ error: "PHIEU_KHONG_CO_TIEN" }, 409);
  const don = await c.env.DB.prepare(
    `SELECT d.id, d.ma_lk, d.loai_de_xuat, d.gia_chot, COALESCE(d.so_luong_thuc_xuat, d.so_luong_de_xuat) AS sl FROM dat_don_hang d
     JOIN phieu_xuat_kho_dong pd ON pd.dat_don_hang_id = d.id AND pd.phieu_xuat_kho_id = ? WHERE d.id = ?`,
  ).bind(id, donId).first<{ id: string; ma_lk: string | null; loai_de_xuat: string | null; gia_chot: number | null; sl: number }>();
  if (!don) return c.json({ error: "DON_KHONG_THUOC_PHIEU" }, 404);
  if (!don.sl || don.sl <= 0) return c.json({ error: "INVALID_SO_LUONG" }, 409);
  if (tien != null && tien % don.sl !== 0) return c.json({ error: "TIEN_KHONG_CHIA_HET_SL", so_luong: don.sl }, 400);
  const giaChotMoi = tien == null ? null : tien / don.sl;
  // Chan gia du phong nhap tay (v1.643, lib/chanGiaDuPhong.ts): ly do rieng `ly_do_gia` - nguoi nhap da thay bang han muc.
  const chanGia = giaChotMoi !== don.gia_chot
    ? await kiemTraGiaNhapTay(c.env.DB, donId, { gia_chot: giaChotMoi, ma_lk: don.ma_lk ?? "", loai_de_xuat: don.loai_de_xuat, so_luong: don.sl })
    : null;
  const lyDoGia = gonLyDoGia(body.ly_do_gia);
  if (chanGia && !lyDoGia) return c.json({ error: "GIA_DU_PHONG_CAN_LY_DO", chi_tiet: chanGia }, 409);

  const tienCu = (await tinhToanPxk(c.env.DB, [donId])).tienUocTinhTheoDong.get(donId) ?? 0;
  await c.env.DB.prepare("UPDATE dat_don_hang SET gia_chot = ?, updated_at = ? WHERE id = ?").bind(giaChotMoi, nowVN(), donId).run();
  // Dong khong tinh tien theo gia (vd cong no tinh theo so tien cong no) -> gia chot khong co tac dung: tra lai nhu cu, bao loi.
  const tienMoi = (await tinhToanPxk(c.env.DB, [donId])).tienUocTinhTheoDong.get(donId) ?? 0;
  if (tien != null && tienMoi !== tien) {
    await c.env.DB.prepare("UPDATE dat_don_hang SET gia_chot = ? WHERE id = ?").bind(don.gia_chot, donId).run();
    return c.json({ error: "DONG_KHONG_SUA_TIEN_DUOC" }, 409);
  }
  const now = nowVN();
  const vnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;
  const moTa = tien == null
    ? `Bỏ tiền sửa tay dòng ${donId} (${don.ma_lk ?? ""}) — về giá tự tính: ${vnd(tienCu)} → ${vnd(tienMoi)}. Lý do: ${lyDo}`
    : `Sửa tay tiền cần chuyển dòng ${donId} (${don.ma_lk ?? ""}): ${vnd(tienCu)} → ${vnd(tienMoi)}${don.sl > 1 ? ` (${vnd(giaChotMoi!)} × ${don.sl})` : ""}. ${chanGia ? moTaNgoaiLe(chanGia) : `Lý do: ${lyDo}`}`;
  await c.env.DB.batch([
    ...(giaChotMoi !== don.gia_chot ? [lenhHetNgoaiLe(c.env.DB, donId, now)] : []),
    ...(chanGia ? [lenhGhiNgoaiLe(c.env.DB, donId, chanGia, lyDoGia, user.email, now)] : []),
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
      id, "Da sua tong tien can chuyen", user.email, now, moTa,
    ),
    c.env.DB.prepare(
      `INSERT INTO dat_don_hang_log (dat_don_hang_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu)
       SELECT ?, COALESCE((SELECT trang_thai FROM dat_don_hang_log WHERE dat_don_hang_id = ? ORDER BY id DESC LIMIT 1), 'TN da duyet'), ?, ?, ?`,
    ).bind(donId, donId, user.email, now, `Sửa: ${moTa}`),
  ]);
  const ketQua = await taiTinhPxk(c.env.DB, id, false, true, user.email);
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true, tien_dong: tienMoi, so_tien_can_chuyen: ketQua.total });
});

// POST /api/phieu-xuat-kho/:id/dong - them 2026-09-21 (phan hoi "cho phép thêm đơn vào phiếu đang
// xem") - truoc gio KHONG co route nao gan them 1 dong dat_don_hang vao 1 PXK DA TAO (chi gan luc
// POST / tao phieu). Dieu kien hop le GIONG HET buoc kiem tra o POST / (bien theo loai_don, xem
// comment o do) - CONG THEM phai dung nguoi_nhan_hang cua CHINH PXK nay (1 PXK chi 1 KTV, chot
// 2026-08-15). ma_xuat_kho gan cho don MOI la ma cua PXK (khong phai cua don) - dung chieu nhu POST /.
phieuXuatKho.post("/:id/dong", async (c) => {
  if (!canTacNghiep(c) && !canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");
  const user = c.get("user");
  const body = await c.req.json<{ dat_don_hang_ids: string[] }>();
  if (!Array.isArray(body.dat_don_hang_ids) || body.dat_don_hang_ids.length === 0) {
    return c.json({ error: "MISSING_DON_HANG" }, 400);
  }

  const pxk = await c.env.DB.prepare(
    "SELECT ma_xuat_kho, nguoi_nhan_hang, loai_don, trang_thai_hien_tai as trang_thai, doi_tac_ma FROM phieu_xuat_kho WHERE id = ?",
  )
    .bind(id)
    .first<{ ma_xuat_kho: string; nguoi_nhan_hang: string | null; loai_don: string | null; trang_thai: string | null; doi_tac_ma: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if (!MO_SUA_DONG.includes(pxk.trang_thai ?? "")) return c.json({ error: "INVALID_STATE" }, 409);
  const choKeToan = pxk.trang_thai === "Cho ke toan";
  // MUA HÀNG CÔNG NỢ ĐỐI TÁC (v1.403): phieu doi tac chi nhan don cung doi tac, phieu thuong khong nhan don doi tac (trigger migration 0099 chan cung).
  const { results: dtRows } = await c.env.DB.prepare(
    `SELECT id FROM dat_don_hang WHERE id IN (SELECT value FROM json_each(?)) AND COALESCE(UPPER(doi_tac_ma), '') <> COALESCE(UPPER(?), '')`,
  ).bind(JSON.stringify(body.dat_don_hang_ids), pxk.doi_tac_ma).all<{ id: string }>();
  if (dtRows.length > 0) return c.json({ error: "DON_DOI_TAC_KHAC_PHIEU", ids: dtRows.map((r) => r.id) }, 409);
  // Tach phieu theo LOAI DE XUAT (chot 2026-10-28): don them vao phai cung nhom loai de xuat voi cac dong dang co (phieu trong = theo don dau tien).
  {
    const { results: ldeRows } = await c.env.DB.prepare(
      `SELECT DISTINCT d.loai_de_xuat, d.yeu_cau_hoa_don, COALESCE(d.kh_chuyen_khoan, 0) AS kh_chuyen_khoan FROM dat_don_hang d
       WHERE d.id IN (SELECT value FROM json_each(?)) OR d.id IN (SELECT dat_don_hang_id FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ?)`,
    ).bind(JSON.stringify(body.dat_don_hang_ids), id).all<{ loai_de_xuat: string | null; yeu_cau_hoa_don: string | null; kh_chuyen_khoan: number }>();
    const nhomLdeThem = new Set(ldeRows.map((r) => nhomLoaiDeXuat(r.loai_de_xuat)));
    if (nhomLdeThem.size > 1) return c.json({ error: "DON_KHAC_LOAI_DE_XUAT_PHIEU", loai_de_xuat: [...nhomLdeThem] }, 409);
    // Hinh thuc hoa don / KH chuyen khoan khac phieu (2026-11-09) - phieu KH chuyen khoan con bi trigger trg_pxk_dong_quy_kh chan o tang du lieu.
    if (new Set(ldeRows.map((r) => nhomPhieu(r))).size > 1) return c.json({ error: "DON_KHAC_HINH_THUC_HOA_DON_PHIEU" }, 409);
    const quyKhPxk = await c.env.DB.prepare("SELECT COALESCE(quy_kh, 0) AS q FROM phieu_xuat_kho WHERE id = ?").bind(id).first<{ q: number }>();
    if (ldeRows.some((r) => (r.kh_chuyen_khoan ? 1 : 0) !== (quyKhPxk?.q ?? 0))) return c.json({ error: "DON_KHAC_HINH_THUC_HOA_DON_PHIEU" }, 409);
  }

  const isTraHang = pxk.loai_don === "tra_hang";
  const placeholders = "SELECT value FROM json_each(?)";
  const { results: hopLe } = await c.env.DB.prepare(
    isTraHang
      ? `SELECT id FROM dat_don_hang ddh WHERE ddh.id IN (${placeholders}) AND ddh.loai_don = 'tra_hang' AND ddh.ma_xuat_kho IS NULL
           AND ddh.nguoi_nhan_hang = ? AND ddh.trang_thai_hien_tai = 'TN da duyet'`
      : `SELECT id FROM dat_don_hang ddh WHERE ddh.id IN (${placeholders}) AND ddh.loai_don = ? AND ddh.ma_xuat_kho IS NULL
           AND ddh.nguoi_nhan_hang = ? AND ${latestDonHangLogStatusExpr("ddh.id")} IN (${choKeToan ? "'TN da duyet'" : DON_VAO_PHIEU_DUOC})`,
  )
    .bind(JSON.stringify(body.dat_don_hang_ids), isTraHang ? pxk.nguoi_nhan_hang : pxk.loai_don, ...(isTraHang ? [] : [pxk.nguoi_nhan_hang]))
    .all<{ id: string }>();
  const hopLeIds = new Set((hopLe as { id: string }[]).map((r) => r.id));
  const khongHopLe = body.dat_don_hang_ids.filter((did) => !hopLeIds.has(did));
  if (khongHopLe.length > 0) return c.json({ error: "DON_KHONG_HOP_LE", ids: khongHopLe }, 400);

  const { results: donRows } = await c.env.DB.prepare(
    `SELECT id, ma_lk FROM dat_don_hang WHERE id IN (${placeholders})`,
  )
    .bind(JSON.stringify(body.dat_don_hang_ids))
    .all<{ id: string; ma_lk: string }>();
  const now = nowVN();
  const statements = body.dat_don_hang_ids.flatMap((donHangId) => [
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_dong (phieu_xuat_kho_id, dat_don_hang_id) VALUES (?, ?)").bind(id, donHangId),
    c.env.DB.prepare("UPDATE dat_don_hang SET ma_xuat_kho = ?, updated_at = ? WHERE id = ?").bind(pxk.ma_xuat_kho, now, donHangId),
    ...lenhNhanTienDaTraDon(c.env.DB, id, donHangId, user.email, now),
  ]);
  statements.push(
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
      id, "Da them don vao phieu", user.email, now, `Đã thêm ${body.dat_don_hang_ids.length} đơn: ${(donRows as { id: string; ma_lk: string }[]).map((r) => `${r.id} (${r.ma_lk})`).join(", ")}`,
    ),
  );
  await c.env.DB.batch(statements);
  await ganLoaiChietKhauChoPxk(c.env.DB, id, true, true, user.email);
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true, added: body.dat_don_hang_ids.length });
});

// DELETE /api/phieu-xuat-kho/:id/dong/:donHangId - them 2026-09-21 (phan hoi "cho phép bỏ đơn khỏi
// phiếu đang xem") - go 1 dong khoi phieu (khong xoa dat_don_hang, chi go lien ket + tra ma_xuat_kho
// ve NULL de don do quay lai danh sach "khả dụng" cho 1 PXK khac). Chan neu la dong CUOI CUNG con lai
// (mot PXK khong the rong - dung "Kế toán huỷ" qua POST /:id/log neu muon bo han ca phieu).
phieuXuatKho.delete("/:id/dong/:donHangId", async (c) => {
  if (!canTacNghiep(c) && !canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");
  const donHangId = c.req.param("donHangId");
  const user = c.get("user");

  const pxk = await c.env.DB.prepare(
    "SELECT trang_thai_hien_tai as trang_thai, da_thanh_toan, nguoi_nhan_hang, ma_misa FROM phieu_xuat_kho WHERE id = ?",
  )
    .bind(id)
    .first<{ trang_thai: string | null; da_thanh_toan: number | null; nguoi_nhan_hang: string | null; ma_misa: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  // v1.442 (chot 2026-11-05): bo don duoc toi khi Ke toan chot xong don xuat ("Dang tao phieu" / "Cho ke toan", ke ca da co Ma MISA) - truoc
  // day chan khi da co Ma MISA (chot 2026-09-30). Phieu "Cho ke toan" phai con >= 1 don (bo het = Huy phieu).
  if (!MO_SUA_DONG.includes(pxk.trang_thai ?? "")) return c.json({ error: "INVALID_STATE" }, 409);
  if (pxk.trang_thai === "Cho ke toan" && (await soDongPxk(c.env.DB, id)) <= 1) return c.json({ error: "PHIEU_CHO_KE_TOAN_CON_1_DON" }, 409);
  // Phieu DA CO TIEN tra (chot 2026-09-30): TN chon don bo ra "Đã thanh toán" (?giu_tien=1) -> tien cua dong (toi da
  // phieu da tra) RUT khoi phieu va MANG THEO don (dat_don_hang.tien_da_tra, migration 0056), don ve "Chờ tạo phiếu";
  // vao phieu moi thi tien cong vao phieu do (lenhNhanTienDaTraDon). Mac dinh "Chưa thanh toán" = nhu cu: tong phieu
  // giam, phan tra thua hoan ve quy (canBangPxk trong taiTinhPxk).
  const giuTien = c.req.query("giu_tien") === "1";
  const daTraPhieu = pxk.da_thanh_toan ?? 0;

  const linked = await c.env.DB.prepare("SELECT 1 FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ? AND dat_don_hang_id = ?")
    .bind(id, donHangId)
    .first();
  if (!linked) return c.json({ error: "NOT_FOUND" }, 404);

  // Bo DUOC ca don cuoi cung (chot 2026-09-28, muc 3) - phieu trong, dong man phieu se tu huy (POST
  // /:id/huy-neu-trong); truoc day chan LAST_ORDER.

  const donRow = await c.env.DB.prepare("SELECT ma_lk FROM dat_don_hang WHERE id = ?").bind(donHangId).first<{ ma_lk: string }>();
  const now = nowVN();
  const mang = giuTien ? await lenhMangTienDon(c.env.DB, id, donHangId) : { tien: 0, lenh: [] as D1PreparedStatement[] };
  const tienMangTheo = mang.tien;
  const lenhMangTien = mang.lenh;
  const ghiChuTien = tienMangTheo > 0
    ? ` — đơn ĐÃ THANH TOÁN, mang theo ${tienMangTheo.toLocaleString("vi-VN")}đ sang phiếu sau`
    : daTraPhieu > 0
      ? " — tính là đơn CHƯA thanh toán"
      : "";
  try {
    await c.env.DB.batch([
      ...lenhMangTien,
      c.env.DB.prepare("DELETE FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ? AND dat_don_hang_id = ?").bind(id, donHangId),
      c.env.DB.prepare("UPDATE dat_don_hang SET ma_xuat_kho = NULL, updated_at = ? WHERE id = ?").bind(now, donHangId),
      xoaLoaiChietKhauTuDong(c.env.DB, donHangId),
      c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
        id, "Da xoa don khoi phieu", user.email, now, `Đã bỏ đơn ${donHangId}${donRow?.ma_lk ? ` (${donRow.ma_lk})` : ""} khỏi phiếu${ghiChuTien}`,
      ),
    ]);
  } catch (err) {
    if (lenhMangTien.length > 0) return c.json({ error: "DU_LIEU_VUA_DOI" }, 409); // tien phieu vua doi (CAS) -> bam lai
    throw err;
  }
  await ganLoaiChietKhauChoPxk(c.env.DB, id, true, true, user.email);
  // Dong vua go ra thanh "chua vao PXK" -> gan lai loai chiet khau theo tong ngay (chot 2026-09-28).
  const pxkNhan = await c.env.DB.prepare("SELECT nguoi_nhan_hang FROM phieu_xuat_kho WHERE id = ?").bind(id).first<{ nguoi_nhan_hang: string | null }>();
  await taiTinhPxkMoCuaKtv(c.env.DB, pxkNhan?.nguoi_nhan_hang, user.email, id);
  // Don roi phieu nhung van "TN da duyet" -> khong con ai (het vai tro TN) bo sung lai thu cong -> tu vao PHIEU MOI RIENG ngay
  // (chot 2026-12-02, mo rong tu sua 2026-10-29 DDH-003687 "bo khoi PMH-001393 nam 'Chờ tạo phiếu' giu 1.294.000đ ma khong ai
  // thay" - truoc day CHI ap dung khi mang tien theo (tienMangTheo > 0); don KHONG mang tien (DDH-005250, ...) van bi ket y
  // het). luonTaoMoi: luon tao phieu moi, khong gop vao phieu khac dang mo (xem lib/pxkAutoBundle.ts).
  let phieuMoi: string | null = null;
  const d = await c.env.DB.prepare("SELECT trang_thai_hien_tai, nguoi_nhan_hang, loai_don FROM dat_don_hang WHERE id = ?")
    .bind(donHangId).first<{ trang_thai_hien_tai: string; nguoi_nhan_hang: string; loai_don: "mua" | "cong_no" | "tra_hang" }>();
  if (d && (d.trang_thai_hien_tai === "TN da duyet" || d.trang_thai_hien_tai === "Cho thanh toan") && d.loai_don !== "tra_hang") {
    phieuMoi = await bundleAutoApprovedIntoPxk(c.env, c.env.DB, user.email, d.nguoi_nhan_hang, d.loai_don, [{ donHangId, soTien: 0 }], { boQuaPxk: id, luonTaoMoi: true });
    // Vet o phieu cu: don da sang phieu nao (v1.434 - "đơn ddh-12121 tại phiếu mới tại PMH-23213 mang theo tiền đã mua"; FE gop chung
    // voi dong "bỏ đơn" + "tự tính lại" thanh 1 muc, ma don / ma phieu bam duoc).
    if (phieuMoi) {
      await c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)")
        .bind(id, "Da xoa don khoi phieu", user.email, nowVN(),
          `Đơn ${donHangId} đã vào phiếu ${phieuMoi}` + (tienMangTheo > 0 ? `, mang theo ${tienMangTheo.toLocaleString("vi-VN")}đ đã thanh toán` : ""))
        .run();
    }
  }
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true, phieu_moi: phieuMoi });
});


// POST /api/phieu-xuat-kho/:id/dong/:donHangId/tach - { so_luong, ghi_chu? } (chot 2026-11-05, v1.440 - "tách đơn cho phép KT thực hiện ngay ở
// phiếu kế toán (trước khi kế toán xác nhận phiếu misa)"): Ke toan / TN / Admin tach `so_luong` chiec cua 1 dong sang don MOI ra phieu khac de xuat
// sau (mang theo phan tien da thanh toan), dong cu giu phan con lai o phieu nay. Phieu "Dang tao phieu" / "Cho ke toan", chua Ma MISA - lib/tachDon.ts.
phieuXuatKho.post("/:id/dong/:donHangId/tach", async (c) => {
  if (!canKeToan(c) && !canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const user = c.get("user");
  const body = await c.req.json<{ so_luong?: number; ghi_chu?: string }>().catch(() => ({}) as { so_luong?: number; ghi_chu?: string });
  const kq = await tachDonTrongPhieu(c.env, c.env.DB, c.req.param("id"), c.req.param("donHangId"), Number(body.so_luong), user.email, body.ghi_chu?.slice(0, 300));
  if (!kq.ok) return c.json({ error: kq.error }, kq.status);
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true, don_moi: kq.donMoi, phieu_moi: kq.phieuMoi, tien_mang_theo: kq.tienMangTheo });
});

// GET /api/phieu-xuat-kho/:id/khoan-gan-day - cac khoan Ke toan DA DUYET trong 30 ngay cua CUNG nguoi chuyen (nguoi nhan hang cua
// phieu), tru chinh phieu nay (2026-10-29, "tạo thêm 1 cảnh báo nếu khoản tiền chuyển trùng với 1 khoản gần đây (trên cùng 1 KTV
// chuyển tiền) để nhắc nhở KT khi họ xác nhận tiền"). FE (DuyetChuyenTienForm) so so thuc nhan dang nhap + so doc tu anh voi cac
// khoan nay -> trung thi canh bao (khong chan).
phieuXuatKho.get("/:id/khoan-gan-day", async (c) => {
  if (!canKeToan(c) && !canTacNghiep(c) && c.get("user").vai_tro !== "Admin") return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");
  const { results } = await c.env.DB.prepare(
    `SELECT k.id, k.phieu_xuat_kho_id, k.so_tien_thuc_nhan, k.duyet_luc, k.nguoi_duyet, k.tien_doc_anh
     FROM khoan_chuyen_tien k
     WHERE k.email_nguoi_chuyen = (SELECT nguoi_nhan_hang FROM phieu_xuat_kho WHERE id = ?)
       AND k.phieu_xuat_kho_id != ? AND k.trang_thai = 'Da duyet' AND k.lich_su = 0 AND COALESCE(k.so_tien_thuc_nhan, 0) > 0
       AND k.duyet_luc >= datetime(?, '-30 days')
     ORDER BY k.id DESC LIMIT 50`,
  ).bind(id, id, nowVN()).all();
  return c.json({ rows: results });
});

// GET /api/phieu-xuat-kho/:id/phieu-nhan-duoc - danh sach phieu co san co the nhan 1 don chuyen tu phieu :id (chot 2026-10-23, "Thêm vào
// 1 phiếu có sẵn => hiện danh sách phiếu liên quan có thể add vào").
phieuXuatKho.get("/:id/phieu-nhan-duoc", async (c) => {
  const id = c.req.param("id");
  if (!(await duocChuyenDonPxk(c, id))) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  // ?don=<id don dang chuyen> - chi liet ke phieu CUNG nhom loai de xuat voi don (tach phieu theo loai de xuat, 2026-10-28).
  const donChuyen = c.req.query("don")?.trim() || null;
  const { results } = await c.env.DB.prepare(
    `SELECT p.id, p.ma_xuat_kho, p.ma_misa, p.trang_thai_hien_tai, p.so_tien_can_chuyen, p.da_thanh_toan, p.trang_thai_chuyen_tien, p.ngay_tao, p.khu_vuc_chon,
       (SELECT COUNT(*) FROM phieu_xuat_kho_dong d WHERE d.phieu_xuat_kho_id = p.id) AS so_don
     FROM phieu_xuat_kho p JOIN phieu_xuat_kho s ON s.id = ?
     WHERE ${PHIEU_NHAN_DUOC_SQL}
       ${donChuyen ? `AND ${phieuCungNhomSql("p.id", `(SELECT ${nhomPhieuSql("dc")} FROM dat_don_hang dc WHERE dc.id = ?)`)}
         AND COALESCE(p.quy_kh, 0) = COALESCE((SELECT dq.kh_chuyen_khoan FROM dat_don_hang dq WHERE dq.id = ?), 0)
         AND (p.trang_thai_hien_tai = 'Dang tao phieu' OR (SELECT dc2.trang_thai_hien_tai FROM dat_don_hang dc2 WHERE dc2.id = ?) = 'TN da duyet')` : ""}
     ORDER BY CASE WHEN COALESCE(TRIM(p.ma_misa), '') = '' THEN 0 ELSE 1 END, p.ngay_tao DESC LIMIT 50`,
  ).bind(id, ...(donChuyen ? [donChuyen, donChuyen, donChuyen] : [])).all();
  return c.json({ rows: results });
});

// POST /api/phieu-xuat-kho/:id/dong/:donHangId/chuyen - { dich: "moi" | <id phieu co san>, giu_tien?: boolean } (chot 2026-10-23,
// "trong phiếu hàng có nhiều đơn, khi ấn nút bỏ, sẽ có 3 lựa chọn 'tách thành phiếu mới' / 'Chỉ bỏ khỏi phiếu' / 'Thêm vào 1 phiếu có
// sẵn'"). Go don khoi phieu :id (cung dieu kien DELETE: "Dang tao phieu", chua Ma MISA; giu_tien = don da thanh toan mang tien theo) roi
// gan vao phieu MOI tao (cung khu vuc chon cua don) hoac phieu co san hop le (PHIEU_NHAN_DUOC_SQL) - TAT CA trong 1 batch (tien mang theo
// cong ngay vao phieu dich qua lenhNhanTienDaTraDon). Sau do tinh lai tien phieu nguon TRUOC (thua hoan quy) roi phieu dich (thieu tru quy).
phieuXuatKho.post("/:id/dong/:donHangId/chuyen", async (c) => {
  const id = c.req.param("id");
  if (!(await duocChuyenDonPxk(c, id))) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const body = await c.req.json<{ dich?: string; giu_tien?: boolean }>().catch(() => ({}) as { dich?: string; giu_tien?: boolean });
  const kq = await chuyenDonPxk(c, id, c.req.param("donHangId"), body.dich?.trim() ?? "", !!body.giu_tien);
  return c.json(kq.body, kq.status);
});

type KqChuyen = { body: Record<string, unknown>; status: 200 | 400 | 403 | 404 | 409 };

// Than xu ly cua POST /:id/dong/:donHangId/chuyen (tach ham 2026-11-10 de dung lai cho chuyen NHIEU don 1 lan - /:id/tach-nhieu,
// /:id/tach-cho-hang). Goi sau khi da kiem tra quyen. opts.choHang: phieu MOI tao danh dau phieu cho hang (migration 0112).
async function chuyenDonPxk(
  c: Context<{ Bindings: Env }>, id: string, donHangId: string, dich: string, giuTien: boolean, opts: { choHang?: boolean } = {},
): Promise<KqChuyen> {
  const user = c.get("user");
  if (!dich) return { body: { error: "MISSING_DICH" }, status: 400 };

  const pxk = await c.env.DB.prepare(
    "SELECT trang_thai_hien_tai as trang_thai, nguoi_nhan_hang, loai_don, ma_misa, mien_xuat, doi_tac_ma FROM phieu_xuat_kho WHERE id = ?",
  )
    .bind(id)
    .first<{ trang_thai: string | null; nguoi_nhan_hang: string | null; loai_don: "mua" | "cong_no" | "tra_hang" | null; ma_misa: string | null; mien_xuat: string | null; doi_tac_ma: string | null }>();
  if (!pxk || !pxk.loai_don || !pxk.nguoi_nhan_hang) return { body: { error: "NOT_FOUND" }, status: 404 };
  if (!MO_SUA_DONG.includes(pxk.trang_thai ?? "")) return { body: { error: "INVALID_STATE" }, status: 409 };
  const soDongNguon = await soDongPxk(c.env.DB, id);
  if (pxk.trang_thai === "Cho ke toan" && soDongNguon <= 1) return { body: { error: "PHIEU_CHO_KE_TOAN_CON_1_DON" }, status: 409 };
  // Phieu 1 don (2026-11-07, "ghép 2 đơn này làm 1 phiếu"): chi "Thêm vào 1 phiếu có sẵn" (ghep phieu) - phieu nguon trong thi tu huy ben
  // duoi; "Tách thành phiếu mới" tu phieu 1 don vo nghia.
  if (dich === "moi" && soDongNguon <= 1) return { body: { error: "PHIEU_CHI_1_DON" }, status: 409 };
  const don = await c.env.DB.prepare(
    `SELECT d.ma_lk, d.khu_vuc_chon FROM phieu_xuat_kho_dong pd JOIN dat_don_hang d ON d.id = pd.dat_don_hang_id
     WHERE pd.phieu_xuat_kho_id = ? AND pd.dat_don_hang_id = ?`,
  ).bind(id, donHangId).first<{ ma_lk: string; khu_vuc_chon: string | null }>();
  if (!don) return { body: { error: "NOT_FOUND" }, status: 404 };

  let dichId: string;
  let dichMa: string;
  let dichMisa: string | null = null;
  const taoMoi = dich === "moi";
  if (taoMoi) {
    dichId = await nextSequentialId(c.env.DB, "phieu_xuat_kho", pxkIdPrefix(pxk.loai_don), 6);
    dichMa = dichId;
  } else {
    const p = await c.env.DB.prepare(
      `SELECT p.id, p.ma_xuat_kho, p.ma_misa, p.trang_thai_hien_tai AS trang_thai FROM phieu_xuat_kho p JOIN phieu_xuat_kho s ON s.id = ? WHERE p.id = ? AND ${PHIEU_NHAN_DUOC_SQL}`,
    ).bind(id, dich).first<{ id: string; ma_xuat_kho: string; ma_misa: string | null; trang_thai: string }>();
    if (!p) return { body: { error: "PHIEU_DICH_KHONG_HOP_LE" }, status: 409 };
    if (p.trang_thai === "Cho ke toan") {
      const dd = await c.env.DB.prepare("SELECT trang_thai_hien_tai AS tt FROM dat_don_hang WHERE id = ?").bind(donHangId).first<{ tt: string | null }>();
      if (dd?.tt !== "TN da duyet") return { body: { error: "DON_CHUA_DUYET_PHIEU_KE_TOAN" }, status: 409 };
    }
    dichMisa = p.ma_misa?.trim() || null;
    // Tach phieu theo LOAI DE XUAT (2026-10-28): phieu dich phai cung nhom loai de xuat voi don.
    const cungNhom = await c.env.DB.prepare(
      `SELECT 1 AS ok WHERE ${phieuCungNhomSql("?", `(SELECT ${nhomPhieuSql("dc")} FROM dat_don_hang dc WHERE dc.id = ?)`)}
         AND COALESCE((SELECT quy_kh FROM phieu_xuat_kho WHERE id = ?), 0) = COALESCE((SELECT kh_chuyen_khoan FROM dat_don_hang WHERE id = ?), 0)`,
    ).bind(dich, donHangId, dich, donHangId).first<{ ok: number }>();
    if (!cungNhom) return { body: { error: "DON_KHAC_LOAI_DE_XUAT_PHIEU" }, status: 409 };
    dichId = p.id;
    dichMa = p.ma_xuat_kho;
  }

  const now = nowVN();
  const mang = giuTien ? await lenhMangTienDon(c.env.DB, id, donHangId) : { tien: 0, lenh: [] as D1PreparedStatement[] };
  const ghiTien = mang.tien > 0 ? ` — mang theo ${mang.tien.toLocaleString("vi-VN")}đ đã thanh toán` : "";
  const statements: D1PreparedStatement[] = [
    ...mang.lenh,
    c.env.DB.prepare("DELETE FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ? AND dat_don_hang_id = ?").bind(id, donHangId),
    xoaLoaiChietKhauTuDong(c.env.DB, donHangId),
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
      id, "Da xoa don khoi phieu", user.email, now,
      `${taoMoi ? "Tách" : "Chuyển"} đơn ${donHangId} (${don.ma_lk}) sang ${taoMoi ? "phiếu mới " : "phiếu "}${dichId}${ghiTien}`,
    ),
  ];
  if (taoMoi) {
    statements.push(
      c.env.DB.prepare(
        `INSERT INTO phieu_xuat_kho (id, ma_xuat_kho, ma_xuat_kho_xac_nhan, nguoi_tao, ngay_tao, ghi_chu, so_tien_can_chuyen, trang_thai_chuyen_tien,
           nguoi_nhan_hang, loai_don, trang_thai_hien_tai, khu_vuc_chon, mien_xuat, doi_tac_ma, quy_kh, cho_hang)
         VALUES (?, ?, 0, ?, ?, ?, NULL, NULL, ?, ?, 'Dang tao phieu', ?, ?, ?, COALESCE((SELECT quy_kh FROM phieu_xuat_kho WHERE id = ?), 0), ?)`,
      ).bind(dichId, dichMa, user.email, now, opts.choHang ? `Phiếu CHỜ HÀNG — tách đơn kho thiếu hàng từ phiếu ${id} để đơn có hàng được xuất trước` : `Tách từ phiếu ${id}`,
        pxk.nguoi_nhan_hang, pxk.loai_don, don.khu_vuc_chon, pxk.mien_xuat, pxk.doi_tac_ma, id, opts.choHang ? 1 : 0),
      c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
        dichId, "Dang tao phieu", user.email, now, `Tách đơn ${donHangId} (${don.ma_lk}) từ phiếu ${id} thành phiếu mới`,
      ),
    );
  } else {
    statements.push(
      c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
        dichId, "Da them don vao phieu", user.email, now,
        `Nhận đơn ${donHangId} (${don.ma_lk}) chuyển từ phiếu ${id}${dichMisa ? ` — phiếu đã có Mã MISA ${dichMisa}, Kế toán cần cập nhật chứng từ MISA` : ""}`,
      ),
    );
  }
  statements.push(
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_dong (phieu_xuat_kho_id, dat_don_hang_id) VALUES (?, ?)").bind(dichId, donHangId),
    c.env.DB.prepare("UPDATE dat_don_hang SET ma_xuat_kho = ?, updated_at = ? WHERE id = ?").bind(dichMa, now, donHangId),
    ...lenhNhanTienDaTraDon(c.env.DB, dichId, donHangId, user.email, now),
  );
  try {
    await c.env.DB.batch(statements);
  } catch (err) {
    if (mang.lenh.length > 0) return { body: { error: "DU_LIEU_VUA_DOI" }, status: 409 }; // tien phieu vua doi (CAS) -> bam lai
    throw err;
  }
  // Nguon truoc (bo don chua thanh toan -> phan tra thua hoan quy), dich sau (thieu tien -> tru quy du neu co).
  await ganLoaiChietKhauChoPxk(c.env.DB, id, true, true, user.email);
  const ketQuaDich = taoMoi
    ? await ganLoaiChietKhauChoPxk(c.env.DB, dichId, false, true, undefined, user.email)
    : await ganLoaiChietKhauChoPxk(c.env.DB, dichId, true, true, user.email);
  if (laVanPhong(user)) await danhDauVanPhongTacDong(c.env.DB, dichId, user.email);
  const conLai = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ?").bind(id).first<{ n: number }>();
  // Chuyen don cuoi sang phieu khac = ghep phieu -> phieu nguon trong tu huy ngay (tien con lai, neu co, hoan ve quy nhu moi duong huy).
  let nguonDaHuy = false;
  if ((conLai?.n ?? 0) === 0) {
    const huy = await huyPxkNeuTrong(c.env.DB, id, user.email, `Tự hủy phiếu trống: đơn duy nhất ${donHangId} đã chuyển sang phiếu ${dichId}`);
    if (huy) {
      nguonDaHuy = true;
      if (huy.hoanQuy > 0) c.executionCtx.waitUntil(thongBaoHoanQuyPhieuHuy(c.env, c.env.DB, id, huy.hoanQuy));
    }
  }
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  if (taoMoi && ketQuaDich.total > 0) {
    c.executionCtx.waitUntil(
      (async () => {
        const tienPhieu = await tienPhieuVaQuy(c.env.DB, dichId);
        if (tienPhieu.conPhaiChuyen <= 0) return;
        await notifyWorkflowTask(c.env, c.env.DB, {
          cat1Emails: [pxk.nguoi_nhan_hang!], otherRoles: PXK_ROLES, emailGsList: await emailGsListForPxk(c.env.DB, dichId), pastActors: [],
          title: "Phiếu xuất kho", body: moTaCanChuyen(dichId, tienPhieu), linkType: "phieu_xuat_kho", linkId: dichId,
        });
      })(),
    );
  }
  return { body: { ok: true, phieu_dich: dichId, tao_moi: taoMoi, phieu_trong: (conLai?.n ?? 0) === 0, nguon_da_huy: nguonDaHuy, tien_mang_theo: mang.tien }, status: 200 };
}

// Chuyen NHIEU don cua phieu `id` sang 1 PHIEU MOI (don dau tao phieu, cac don sau vao chinh phieu do) - lan luot qua chuyenDonPxk (moi lan
// tinh lai tien 2 phieu nhu chuyen tay), dung o loi dau tien. Phai con >= 1 don o phieu nguon (tach het = vo nghia).
async function chuyenNhieuSangPhieuMoi(
  c: Context<{ Bindings: Env }>, id: string, ids: string[], giuTien: boolean, choHang: boolean, dichCo: string | null = null,
): Promise<KqChuyen> {
  const { results: dong } = await c.env.DB.prepare("SELECT dat_don_hang_id AS id FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ?")
    .bind(id).all<{ id: string }>();
  const coTrongPhieu = new Set(dong.map((d) => d.id));
  const ds = [...new Set(ids)].filter((x) => coTrongPhieu.has(x));
  if (ds.length === 0) return { body: { error: "KHONG_CO_DON" }, status: 400 };
  if (ds.length >= dong.length) return { body: { error: "TACH_HET_DON" }, status: 409 };
  let dich = dichCo ?? "moi";
  let xong = 0;
  for (const donId of ds) {
    const kq = await chuyenDonPxk(c, id, donId, dich, giuTien, { choHang });
    if (kq.status !== 200) return { body: { ...kq.body, xong, phieu_dich: dich === "moi" ? null : dich }, status: kq.status };
    dich = String(kq.body.phieu_dich);
    xong++;
  }
  return { body: { ok: true, xong, phieu_dich: dich }, status: 200 };
}

// POST /api/phieu-xuat-kho/:id/tach-nhieu - { don_ids: string[], giu_tien?: boolean } (chot 2026-11-10, "Khi ấn bỏ 3 đơn khỏi phiếu các đơn
// không tự add vào phiếu xuất mới"): bo NHIEU don da chon -> tach chung vao 1 phieu MOI (thay vi tung don ve "Chờ tạo phiếu"). Cung quyen
// chuyen don (duocChuyenDonPxk).
phieuXuatKho.post("/:id/tach-nhieu", async (c) => {
  const id = c.req.param("id");
  if (!(await duocChuyenDonPxk(c, id))) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const body = await c.req.json<{ don_ids?: unknown; giu_tien?: boolean }>().catch(() => ({}) as { don_ids?: unknown; giu_tien?: boolean });
  const ids = Array.isArray(body.don_ids) ? body.don_ids.filter((x): x is string => typeof x === "string").slice(0, 200) : [];
  const kq = await chuyenNhieuSangPhieuMoi(c, id, ids, !!body.giu_tien, false);
  return c.json(kq.body, kq.status);
});

// Phieu co the "Tách đơn thiếu hàng ra phiếu riêng" (chot 2026-11-10, "cho phép KTV ấn tách nhanh toàn bộ đơn đang chờ hàng ra 1 phiếu riêng để
// xuất hàng trước"): "Dang tao phieu", chua la phieu cho hang, khong tra hang / doi tac, co >= 1 don "Cho thanh toan" (kho thieu) VA >= 1 don khac.
// Quyen: nguoi chuyen don duoc (TN / Ke toan / Kho / GS) HOAC nguoi nhan hang / nguoi tao 1 don trong phieu khi KTV CHUA bao chuyen tien
// (dang "KTV da chuyen" cho Ke toan thi KTV khong tu tach - tranh doi tong tien dang doi xac nhan).
async function tachChoHangDuoc(c: Context<{ Bindings: Env }>, id: string): Promise<{ ok: boolean; ids: string[] }> {
  const p = await c.env.DB.prepare(
    `SELECT trang_thai_hien_tai AS tt, COALESCE(cho_hang, 0) AS cho_hang, loai_don, doi_tac_ma, nguoi_nhan_hang, trang_thai_chuyen_tien AS ttct
     FROM phieu_xuat_kho WHERE id = ?`,
  ).bind(id).first<{ tt: string; cho_hang: number; loai_don: string; doi_tac_ma: string | null; nguoi_nhan_hang: string; ttct: string | null }>();
  if (!p || p.tt !== "Dang tao phieu" || p.cho_hang === 1 || p.loai_don === "tra_hang" || p.doi_tac_ma) return { ok: false, ids: [] };
  const { results } = await c.env.DB.prepare(
    `SELECT d.id, d.trang_thai_hien_tai AS tt, d.nguoi_tao FROM phieu_xuat_kho_dong pd JOIN dat_don_hang d ON d.id = pd.dat_don_hang_id
     WHERE pd.phieu_xuat_kho_id = ? ORDER BY d.ngay_tao, d.id`,
  ).bind(id).all<{ id: string; tt: string; nguoi_tao: string }>();
  const ids = results.filter((d) => d.tt === "Cho thanh toan").map((d) => d.id);
  if (ids.length === 0 || ids.length >= results.length) return { ok: false, ids };
  if (await duocChuyenDonPxk(c, id)) return { ok: true, ids };
  const email = c.get("user").email;
  const laChu = p.nguoi_nhan_hang === email || results.some((d) => d.nguoi_tao === email);
  return { ok: laChu && p.ttct !== "KTV da chuyen" && p.ttct !== "TN da duyet", ids };
}

// POST /api/phieu-xuat-kho/:id/tach-cho-hang - tach TOAN BO don "Cho thanh toan" (kho thieu hang) cua phieu sang 1 phieu CHO HANG moi
// (cho_hang = 1); phieu nay chi con don co hang de Ke toan xuat truoc. Tien: don di khong mang tien (phan da tra thua ve quy, phieu moi
// tu tru quy du - canBangPxk), khong doi tong tien KTV phai chuyen.
phieuXuatKho.post("/:id/tach-cho-hang", async (c) => {
  const id = c.req.param("id");
  const dk = await tachChoHangDuoc(c, id);
  if (!dk.ok) return c.json({ error: dk.ids.length === 0 ? "KHONG_CO_DON_THIEU_HANG" : "KHONG_TACH_DUOC" }, 409);
  // Da co phieu CHO HANG dang tao cung nguoi nhan / loai / nhom / khu vuc chon / quy -> gop vao do, khong thi tao phieu cho hang moi.
  const coSan = await c.env.DB.prepare(
    `SELECT p.id FROM phieu_xuat_kho p JOIN phieu_xuat_kho s ON s.id = ?
     WHERE ${PHIEU_NHAN_DUOC_SQL} AND p.trang_thai_hien_tai = 'Dang tao phieu' AND COALESCE(p.cho_hang, 0) = 1
       AND COALESCE(p.quy_kh, 0) = COALESCE(s.quy_kh, 0) AND p.khu_vuc_chon IS (SELECT d.khu_vuc_chon FROM dat_don_hang d WHERE d.id = ?)
       AND ${phieuCungNhomSql("p.id", `(SELECT ${nhomPhieuSql("dc")} FROM dat_don_hang dc WHERE dc.id = ?)`)}
     ORDER BY p.ngay_tao DESC LIMIT 1`,
  ).bind(id, dk.ids[0], dk.ids[0]).first<{ id: string }>();
  const kq = await chuyenNhieuSangPhieuMoi(c, id, dk.ids, false, true, coSan?.id ?? null);
  if (kq.status === 200) {
    await c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)")
      .bind(id, "Da xoa don khoi phieu", c.get("user").email, nowVN(),
        `Tách ${dk.ids.length} đơn kho thiếu hàng sang phiếu chờ hàng ${String(kq.body.phieu_dich)}${coSan ? " (gộp vào phiếu chờ hàng đang có)" : ""} — phiếu này còn đơn có hàng để Kế toán xuất trước`)
      .run();
  }
  return c.json(kq.body, kq.status);
});

// Phieu cung nguoi nhan + loai + nhom loai de xuat nhung KHAC vai tro cho hang (phieu co hang <-> phieu cho hang tach rieng), con mo - canh
// bao Ke toan o chi tiet phieu ("KTV này đang có 1 phiếu với loại đề xuất tương tự nhưng thiếu hàng đang tách riêng phiếu (PMH-…)").
async function phieuChoHangLienQuan(db: D1Database, id: string): Promise<unknown[]> {
  const { results } = await db.prepare(
    `SELECT p.id, p.trang_thai_hien_tai AS trang_thai, COALESCE(p.cho_hang, 0) AS cho_hang,
       (SELECT COUNT(*) FROM phieu_xuat_kho_dong x WHERE x.phieu_xuat_kho_id = p.id) AS so_don
     FROM phieu_xuat_kho p JOIN phieu_xuat_kho s ON s.id = ?
     WHERE p.id <> s.id AND p.nguoi_nhan_hang = s.nguoi_nhan_hang AND p.loai_don = s.loai_don AND s.loai_don <> 'tra_hang'
       AND p.trang_thai_hien_tai IN ('Dang tao phieu', 'Cho ke toan')
       AND COALESCE(p.cho_hang, 0) <> COALESCE(s.cho_hang, 0)
       AND EXISTS (SELECT 1 FROM phieu_xuat_kho_dong a JOIN dat_don_hang da ON da.id = a.dat_don_hang_id WHERE a.phieu_xuat_kho_id = p.id
         AND ${nhomPhieuSql("da")} IN (SELECT ${nhomPhieuSql("db")} FROM phieu_xuat_kho_dong b JOIN dat_don_hang db ON db.id = b.dat_don_hang_id
           WHERE b.phieu_xuat_kho_id = s.id))
     ORDER BY p.ngay_tao DESC LIMIT 10`,
  ).bind(id).all();
  return results;
}

// Mo lai phieu bi Ke toan huy (2026-12-10, v1.616 - lib/moLaiPxk.ts): chi tiet phieu tra `mo_lai` { duoc, ly_do, han } cho nguoi co quyen
// (cung quyen huy: TN / Ke toan / Admin) -> FE hien nut "↩ Mở lại phiếu". Phieu khac "Ke toan huy" hoac khong co quyen -> null.
async function moLaiChoNguoiXem(c: Context<{ Bindings: Env }>, pxk: { trang_thai_hien_tai?: string }, id: string) {
  if (pxk.trang_thai_hien_tai !== "Ke toan huy" || (!canKeToan(c) && !canTacNghiep(c))) return null;
  const { pxk: _bo, ...kt } = await kiemTraMoLaiPxk(c.env.DB, id, c.get("user").vai_tro === "Admin");
  return kt;
}

// POST /api/phieu-xuat-kho/:id/mo-lai { ghi_chu } - TN / Ke toan (24h) / Admin (khong gioi han) mo lai phieu bi Ke toan huy nham.
phieuXuatKho.post("/:id/mo-lai", async (c) => {
  if (!canKeToan(c) && !canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const body = await c.req.json<{ ghi_chu?: string }>().catch(() => ({} as { ghi_chu?: string }));
  const ghiChu = body.ghi_chu?.trim();
  if (!ghiChu) return c.json({ error: "MISSING_GHI_CHU" }, 400);
  const user = c.get("user");
  const kq = await moLaiPxk(c.env.DB, c.req.param("id"), user.email, ghiChu, user.vai_tro === "Admin");
  if (!kq.ok) return c.json({ error: kq.error, message: kq.message }, kq.status);
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json(kq);
});

// POST /api/phieu-xuat-kho/:id/huy-neu-trong - dong man chi tiet 1 PXK "Dang tao phieu" khong con dong nao ->
// tu huy phieu (chot 2026-09-28, muc 3: "phiếu trống nếu người dùng tắt đi sẽ tự hủy bỏ"). Khong trong -> bo qua.
phieuXuatKho.post("/:id/huy-neu-trong", async (c) => {
  const pxkId = c.req.param("id");
  // v1.538: + Kho / nguoi nhan / nguoi tao phieu huy duoc phieu TRONG (huyPxkNeuTrong chi huy khi khong con dong nao - vo hai).
  if (!canTacNghiep(c) && !canKeToan(c) && !canKho(c)) {
    const p = await c.env.DB.prepare("SELECT nguoi_nhan_hang, nguoi_tao FROM phieu_xuat_kho WHERE id = ?").bind(pxkId).first<{ nguoi_nhan_hang: string | null; nguoi_tao: string | null }>();
    const email = c.get("user").email;
    if (!p || (p.nguoi_nhan_hang !== email && p.nguoi_tao !== email)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  }
  const huy = await huyPxkNeuTrong(c.env.DB, pxkId, c.get("user").email, "Hủy phiếu trống (không còn đơn nào)");
  if (huy) {
    c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
    if (huy.hoanQuy > 0) c.executionCtx.waitUntil(thongBaoHoanQuyPhieuHuy(c.env, c.env.DB, pxkId, huy.hoanQuy));
  }
  return c.json({ ok: true, da_huy: !!huy });
});

// POST /api/phieu-xuat-kho/:id/dong-goi - { anh?: string[] } (chot 2026-09-08: chuan hoa hanh
// dong Kho "Dong goi" giua PXK-/TR- - mirror DUNG khuon phieuTra.ts::/:id/dong-goi ben suachua,
// chi luu anh bien ban vao phieu_xuat_kho_anh, KHONG doi trang_thai_hien_tai. Khac
// "/:id/anh-bien-ban" o tren (do la anh giao nhan CUA KTV nhan hang, sau khi da gui).
phieuXuatKho.post("/:id/dong-goi", async (c) => {
  if (!canKho(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  const id = c.req.param("id");
  const user = c.get("user");
  const pxk = await c.env.DB.prepare(
    "SELECT trang_thai_hien_tai as trang_thai FROM phieu_xuat_kho WHERE id = ?",
  )
    .bind(id)
    .first<{ trang_thai: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if (pxk.trang_thai !== "Da chot xong don xuat") return c.json({ error: "INVALID_STATE" }, 409);

  const body = await c.req.json<{ anh?: string[] }>().catch(() => ({}) as { anh?: string[] });
  if (!Array.isArray(body.anh ?? []) || (body.anh ?? []).length > 20 || (body.anh ?? []).some((u) => !laUrlHttp(u))) return c.json({ error: "INVALID_URL" }, 400);
  const statements = (body.anh || []).map((url) =>
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_anh (phieu_xuat_kho_id, anh_url, nguoi_upload) VALUES (?, ?, ?)").bind(id, url, user.email),
  );
  if (statements.length) await c.env.DB.batch(statements);
  return c.json({ ok: true });
});

// POST /api/phieu-xuat-kho/:id/log - { trang_thai, ghi_chu? } chuyen trang thai tiep theo, dung 8
// trang thai chuan (xem comment dau file):
//  - TN: "Dang tao phieu" -> "Cho ke toan" (chan boi chuyen tien neu co_tien_can_chuyen != null),
//    hoac "Ke toan huy" tu 2 buoc dau (TN tu huy don minh tao nham).
//  - Ke toan: "Cho ke toan" -> "Da chot xong don xuat" (xu ly xong AMIS) hoac "Ke toan huy".
//  - Kho: "Da chot xong don xuat" -> "Dang gui KTV" (can giao vat ly) hoac "Hang tru kho" (khong
//    can giao vat ly - vd tru thang vao ton kho KTV dang giu); tu "Dang gui KTV" -> "Kho da ket
//    thuc" (Kho tu dong thay KTV khi KTV khong phan hoi).
//  - KTV (nguoi nhan hang thuc te, khong gioi han vai tro): "Dang gui KTV" -> "KTV da nhan".
phieuXuatKho.post("/:id/log", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{ trang_thai: string; ghi_chu?: string; ma_van_don?: string; ly_do_huy_pxk?: "loi" | "khong_con_nhu_cau"; da_xac_nhan?: string[] }>();
  const pxk = await c.env.DB.prepare(
    `SELECT so_tien_can_chuyen, trang_thai_chuyen_tien, ma_xuat_kho_xac_nhan, ma_misa, nguoi_nhan_hang, loai_don, version, trang_thai_hien_tai as trang_thai,
       ${mienXuatHieuLucSql("phieu_xuat_kho")} as mien_xuat_hieu_luc, doi_tac_ma FROM phieu_xuat_kho WHERE id = ?`,
  )
    .bind(id)
    .first<{
      so_tien_can_chuyen: number | null;
      trang_thai_chuyen_tien: string | null;
      ma_xuat_kho_xac_nhan: number;
      ma_misa: string | null;
      nguoi_nhan_hang: string | null;
      loai_don: string | null;
      version: number;
      trang_thai: string | null;
      mien_xuat_hieu_luc: MienXuat | null;
      doi_tac_ma: string | null;
    }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if (pxk.trang_thai && (TRANG_THAI_DONG as readonly string[]).includes(pxk.trang_thai)) return c.json({ error: "PHIEU_DA_DONG" }, 409);

  const user = c.get("user");
  const hienTai = pxk.trang_thai ?? "Dang tao phieu";
  const target = body.trang_thai;
  // DAY LUI "Đã chốt xong đơn xuất" -> "Chờ mã MISA" (2026-10-07, phan hoi "ở bước Đã chốt xong đơn xuất => bổ sung nút đẩy lùi
  // và ghi chú lý do"): Kho (hoac Ke toan/Admin) tra phieu ve Ke toan, bat buoc ly do. Giu nguyen ma don hang/ma MISA/chuyen
  // tien; bo co "Đã in phiếu" (Ke toan co the sua phieu -> Kho in lai). Ben khovan van giu dong "cho xu ly" cu (khovan khong co
  // trang thai rut lai) - Ke toan chot lai thi day lai cung order_code, khovan tra ve dong da co (khong tao trung).
  const dayLuiTuKho = target === "Cho ke toan" && hienTai === "Da chot xong don xuat";
  let vetXuatTruoc: string | null = null; // Kho da xem canh bao "con don cho lau hon" ma van gui (lib/canhBaoKho.ts)
  const keToanTruKho = target === "Hang tru kho" && hienTai === "Cho ke toan";
  // DAY LUI "Đang gửi KTV" -> "Đã chốt xong đơn xuất" (2026-10-22, v1.394 - "đơn đã ấn gửi ktv cho phép kho đẩy ngược lại bước
  // trước"): Kho bam nham "Đang gửi KTV" / hang chua di that. Kho/Admin, bat buoc ly do; chan khi KTV dang bao nhan thieu (ticket
  // mo). Giu ma van don + co "Đã in phiếu" (Kho gui lai thi nhap ma moi de ghi de). KHONG lap lai tac dung phu cua "Da chot xong
  // don xuat" (day khovan, bao viec Kho, bao KTV "Ke toan duyet xong"). Han tu xac nhan (trigger trg_pxk_han_tu_nhan) tinh lai khi gui
  // lai; cron tu xac nhan chi xet phieu "Dang gui KTV" nen phieu da day lui khong bi tu dong. Ben khovan khong co trang thai rut lai.
  const dayLuiGuiKtv = target === "Da chot xong don xuat" && hienTai === "Dang gui KTV";

  if (dayLuiGuiKtv) {
    if (!canKho(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    if (!body.ghi_chu?.trim()) return c.json({ error: "MISSING_GHI_CHU" }, 400);
    const moBaoThieu = await c.env.DB.prepare("SELECT id FROM nhan_thieu WHERE phieu_xuat_kho_id = ? AND trang_thai = 'Cho kho kiem tra' LIMIT 1")
      .bind(id)
      .first<{ id: string }>();
    if (moBaoThieu) return c.json({ error: "DANG_BAO_NHAN_THIEU", message: `Phiếu đang có báo nhận thiếu ${moBaoThieu.id} chờ Kho kiểm tra — xử lý ticket trước.` }, 409);
    body.ghi_chu = `Kho đẩy lùi về chờ gửi KTV: ${body.ghi_chu.trim()}`;
  } else if (dayLuiTuKho) {
    if (!canKho(c) && !canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    if (!body.ghi_chu?.trim()) return c.json({ error: "MISSING_GHI_CHU" }, 400);
    body.ghi_chu = `Trả về chờ mã MISA: ${body.ghi_chu.trim()}`;
  } else if (target === "Cho ke toan") {
    if (hienTai !== "Dang tao phieu") return c.json({ error: "INVALID_STATE" }, 409);
    if (!canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    if (!pxk.ma_xuat_kho_xac_nhan) return c.json({ error: "MA_XUAT_KHO_CHUA_XAC_NHAN" }, 409);
    // TU GO KET (2026-11-27 v1.576, bug PMH-002984): phieu da du tien ("TN da duyet") ma con don "Chờ thanh toán" (luong cu bo sot buoc xet
    // lai ton) -> xet lai ngay nhu luc Ke toan xac nhan tien: du hang -> tu duyet, van thieu -> roi phieu mang theo tien sang "Chờ hàng".
    if (pxk.trang_thai_chuyen_tien === "TN da duyet") {
      await xuLyDonChoThanhToan(c.env, c.env.DB, id, user.email, (p) => c.executionCtx.waitUntil(p));
      const sau = await c.env.DB.prepare("SELECT trang_thai_chuyen_tien, so_tien_can_chuyen FROM phieu_xuat_kho WHERE id = ?")
        .bind(id)
        .first<{ trang_thai_chuyen_tien: string | null; so_tien_can_chuyen: number | null }>();
      if (sau) {
        pxk.trang_thai_chuyen_tien = sau.trang_thai_chuyen_tien;
        pxk.so_tien_can_chuyen = sau.so_tien_can_chuyen;
      }
    }
    const coDong = await c.env.DB.prepare("SELECT 1 FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ? LIMIT 1").bind(id).first();
    if (!coDong) return c.json({ error: "PHIEU_TRONG" }, 409);
    if (pxk.so_tien_can_chuyen != null && pxk.trang_thai_chuyen_tien !== "TN da duyet") return c.json({ error: "MISSING_CHUYEN_TIEN_APPROVED" }, 409);
    // Chot 2026-09-30: phieu con don CHUA TN duyet (don can chuyen tien truoc vao phieu tu luc tao, lib/pxkAutoBundle.ts) ->
    // KHONG cho gui Ke toan; TN bo cac don do khoi phieu ("Đơn đã thanh toán" = don giu tien) roi moi gui.
    const { results: chuaDuyet } = await c.env.DB.prepare(
      `SELECT ddh.id, ddh.ma_lk FROM phieu_xuat_kho_dong d JOIN dat_don_hang ddh ON ddh.id = d.dat_don_hang_id
       WHERE d.phieu_xuat_kho_id = ? AND ddh.trang_thai_hien_tai != 'TN da duyet' ORDER BY ddh.id`,
    ).bind(id).all<{ id: string; ma_lk: string }>();
    if (chuaDuyet.length > 0) {
      return c.json({
        error: "DON_CHUA_DUYET",
        ids: chuaDuyet.map((r) => r.id),
        message: `Phiếu còn ${chuaDuyet.length} đơn chưa được TN duyệt: ${chuaDuyet.map((r) => `${r.id} (${r.ma_lk})`).join(", ")}. Bỏ các đơn này khỏi phiếu (chọn "Đơn đã thanh toán" để đơn giữ tiền) rồi mới gửi kế toán.`,
      }, 409);
    }

    // CHOT 2026-08-14: chan cung neu co dong nao qua han "Ly do cham" (24h tu luc "Cho TN duyet",
    // cong T7/CN neu co - xem lib/hanLyDoCham.ts) ma van chua duoc TN giai trinh - bat buoc TN giai
    // trinh (qua POST /don-hang/:id/giai-trinh ben datMuaLinhKien.ts) truoc khi day don len ke toan.
    // SUA (phan hoi QA 2026-08-31, muc #5): moc tinh han GIO LA lan giai trinh GAN NHAT (migration
    // 0014) neu co, khong con "khoa vinh vien" sau lan giai trinh dau tien.
    const { results: dongTrongPxk } = await c.env.DB.prepare(
      `SELECT ddh.id,
         CASE WHEN ddh.loai_don = 'tra_hang' THEN NULL ELSE (SELECT ngay_xu_ly FROM dat_don_hang_log WHERE dat_don_hang_id = ddh.id AND trang_thai = 'Cho TN duyet' ORDER BY id DESC LIMIT 1) END as cho_tn_duyet_at,
         CASE WHEN ddh.loai_don = 'tra_hang' THEN NULL ELSE (SELECT MAX(ngay_tao) FROM dat_don_hang_giai_trinh WHERE dat_don_hang_id = ddh.id) END as last_giai_trinh_at
       FROM phieu_xuat_kho_dong pxkd JOIN dat_don_hang ddh ON ddh.id = pxkd.dat_don_hang_id
       WHERE pxkd.phieu_xuat_kho_id = ?`,
    )
      .bind(id)
      .all<{ id: string; cho_tn_duyet_at: string | null; last_giai_trinh_at: string | null }>();

    const now = nowVN();
    const quaHanIds = (dongTrongPxk as { id: string; cho_tn_duyet_at: string | null; last_giai_trinh_at: string | null }[])
      .filter((d) => {
        const mocThoiGian = mocTinhHanTn(d.last_giai_trinh_at, d.cho_tn_duyet_at);
        return !!mocThoiGian && quaHanLyDoCham(mocThoiGian, now);
      })
      .map((d) => d.id);
    if (quaHanIds.length > 0) return c.json({ error: "THIEU_LY_DO_CHAM", ids: quaHanIds }, 409);
  } else if (target === "Ke toan huy") {
    if (hienTai !== "Dang tao phieu" && hienTai !== "Cho ke toan") return c.json({ error: "INVALID_STATE" }, 409);
    if (!canKeToan(c) && !canTacNghiep(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    // FIX (phan hoi 2026-08-25, hang muc #19): bat buoc ghi_chu khi huy PXK - truoc day khong bat
    // buoc gi.
    if (!body.ghi_chu?.trim()) return c.json({ error: "MISSING_GHI_CHU" }, 400);
    // MOI (2026-09-22, phan hoi "bổ sung việc cho hủy PXK bị lỗi hoặc không còn nhu cầu đặt hàng
    // nữa"): truoc day huy PXK KHONG dung gi toi cac don dang gom ben trong - dat_don_hang.ma_xuat_kho
    // van tro toi PXK da chet, khong bao gio quay lai duoc GET /don-hang-kha-dung (loc ma_xuat_kho IS
    // NULL) - don bi mac ket vinh vien. Bat buoc chon ro 1 trong 2 huong xu ly (xem khoi xu ly sau CAS
    // ben duoi): "loi" (giai phong don ve kha dung) hoac "khong_con_nhu_cau" (huy han don).
    if (body.ly_do_huy_pxk !== "loi" && body.ly_do_huy_pxk !== "khong_con_nhu_cau") {
      return c.json({ error: "MISSING_LY_DO_HUY_PXK" }, 400);
    }
  } else if (target === "Dang tao phieu") {
    // DAY LUI "Chờ mã MISA" -> "Chờ mã HĐ" (2026-09-29, phan hoi "bổ sung chức năng đẩy lùi đơn từ trạng thái chờ mã
    // MISA về chờ mã HĐ cho vai trò kế toán") - Ke toan tra phieu ve TN (sai ma don hang/thong tin...), bat buoc ly do.
    // Giu nguyen ma don hang/ma MISA/chuyen tien da co - TN sua roi "Gửi kế toán" lai nhu binh thuong.
    if (hienTai !== "Cho ke toan") return c.json({ error: "INVALID_STATE" }, 409);
    if (!canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    if (!body.ghi_chu?.trim()) return c.json({ error: "MISSING_GHI_CHU" }, 400);
    body.ghi_chu = `Kế toán trả về chờ mã HĐ: ${body.ghi_chu.trim()}`;
  } else if (target === "Da chot xong don xuat") {
    if (hienTai !== "Cho ke toan") return c.json({ error: "INVALID_STATE" }, 409);
    if (!canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    if (!pxk.ma_misa?.trim()) return c.json({ error: "MISSING_MA_MISA" }, 409);
  } else if (keToanTruKho) {
    // Ke toan chot + "Hang tru kho" 1 buoc (2026-10-12, phan hoi "kế toán có thể chọn chốt xong gửi kho hoặc xác nhận hàng trừ kho
    // để kết thúc luôn"): cung dieu kien voi "Da chot xong don xuat"; khong day khovan, khong bao viec Kho.
    if (!canKeToan(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    if (pxk.loai_don === "tra_hang") return c.json({ error: "INVALID_TRANG_THAI" }, 400);
    if (!pxk.ma_misa?.trim()) return c.json({ error: "MISSING_MA_MISA" }, 409);
  } else if (target === "Dang gui KTV" || target === "Hang tru kho") {
    if (hienTai !== "Da chot xong don xuat") return c.json({ error: "INVALID_STATE" }, 409);
    if (!canKho(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    // CON DON CHO LAU HON (2026-12-30): cho cuoi cung con giu duoc hang truoc khi roi kho.
    const { results: dong } = await c.env.DB.prepare("SELECT dat_don_hang_id AS id FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ?").bind(id).all<{ id: string }>();
    const choLau = await donChoLauHon(c.env.DB, dong.map((d) => d.id));
    if (choLau.length > 0) {
      if (!daXacNhanCanhBao(body.da_xac_nhan, MA_DON_CHO_LAU_HON)) return c.json(loiDonChoLauHon(choLau), 409);
      vetXuatTruoc = ghiChuXuatTruoc(choLau);
    }
  } else if (target === "KTV da nhan") {
    if (hienTai !== "Dang gui KTV") return c.json({ error: "INVALID_STATE" }, 409);
    // CHOT 2026-08-15 (Dot 2, muc F): bat buoc DUNG nguoi nhan hang xac nhan (hoac Admin) - truoc day
    // bat ky ai cung xac nhan duoc.
    if (user.email !== pxk.nguoi_nhan_hang && user.vai_tro !== "Admin") return c.json({ error: "FORBIDDEN_ROLE" }, 403);
    // Dang co bao nhan thieu cho Kho kiem tra (migration 0075) -> cho Kho xu ly (Kho tu choi thi KTV xac nhan lai).
    const moBaoThieu = await c.env.DB.prepare("SELECT id FROM nhan_thieu WHERE phieu_xuat_kho_id = ? AND trang_thai = 'Cho kho kiem tra' LIMIT 1")
      .bind(id)
      .first<{ id: string }>();
    if (moBaoThieu) return c.json({ error: "DANG_BAO_NHAN_THIEU", message: `Phiếu đang có báo nhận thiếu ${moBaoThieu.id} chờ Kho kiểm tra.` }, 409);
  } else if (target === "Kho da ket thuc") {
    if (hienTai !== "Dang gui KTV") return c.json({ error: "INVALID_STATE" }, 409);
    if (!canKho(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  } else if (target === "Kho da nhan hang tra") {
    // SUA (migration 0002_tra_hang_pxk.sql): buoc CUOI rieng cho PXK tra hang (Kho xac nhan da nhan
    // hang VE kho) - thay the cho cap "Dang gui KTV"/"KTV da nhan" cua chieu xuat hang thuong, xem
    // giai thich o comment dau file.
    if (hienTai !== "Da chot xong don xuat") return c.json({ error: "INVALID_STATE" }, 409);
    if (pxk.loai_don !== "tra_hang") return c.json({ error: "INVALID_TRANG_THAI" }, 400);
    if (!canKho(c)) return c.json({ error: "FORBIDDEN_ROLE" }, 403);
  } else {
    return c.json({ error: "INVALID_TRANG_THAI" }, 400);
  }

  // RA SOAT BAO MAT 2026-08-18 (phan hoi Codex #8, migration 0087) - CAS giong applyDonHangLog, xem
  // comment o do.
  const casResult = await c.env.DB.prepare(
    dayLuiTuKho
      ? "UPDATE phieu_xuat_kho SET trang_thai_hien_tai = ?, da_in_phieu = 0, version = version + 1 WHERE id = ? AND version = ?"
      : "UPDATE phieu_xuat_kho SET trang_thai_hien_tai = ?, version = version + 1 WHERE id = ? AND version = ?",
  )
    .bind(target, id, pxk.version)
    .run();
  if (!casResult.meta.changes) return c.json({ error: "STATE_CHANGED" }, 409);
  if (hienTai === "Dang tao phieu" && target !== "Ke toan huy") await khoaDonGiaPxk(c.env.DB, id); // phieu bat dau khoa tien -> luu don gia (TDH-065)
  // Ke toan CHOT phieu (roi "Dang tao phieu"/"Cho ke toan" sang buoc da chot) -> day cac dong co yeu cau xuat hoa don sang DVBH
  // (danh sach "Đơn xuất hóa đơn", lib/hoaDonDvbh.ts). Best-effort, khong chan thao tac.
  if ((hienTai === "Dang tao phieu" || hienTai === "Cho ke toan") && !["Dang tao phieu", "Cho ke toan", "Ke toan huy"].includes(target)) {
    c.executionCtx.waitUntil(pushHoaDonPxkSangDvbh(c.env, id));
  }

  if (keToanTruKho) {
    // Giu moc "Da chot xong don xuat" trong lich su (bao cao toc do xu ly Ke toan doc moc nay).
    await c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, 'Da chot xong don xuat', ?, ?, ?)")
      .bind(id, user.email, nowVN(), "Kế toán chốt xong và xác nhận Hàng trừ kho")
      .run();
  }
  await c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)")
    .bind(id, target, user.email, nowVN(), vetXuatTruoc
      ? noiGhiChu(body.ghi_chu, vetXuatTruoc)
      : body.ghi_chu?.trim() || (keToanTruKho ? "Kế toán xác nhận hàng trừ kho — kết thúc phiếu, không qua Kho" : null))
    .run();
  // Phieu MUA HÀNG CÔNG NỢ ĐỐI TÁC (v1.403): Ke toan chot = GHI NO doi tac (so cong no doi tac tinh luc doc - lib/congNoDoiTac.ts DON_DA_GHI_NO_SQL);
  // day lui ve "Chờ mã MISA" = bo ghi no. Chi ghi them 1 dong lich su cho ro.
  const ghiNo = pxk.doi_tac_ma && ((target === "Da chot xong don xuat" && !dayLuiGuiKtv) || keToanTruKho);
  if (pxk.doi_tac_ma && (ghiNo || dayLuiTuKho)) {
    const tong = await c.env.DB.prepare(
      `SELECT COALESCE(SUM(${TIEN_DON_DOI_TAC_SQL("d")}), 0) AS t FROM phieu_xuat_kho_dong pd JOIN dat_don_hang d ON d.id = pd.dat_don_hang_id
       WHERE pd.phieu_xuat_kho_id = ?`,
    ).bind(id).first<{ t: number }>();
    await c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)")
      .bind(id, target, user.email, nowVN(),
        `${ghiNo ? "Ghi nợ" : "Bỏ ghi nợ"} công nợ đối tác ${pxk.doi_tac_ma}: ${(tong?.t ?? 0).toLocaleString("vi-VN")}đ`)
      .run();
  }

  // MOI (2026-09-22): huy PXK xong thi xu ly tiep cac don dang gom ben trong, theo dung ly_do_huy_pxk
  // da validate o tren - xem giai thich day du o nhanh "Ke toan huy" phia tren.
  if (target === "Ke toan huy") {
    const { results: dongRows } = await c.env.DB.prepare(
      "SELECT dat_don_hang_id FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ?",
    )
      .bind(id)
      .all<{ dat_don_hang_id: string }>();
    const donIds = dongRows.map((r) => r.dat_don_hang_id);

    if (donIds.length > 0) {
      const nowHuy = nowVN();
      if (body.ly_do_huy_pxk === "loi") {
        // Giai phong don ve lai "kha dung" - GIU NGUYEN trang_thai_hien_tai ("TN da duyet"), chi xoa
        // lien ket voi PXK da huy (dung 2 buoc y het DELETE /:id/dong/:donHangId da co o tren).
        await c.env.DB.batch([
          c.env.DB.prepare("DELETE FROM phieu_xuat_kho_dong WHERE phieu_xuat_kho_id = ?").bind(id),
          ...donIds.flatMap((donId) => [
            c.env.DB.prepare("UPDATE dat_don_hang SET ma_xuat_kho = NULL, updated_at = ? WHERE id = ?").bind(nowHuy, donId),
            xoaLoaiChietKhauTuDong(c.env.DB, donId),
          ]),
        ]);
      } else {
        // Khong con nhu cau - huy han cac don. KHONG qua applyDonHangLog (datMuaLinhKien.ts) vi route
        // do da khoa DONG_DA_DONG cho don dang "TN da duyet" (dieu kien bat buoc de duoc gom vao PXK
        // tu dau) - tu lam CAS UPDATE + log truc tiep o day, dich luon la "Da huy" co dinh.
        await c.env.DB.batch([
          ...donIds.flatMap((donId) => [
            c.env.DB.prepare("UPDATE dat_don_hang SET trang_thai_hien_tai = 'Da huy', version = version + 1, updated_at = ? WHERE id = ?").bind(nowHuy, donId),
            c.env.DB.prepare("INSERT INTO dat_don_hang_log (dat_don_hang_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, 'Da huy', ?, ?, ?)").bind(
              donId, user.email, nowHuy, `Huỷ theo phiếu xuất kho ${id}: ${body.ghi_chu!.trim()}`,
            ),
          ]),
        ]);
      }
      // Don duoc giai phong (thanh "chua vao PXK") hoac bi huy -> tong ngay/loai chiet khau cua KTV doi.
      await taiTinhPxkMoCuaKtv(c.env.DB, pxk.nguoi_nhan_hang, user.email, id);
    }
    // Phieu da tra tien (du/1 phan) roi bi huy -> hoan ve quy du, tu tru cho phieu dang cho khac (migration 0047).
    const { hoan } = await canBangPxk(c.env.DB, id, user.email);
    if (hoan > 0) c.executionCtx.waitUntil(thongBaoHoanQuyPhieuHuy(c.env, c.env.DB, id, hoan));
  }

  // Bao NGUOC cho khovan khi 1 buoc Kho duoc xac nhan THANG tren linh-kien-app qua link (them
  // 2026-09-09, phan hoi "khi xác nhận bên hệ thống linh kiện xong => tự bắn api trạng thái mới về
  // cho app khovan") - route nay la duong session (Google OAuth) DUY NHAT xu ly 4 trang thai Kho nay,
  // khac han routes/partnerKho.ts (khovan tu goi vao, khong can bao nguoc vi chinh no la nguon). Best-
  // effort, khong chan thao tac cua Kho neu khovan dang loi/down.
  // 14/12/2026 (E5): thay notifyPxkAdvancedViaApp (chỉ báo handed_over, không kèm bước, chỉ 4 bước Kho) bằng hàng đợi khovan_outbox — trigger trên
  // phieu_xuat_kho.trang_thai_hien_tai, lib/khovanOutbox.ts báo trạng thái hiện tại + bước (KTV đã nhận, hàng trừ kho, Kế toán huỷ…) sau request.

  // Phieu CHI gom dong "TRỪ CÔNG NỢ" (chot 2026-09-29): hang da o kho CUA KTV, khong co giao vat ly -> Ke toan chot xong
  // thi he thong tu "Hang tru kho" thay Kho (khong day sang khovan, khong bao viec cho Kho). Phieu lan dong khac: nhu cu.
  let hangTruKhoTuDong = false;
  if (target === "Da chot xong don xuat" && !dayLuiGuiKtv && pxk.loai_don === "cong_no") {
    const { results: ldx } = await c.env.DB.prepare(
      "SELECT ddh.loai_de_xuat FROM phieu_xuat_kho_dong pxkd JOIN dat_don_hang ddh ON ddh.id = pxkd.dat_don_hang_id WHERE pxkd.phieu_xuat_kho_id = ?",
    )
      .bind(id)
      .all<{ loai_de_xuat: string | null }>();
    hangTruKhoTuDong = ldx.length > 0 && ldx.every((r) => laTruCongNo(r.loai_de_xuat));
  }

  // "Da chot xong don xuat" la moc "san sang cho Kho xu ly" (nguyen tac "Kho chi thao
  // tac qua app kho van", chot 2026-09-07) - day "cho xu ly" sang khovan O DAY, ap dung
  // CA loai_don thuong (mua/cong_no) LAN 'tra_hang' (xem lib/khovanPushClient.ts).
  if (target === "Da chot xong don xuat" && !dayLuiGuiKtv) {
    // Luong C moi (chot 08/09/2026, xem Artifact "Ma tran luong Kho van"): neu PXK nay gom cac
    // dong tra_hang DA ve kho that qua ma "TRA-" (Kho da nhan vat ly, QC da kiem xong - xem
    // routes/traHang.ts), day CHI la thu tuc ke toan/MISA cho lo hang DA co san tai kho - KHONG
    // duoc day 1 luot "cho nhan" MOI sang khovan (se tao hieu lam co 1 lo hang thu 2 dang tren
    // duong ve, trong khi thuc te khong co lan vat ly thu 2 nao - da thong nhat voi nguoi dung
    // 2026-09-08). Thay vao do, tu dong xac nhan "Kho da nhan hang tra" ngay, khong qua khovan.
    let daNhanQuaTraHangBox = false;
    if (pxk.loai_don === "tra_hang") {
      const rows = await c.env.DB.prepare(
        `SELECT COUNT(*) as total, SUM(CASE WHEN ddh.ma_thung_tra IS NOT NULL THEN 1 ELSE 0 END) as with_box
         FROM phieu_xuat_kho_dong pxkd JOIN dat_don_hang ddh ON ddh.id = pxkd.dat_don_hang_id
         WHERE pxkd.phieu_xuat_kho_id = ?`,
      )
        .bind(id)
        .first<{ total: number; with_box: number }>();
      daNhanQuaTraHangBox = !!rows && rows.total > 0 && rows.with_box === rows.total;
      // TRẢ HÀNG CÔNG NỢ - SỬA CHỮA (2026-11-16, v1.507): linh kien du Admin BH ben app doi tra da nhan lai tai kho -> Ke toan chot xong
      // la ket thuc, khong qua Kho xac nhan / khovan.
      if (!daNhanQuaTraHangBox) {
        const { results: ldxTra } = await c.env.DB.prepare(
          "SELECT ddh.loai_de_xuat FROM phieu_xuat_kho_dong pxkd JOIN dat_don_hang ddh ON ddh.id = pxkd.dat_don_hang_id WHERE pxkd.phieu_xuat_kho_id = ?",
        ).bind(id).all<{ loai_de_xuat: string | null }>();
        daNhanQuaTraHangBox = ldxTra.length > 0 && ldxTra.every((r) => laTraHangSuaChua(r.loai_de_xuat));
      }
    }

    if (daNhanQuaTraHangBox) {
      await c.env.DB.batch([
        c.env.DB.prepare("UPDATE phieu_xuat_kho SET trang_thai_hien_tai = 'Kho da nhan hang tra' WHERE id = ?").bind(id),
        c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
          id, "Kho da nhan hang tra", user.email, nowVN(), "Tự động — hàng đã về kho qua mã trả hàng (TRA-), không cần Kho xác nhận lại",
        ),
      ]);
    } else if (hangTruKhoTuDong) {
      await c.env.DB.batch([
        c.env.DB.prepare("UPDATE phieu_xuat_kho SET trang_thai_hien_tai = 'Hang tru kho', version = version + 1 WHERE id = ?").bind(id),
        c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)").bind(
          id, "Hang tru kho", user.email, nowVN(), "Tự động — phiếu TRỪ CÔNG NỢ trừ thẳng kho KTV, không cần Kho xác nhận",
        ),
      ]);
    } else {
      // Hien thi ben khovan phai dung ma MISA (nguoi dung nhap, doi chieu ke toan) - KHONG
      // dung `id` (chi la ID tu sinh de quan ly noi bo, khong co nghia gi voi Ke toan/Kho).
      const displayCode = pxk.ma_misa?.trim() || id;
      const senderLabel = `Xuất kho ${displayCode}` + (pxk.nguoi_nhan_hang ? ` (giao ${pxk.nguoi_nhan_hang})` : "");
      const note = pxk.loai_don === "tra_hang" ? "Trả hàng - chờ Kho xác nhận nhận hàng" : "Xuất kho - chờ Kho gửi/hàng trữ kho";
      await pushPxkToKhovan(c.env, id, senderLabel, pxk.loai_don, note, pxk.ma_misa, buildWorkUrl(c.env, id), pxk.mien_xuat_hieu_luc);
    }
  }

  // Bao "viec moi" cho vai tro SAP xu ly buoc tiep theo (phan hoi 2026-09-05) - PXK khong co
  // email_gs rieng, suy tu cac dat_don_hang da gop vao (xem emailGsListForPxk).
  if (target === "Cho ke toan" || (target === "Da chot xong don xuat" && !hangTruKhoTuDong && !dayLuiGuiKtv) || target === "Dang tao phieu") {
    const role = target === "Cho ke toan" ? "la_ke_toan" : target === "Dang tao phieu" ? "la_tac_nghiep" : "la_kho";
    const body_ =
      target === "Cho ke toan"
        ? dayLuiTuKho
          ? `PXK ${id} bị trả về chờ mã MISA — ${body.ghi_chu}`
          : `PXK ${id} đang chờ bạn chốt kế toán`
        : target === "Dang tao phieu"
          ? `PXK ${id} bị kế toán trả về chờ mã HĐ — ${body.ghi_chu}`
          : `PXK ${id} đã chốt kế toán, chờ bạn xử lý`;
    c.executionCtx.waitUntil(
      (async () => {
        const emailGsList = await emailGsListForPxk(c.env.DB, id);
        const [cat1Emails, pastActors] = await Promise.all([
          emailsForRoleOrQC(c.env.DB, role, emailGsList),
          pastActorsFor(c.env.DB, "phieu_xuat_kho_log", "phieu_xuat_kho_id", id, user.email),
        ]);
        await notifyWorkflowTask(c.env, c.env.DB, {
          cat1Emails,
          otherRoles: PXK_ROLES.filter((r) => r !== role),
          emailGsList,
          pastActors,
          title: "Phiếu xuất kho",
          body: body_,
          linkType: "phieu_xuat_kho",
          linkId: id,
        });
      })(),
    );
  }

  // Muc E (Dot 2): Kho tach rieng "Ma van don" khoi ghi_chu chung, chi ap dung luc chuyen "Dang gui KTV".
  if (target === "Dang gui KTV" && body.ma_van_don?.trim()) {
    await c.env.DB.prepare("UPDATE phieu_xuat_kho SET ma_van_don = ? WHERE id = ?").bind(body.ma_van_don.trim(), id).run();
  }

  // Thong bao "chung" cho KTV nhan hang (phan hoi 2026-08-26) - 2 moc PXK dang tien trien ma KTV quan
  // tam: Ke toan xu ly xong (sap toi luot Kho gui hang) va Kho da thuc su gui di. Bo qua neu nguoi
  // vua thao tac CHINH LA KTV nhan hang do (hiem, nhung tranh tu bao chinh minh).
  if ((target === "Da chot xong don xuat" || target === "Dang gui KTV" || keToanTruKho) && pxk.nguoi_nhan_hang && pxk.nguoi_nhan_hang !== user.email) {
    const noiDung =
      dayLuiGuiKtv
        ? `Phiếu xuất kho ${id} của bạn được Kho đưa về chờ gửi (chưa gửi hàng) — ${body.ghi_chu}`
        : keToanTruKho
        ? `Phiếu xuất kho ${id} của bạn đã được Kế toán chốt — hàng trừ kho, phiếu kết thúc`
        : target === "Da chot xong don xuat"
          ? `Phiếu xuất kho ${id} của bạn đã được Kế toán duyệt xong`
          : `Phiếu xuất kho ${id} của bạn đã được Kho gửi hàng${thongTinThung(body.ma_van_don, body.ghi_chu)}`;
    c.executionCtx.waitUntil(
      (async () => {
        await c.env.DB.prepare(
          "INSERT INTO thong_bao_ktv (nguoi_nhan, loai, noi_dung, link_type, link_id, ngay_tao) VALUES (?, ?, ?, 'phieu_xuat_kho', ?, ?)",
        )
          .bind(pxk.nguoi_nhan_hang, target === "Dang gui KTV" ? "kho_da_gui" : "pxk_da_duyet", noiDung, id, nowVN())
          .run();
        // Day Web Push ngay (phan hoi 2026-08-26) - xem lib/webPush.ts.
        await sendPushToUser(c.env, pxk.nguoi_nhan_hang!, { title: "Phiếu xuất kho", body: noiDung, url: "/" });
      })(),
    );
  }

  // Auto-claim khu vuc phu trach (muc F) - chi khi nguoi xu ly THUC SU la Kho/Ke toan (khong tinh
  // Admin/TN dung quyen "canTacNghiep" bypass o nhanh "Ke toan huy"). 1 PXK co the gom dong tu nhieu
  // phieu_dat khac nhau (nguoi nhan hang khac nhau) - auto-claim TUNG email_gs lien quan.
  if (user.la_kho || user.la_ke_toan) {
    const { results: gsRows } = await c.env.DB.prepare(
      `SELECT DISTINCT ddh.email_gs FROM phieu_xuat_kho_dong pxkd
         JOIN dat_don_hang ddh ON ddh.id = pxkd.dat_don_hang_id
       WHERE pxkd.phieu_xuat_kho_id = ? AND ddh.email_gs IS NOT NULL`,
    )
      .bind(id)
      .all<{ email_gs: string }>();
    c.executionCtx.waitUntil(
      Promise.all((gsRows as { email_gs: string }[]).map((r) => autoClaimGs(c.env.DB, user.email, r.email_gs))).then(() => undefined),
    );
  }

  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true });
});

export default phieuXuatKho;
