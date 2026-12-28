import { Hono, type Context } from "hono";
import type { Env } from "../types";
import { khoaKhop } from "../lib/baoVe";
import { laUrlHttp } from "../lib/anhUpload";
import { nowVN } from "../lib/vnTime";
import { thongTinThung } from "../lib/thongTinThung";
import { sendPushToUser } from "../lib/webPush";
import { bumpVersions } from "../lib/dataVersions";
import { mocGiaiDoanTraHangSql, quaHanGiaiDoanTraHang, traHangTuHuySql } from "../lib/hanLyDoCham";
import { taiAppUserTheoEmail } from "../middleware/loadUser";
import { applyTraHangLog } from "./traHang";
import { buildWorkUrl, SQL_DON_TRA } from "../lib/khovanPushClient";
import { mienXuatHieuLucSql } from "../lib/mienXuat";
import { SQL_TRA_QUA_KHO } from "../lib/khovanOutbox";
import { SQL_TLK, banTinTlk, banTinThb, TLK_DANG_MO, THB_DANG_MO, SQL_NTH, banTinNth, NTH_DANG_MO, type DongTlk, type DongNth } from "../lib/khovanThieuHang";
import { khoXuLyNhanThieu, type BodyKhoNth } from "./nhanThieu";
import { docThb, thbChuyenHopLe, thbGhiBuoc, pushThieuHangBhToSuachua } from "../lib/thieuHangBh";
import { chuanNgayDuKien, loiNgayDuKien } from "../lib/ngayDuKien";
import { applyThieuLkLog } from "./datMuaLinhKien";
import { TT_CHO, baoGsPhieuMoi } from "../lib/gsXacNhanMay";
import { docLyDoGiaiTrinh, giaiTrinhViPham } from "../lib/viPham";
import { dayCongNhiemVu } from "../lib/congNhiemVu";

// Nguyen tac "Kho chi thao tac qua app kho van" (chot 2026-09-07): nhan vien Kho khong
// con dang nhap/thao tac truc tiep trong app nay nua - cac buoc thuoc vai tro Kho trong
// phieu_xuat_kho (Dang gui KTV / Hang tru kho / Kho da ket thuc / Kho da nhan hang tra)
// duoc thuc hien TRONG khovan, khovan goi API sang day. Chi nhan DUNG 4 trang thai nay
// (khong dung chung route voi POST /:id/log session-based) - CHAN CUNG cac buoc Ke
// toan/TN (Cho ke toan, Da chot xong don xuat, Ke toan huy) du logic CAS/log giong het,
// vi cac buoc do KHONG thuoc vai tro Kho.
const partnerKho = new Hono<{ Bindings: Env }>();

partnerKho.use("*", async (c, next) => {
  const key = c.req.header("X-Khovan-Key");
  if (!(await khoaKhop(key, c.env.KHOVAN_PARTNER_API_KEY))) {
    return c.json({ error: "INVALID_KEY" }, 401);
  }
  await next();
});

const TRANG_THAI_DONG = ["KTV da nhan", "Ke toan huy", "Hang tru kho", "Kho da ket thuc", "Kho da nhan hang tra"] as const;
const KHO_TARGETS = ["Dang gui KTV", "Hang tru kho", "Kho da ket thuc", "Kho da nhan hang tra"] as const;
type KhoTarget = (typeof KHO_TARGETS)[number];

// SUA 2026-09-14 (xem giai thich day du trong phieuXuatKho.ts, comment "SUA 2026-09-14" dau file):
// latestStatusExpr() (doc dong log CUOI CUNG lam proxy trang thai that) bi migration 0028 (2026-09-13)
// lam sai lech - cac gia tri "log-only" moi (Da luu ma don hang/Da tai anh bien ban/...) do
// phieuXuatKho.ts ghi vao CHUNG bang phieu_xuat_kho_log khien 2 diem duoi day (dung chung bang do) gate
// sai theo. Bo ham nay, doc thang cot mirror trang_thai_hien_tai (luon dung, chi doi qua UPDATE CAS).

// Mirror POST /:id/dong-goi cua phieuXuatKho.ts (chi luu anh, khong doi trang_thai_hien_tai) -
// them 2026-09-08 de PXK- khop dung 4 hanh dong Kho chuan hoa voi TR- (xem Artifact "Ma tran
// luong Kho van"). actor_label la EMAIL nguoi xu ly ben khovan, cung quy uoc voi /log ben duoi -
// tao placeholder users truoc de tranh FOREIGN KEY constraint (xem giai thich chi tiet duoi).
partnerKho.post("/phieu-xuat-kho/:id/dong-goi", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{ anh?: string[]; actor_label?: string }>().catch(() => ({}) as { anh?: string[]; actor_label?: string });
  const actor = body.actor_label?.trim() || "khovan-system@internal.local";
  await c.env.DB.prepare("INSERT INTO users (email, ten) VALUES (?, ?) ON CONFLICT(email) DO NOTHING")
    .bind(actor, body.actor_label?.trim() ? null : "Kho (qua khovan, chưa rõ người)")
    .run();

  const pxk = await c.env.DB.prepare(
    "SELECT trang_thai_hien_tai as trang_thai FROM phieu_xuat_kho WHERE id = ?",
  )
    .bind(id)
    .first<{ trang_thai: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if (pxk.trang_thai !== "Da chot xong don xuat") return c.json({ error: "INVALID_STATE" }, 409);

  if (!Array.isArray(body.anh ?? []) || (body.anh ?? []).length > 20 || (body.anh ?? []).some((u) => !laUrlHttp(u))) return c.json({ error: "INVALID_URL" }, 400);
  const statements = (body.anh || []).map((url) =>
    c.env.DB.prepare("INSERT INTO phieu_xuat_kho_anh (phieu_xuat_kho_id, anh_url, nguoi_upload) VALUES (?, ?, ?)").bind(id, url, actor),
  );
  if (statements.length) await c.env.DB.batch(statements);
  return c.json({ ok: true });
});

// Luong C moi (chot 08/09/2026, xem Artifact "Ma tran luong Kho van"): khovan goi vao day khi
// Kho quet ma thung "TRA-xxxxxx" va bam "Nhan hang" (dung khuon Luong A - 1 nut duy nhat, khovan
// tu nhan dien tien to). Tim theo ma_thung_tra (KHAC voi /phieu-xuat-kho/:id/log o duoi - id o do
// la chinh phieu_xuat_kho.id, con dat_don_hang.id ("DDH-xxxxxx") khac voi ma_thung_tra ("TRA-
// xxxxxx") vi day la 2 cot rieng, xem migrations/0023_tra_hang_box.sql). Chi chuyen dung 1 buoc
// "Cho kho xac nhan" -> "Cho QC xac nhan" - KHONG con qua nut bam noi bo (xem guard trong
// traHang.ts::applyTraHangLog).
// ---- 07/12/2026: khovan "Giao nhận tại kho 1 lần thao tác" (khovan KE_HOACH_GD0_GD1.md, chốt Q4: hàng trả = thùng TRA-) ----

// GET /ping - khovan "Kiểm tra kết nối": khoá đúng → 200, sai → 401 ở middleware.
partnerKho.get("/ping", (c) => c.json({ ok: true, he: "linhkien" }));

// ---- 14/12/2026: khovan ra soat nua dem (khovan src/lib/raSoatDem.ts) — bat lai day sang khovan cung ngay ----
// GET /ra-soat/trang-thai?ids= — trang thai hien tai cua phieu xuat (id PXK/PMH/PCN/PTL) + thung tra hang (TRA-), toi da 50 ma / lan.
partnerKho.get("/ra-soat/trang-thai", async (c) => {
  const ids = (c.req.query("ids") || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 50);
  const tra = ids.filter((x) => x.toUpperCase().startsWith("TRA-"));
  const pxk = ids.filter((x) => !x.toUpperCase().startsWith("TRA-"));
  const ph = (a: string[]) => a.map(() => "?").join(",");
  const [a, b] = await Promise.all([
    pxk.length ? c.env.DB.prepare(
      `SELECT p.id, p.trang_thai_hien_tai AS trang_thai, p.loai_don, p.ma_van_don, p.ma_misa AS pxk, ${mienXuatHieuLucSql("p")} AS mien_pxk
         FROM phieu_xuat_kho p WHERE p.id IN (${ph(pxk)})`).bind(...pxk).all() : { results: [] },
    tra.length ? c.env.DB.prepare(
      `SELECT d.ma_thung_tra AS id, d.trang_thai_hien_tai AS trang_thai, ${SQL_DON_TRA("d")}, MAX(${SQL_TRA_QUA_KHO("d")}) AS qua_kho
         FROM dat_don_hang d WHERE d.loai_don = 'tra_hang' AND d.ma_thung_tra IN (${ph(tra)}) GROUP BY d.ma_thung_tra`).bind(...tra).all() : { results: [] },
  ]);
  return c.json({ don: [...a.results, ...b.results] });
});

// GET /ra-soat/dang-mo — viec Kho dang mo can co tren khovan: phieu xuat "Da chot xong don xuat" (cho Kho gui / nhan hang tra) + thung TRA- "Cho kho xac nhan".
// Cung ten / ghi chu / loai don nhu luc day (phieuXuatKho.ts, traHang.ts) de khovan tao bo sung ma bi lo (vd 27/11–14/12 tam dung day).
partnerKho.get("/ra-soat/dang-mo", async (c) => {
  const [a, b] = await Promise.all([
    c.env.DB.prepare(
      `SELECT p.id, p.ma_misa AS pxk, p.loai_don, p.nguoi_nhan_hang, ${mienXuatHieuLucSql("p")} AS mien_pxk
         FROM phieu_xuat_kho p WHERE p.trang_thai_hien_tai = 'Da chot xong don xuat' ORDER BY p.id`).all<Record<string, string | null>>(),
    c.env.DB.prepare(
      `SELECT d.ma_thung_tra AS id, d.nguoi_tao, d.ten_lk_snapshot, d.so_luong_de_xuat, ${SQL_DON_TRA("d")}
         FROM dat_don_hang d WHERE d.loai_don = 'tra_hang' AND d.trang_thai_hien_tai = 'Cho kho xac nhan' AND d.ma_thung_tra IS NOT NULL
        GROUP BY d.ma_thung_tra ORDER BY d.ma_thung_tra`).all<Record<string, string | number | null>>(),
  ]);
  const don = [
    ...a.results.map((p) => ({
      id: p.id, pxk: p.pxk, loai_don: p.loai_don, mien_pxk: p.mien_pxk, work_url: buildWorkUrl(c.env, String(p.id)),
      ten: `Xuất kho ${p.pxk?.trim() || p.id}` + (p.nguoi_nhan_hang ? ` (giao ${p.nguoi_nhan_hang})` : ""),
      note: p.loai_don === "tra_hang" ? "Trả hàng - chờ Kho xác nhận nhận hàng" : "Xuất kho - chờ Kho gửi/hàng trữ kho",
    })),
    ...b.results.map((d) => ({
      id: d.id, pxk: d.pxk, ma_su_co: d.ma_su_co, khu_vuc_ma: d.khu_vuc_ma, mien_pxk: d.mien_pxk, loai_don: "tra_hang_qc",
      work_url: buildWorkUrl(c.env, String(d.id)), ten: `KTV ${d.nguoi_tao} trả hàng`, email: d.nguoi_tao,
      note: `Trả hàng "${d.ten_lk_snapshot} (x${d.so_luong_de_xuat})" - chờ Kho nhận, bàn giao QC`,
    })),
  ];
  return c.json({ don });
});

// GET /tra-hang/cho-kho?q=&ktv= - dòng trả hàng "Cho kho xac nhan" có mã thùng TRA- (kể cả đơn quá 10 ngày "tự hủy" hiển thị -
// hàng về muộn Kho vẫn xác nhận được như trên app). ktv = mã KTV (ktv_lien_he.ma_ktv) hoặc email; q = mã thùng / mã đơn / mã LK.
partnerKho.get("/tra-hang/cho-kho", async (c) => {
  const q = (c.req.query("q") || "").trim();
  const ktv = (c.req.query("ktv") || "").trim();
  const where = ["d.loai_don = 'tra_hang'", "d.trang_thai_hien_tai = 'Cho kho xac nhan'", "d.ma_thung_tra IS NOT NULL"];
  const binds: unknown[] = [];
  if (q) {
    const like = `%${q.replace(/[!%_]/g, (m) => "!" + m)}%`;
    // 14/12/2026: tim them theo PXK (ma_xuat_kho) + ma su co SC… / TSC… (khovan: "Các đơn trả thì ưu tiên lấy theo PXK và mã sự cố").
    where.push("(d.ma_thung_tra LIKE ? ESCAPE '!' OR d.id LIKE ? ESCAPE '!' OR d.ma_lk LIKE ? ESCAPE '!' OR d.ma_xuat_kho LIKE ? ESCAPE '!' OR d.ma_yeu_cau_su_co LIKE ? ESCAPE '!')");
    binds.push(like, like, like, like, like);
  }
  if (ktv) {
    where.push("(d.nguoi_tao = ? OR d.nguoi_tao IN (SELECT k.email_dang_nhap FROM ktv_lien_he k WHERE k.ma_ktv = ?))");
    binds.push(ktv, ktv);
  }
  const { results } = await c.env.DB.prepare(
    `SELECT d.id, d.ma_thung_tra, d.nguoi_tao, d.ma_lk, d.ten_lk_snapshot, d.so_luong_de_xuat, d.so_luong_thuc_xuat, d.ma_xuat_kho, d.ma_yeu_cau_su_co,
            (SELECT k.ma_ktv FROM ktv_lien_he k WHERE k.email_dang_nhap = d.nguoi_tao LIMIT 1) AS ma_ktv,
            COALESCE((SELECT k.ten_hien_thi FROM ktv_lien_he k WHERE k.email_dang_nhap = d.nguoi_tao LIMIT 1), (SELECT u.ten FROM users u WHERE u.email = d.nguoi_tao)) AS ten_ktv,
            ${mocGiaiDoanTraHangSql("d")} AS moc_giai_doan, ${traHangTuHuySql("d")} AS qua_10_ngay
       FROM dat_don_hang d WHERE ${where.join(" AND ")} ORDER BY d.updated_at ASC LIMIT 200`,
  ).bind(...binds).all<{ moc_giai_doan: string | null } & Record<string, unknown>>();
  const now = nowVN();
  return c.json({ tra_hang: results.map((r) => ({ ...r, qua_han: quaHanGiaiDoanTraHang("Cho kho xac nhan", r.moc_giai_doan, now) })) });
});

// GET /ly-do-cham - danh mục lý do chậm dùng cho bước Kho xác nhận trả hàng (cùng điều kiện applyTraHangLog).
partnerKho.get("/ly-do-cham", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT id, ten_ly_do FROM settings_ly_do_cham WHERE bat_tat = 1 AND he_thong_su_dung LIKE '%Mua hàng%' ORDER BY id",
  ).all();
  return c.json({ ly_do: results });
});

partnerKho.post("/tra-hang/:maThung/kho-xac-nhan", async (c) => {
  const maThung = c.req.param("maThung");
  type Body = { actor_label?: string; actor_email?: string; so_luong_thuc_nhan?: number; ly_do_cham_id?: number; ghi_chu?: string };
  const body = await c.req.json<Body>().catch(() => ({}) as Body);

  // 07/12/2026: khovan bản mới gửi actor_email = tài khoản Kho thật → chạy ĐÚNG luật Kho bấm trên app (applyTraHangLog: kiểm quyền
  // Kho, sửa SL thực nhận, bắt lý do chậm khi quá hạn, CAS, báo khovan) - KHÔNG tự tạo tài khoản như đường cũ bên dưới.
  if (body.actor_email?.trim()) {
    const user = await taiAppUserTheoEmail(c.env.DB, body.actor_email.trim().toLowerCase());
    if ("error" in user) return c.json({ error: "UNKNOWN_ACTOR", detail: user.error }, 400);
    const d = await c.env.DB.prepare("SELECT id, trang_thai_hien_tai AS trang_thai FROM dat_don_hang WHERE ma_thung_tra = ? AND loai_don = 'tra_hang'")
      .bind(maThung).first<{ id: string; trang_thai: string | null }>();
    if (!d) return c.json({ error: "NOT_FOUND" }, 404);
    if (d.trang_thai !== "Cho kho xac nhan") return c.json({ error: "WRONG_STATE", trang_thai: d.trang_thai }, 400);
    c.set("user", user);
    const ghiChu = ["Kho xác nhận đã nhận hàng (qua Kho vận)", body.ghi_chu?.trim()].filter(Boolean).join(" | ");
    const kq = await applyTraHangLog(c, d.id, "duyet", ghiChu, body.ly_do_cham_id, body.so_luong_thuc_nhan ?? undefined);
    if ("error" in kq) return c.json({ error: kq.error }, kq.status);
    c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
    return c.json({ ok: true, trang_thai: kq.nextTrangThai });
  }

  const actor = body.actor_label?.trim() || "khovan-system@internal.local";
  await c.env.DB.prepare("INSERT INTO users (email, ten) VALUES (?, ?) ON CONFLICT(email) DO NOTHING")
    .bind(actor, body.actor_label?.trim() ? null : "Kho (qua khovan, chưa rõ người)")
    .run();

  const ddh = await c.env.DB.prepare(
    "SELECT id, version, trang_thai_hien_tai as trang_thai FROM dat_don_hang WHERE ma_thung_tra = ? AND loai_don = 'tra_hang'",
  )
    .bind(maThung)
    .first<{ id: string; version: number; trang_thai: string | null }>();
  if (!ddh) return c.json({ error: "NOT_FOUND" }, 404);
  if (ddh.trang_thai !== "Cho kho xac nhan") return c.json({ error: "WRONG_STATE" }, 400);

  const casResult = await c.env.DB.prepare(
    "UPDATE dat_don_hang SET trang_thai_hien_tai = 'Cho QC xac nhan', version = version + 1, updated_at = ? WHERE id = ? AND version = ?",
  )
    .bind(nowVN(), ddh.id, ddh.version)
    .run();
  if (!casResult.meta.changes) return c.json({ error: "STATE_CHANGED" }, 409);

  await c.env.DB.prepare("INSERT INTO tra_hang_log (dat_don_hang_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)")
    .bind(ddh.id, "Cho QC xac nhan", actor, nowVN(), "Kho xac nhan da nhan hang (qua khovan)")
    .run();

  // CHUA bao "viec moi" cho QC o day (roleForTraHangState/notifyWorkflowTask hien noi trong
  // traHang.ts, khong export) - QC van thay don trong GET /api/tra-hang?trang_thai=Cho QC xac
  // nhan binh thuong, chi thieu push chu dong. Co the bo sung sau neu can (tach 2 ham do ra 1
  // module dung chung).
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true });
});

partnerKho.post("/phieu-xuat-kho/:id/log", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{ trang_thai?: string; ghi_chu?: string; ma_van_don?: string; actor_label?: string }>().catch(
    () => ({}) as { trang_thai?: string; ghi_chu?: string; ma_van_don?: string; actor_label?: string },
  );
  const target = body.trang_thai;
  if (!target || !(KHO_TARGETS as readonly string[]).includes(target)) return c.json({ error: "INVALID_TRANG_THAI" }, 400);
  // actor_label ky vong la EMAIL nguoi xu ly ben khovan (xac nhan nguoi dung 2026-09-08: "chỉ cần
  // gửi email người xử lý", khong yeu cau linh-kien-app phai khai bao truoc - 2 he doc lap). Truoc
  // day dung thang lam nguoi_xu_ly (FK toi users(email)) - neu actor_label khong khop 1 email users
  // co san (rat co the xay ra vi Kho khong con tai khoan o day nua, xem comment dau file) thi INSERT
  // log ben duoi FAIL NGAY voi FOREIGN KEY constraint, khien toan bo request 500 nhung UPDATE CAS o
  // tren VAN DA COMMIT rieng (D1 khong tu bao 2 cau lenh trong 1 transaction) - trang_thai_hien_tai
  // bi lech voi trang thai tinh tu log (latestStatusExpr), day chinh la nguyen nhan that (da tai
  // hien qua curl). Sua: tu tao 1 dong users PLACEHOLDER cho email do neu chua ton tai (KHONG cap
  // quyen gi - moi co boolean mac dinh 0, ON CONFLICT DO NOTHING de khong dung cham 1 tai khoan that
  // dang dung neu email trung hop).
  const actor = body.actor_label?.trim() || "khovan-system@internal.local";
  await c.env.DB.prepare("INSERT INTO users (email, ten) VALUES (?, ?) ON CONFLICT(email) DO NOTHING")
    .bind(actor, body.actor_label?.trim() ? null : "Kho (qua khovan, chưa rõ người)")
    .run();

  const pxk = await c.env.DB.prepare(
    "SELECT loai_don, nguoi_nhan_hang, version, trang_thai_hien_tai as trang_thai FROM phieu_xuat_kho WHERE id = ?",
  )
    .bind(id)
    .first<{ loai_don: string | null; nguoi_nhan_hang: string | null; version: number; trang_thai: string | null }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  const hienTai = pxk.trang_thai ?? "Dang tao phieu";
  if ((TRANG_THAI_DONG as readonly string[]).includes(hienTai)) return c.json({ error: "PHIEU_DA_DONG" }, 409);

  const khoTarget = target as KhoTarget;
  if (khoTarget === "Dang gui KTV" || khoTarget === "Hang tru kho") {
    if (hienTai !== "Da chot xong don xuat") return c.json({ error: "INVALID_STATE" }, 409);
  } else if (khoTarget === "Kho da ket thuc") {
    if (hienTai !== "Dang gui KTV") return c.json({ error: "INVALID_STATE" }, 409);
  } else if (khoTarget === "Kho da nhan hang tra") {
    if (hienTai !== "Da chot xong don xuat") return c.json({ error: "INVALID_STATE" }, 409);
    if (pxk.loai_don !== "tra_hang") return c.json({ error: "INVALID_TRANG_THAI" }, 400);
  }

  const casResult = await c.env.DB.prepare(
    "UPDATE phieu_xuat_kho SET trang_thai_hien_tai = ?, version = version + 1 WHERE id = ? AND version = ?",
  )
    .bind(khoTarget, id, pxk.version)
    .run();
  if (!casResult.meta.changes) return c.json({ error: "STATE_CHANGED" }, 409);

  await c.env.DB.prepare("INSERT INTO phieu_xuat_kho_log (phieu_xuat_kho_id, trang_thai, nguoi_xu_ly, ngay_xu_ly, ghi_chu) VALUES (?, ?, ?, ?, ?)")
    .bind(id, khoTarget, actor, nowVN(), body.ghi_chu?.trim() || null)
    .run();

  if (khoTarget === "Dang gui KTV" && body.ma_van_don?.trim()) {
    await c.env.DB.prepare("UPDATE phieu_xuat_kho SET ma_van_don = ? WHERE id = ?").bind(body.ma_van_don.trim(), id).run();
  }

  // Thong bao KTV nhan hang khi Kho da gui (giu nguyen y nghia voi POST /:id/log session-based).
  if (khoTarget === "Dang gui KTV" && pxk.nguoi_nhan_hang) {
    const noiDung = `Phiếu xuất kho ${id} của bạn đã được Kho gửi hàng${thongTinThung(body.ma_van_don, body.ghi_chu)}`;
    c.executionCtx.waitUntil(
      (async () => {
        await c.env.DB.prepare(
          "INSERT INTO thong_bao_ktv (nguoi_nhan, loai, noi_dung, link_type, link_id, ngay_tao) VALUES (?, 'kho_da_gui', ?, 'phieu_xuat_kho', ?, ?)",
        )
          .bind(pxk.nguoi_nhan_hang, noiDung, id, nowVN())
          .run();
        await sendPushToUser(c.env, pxk.nguoi_nhan_hang!, { title: "Phiếu xuất kho", body: noiDung, url: "/" });
      })(),
    );
  }

  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true });
});

// ==== THIẾU HÀNG qua khovan (14/12/2026, khovan KE_HOACH_THONG_BAO_THIEU_HANG.md L1–L4 — Đợt 2) ====
// Kho xử lý ticket thiếu LK (TLK) / thiếu hàng bảo hành (THB) ngay trên khovan. Chạy ĐÚNG luật Kho bấm trên app này (applyThieuLkLog /
// thbChuyenHopLe + thbGhiBuoc) với tài khoản Kho THẬT (actor_email) — lịch sử / SLA / KPI ghi đúng người. Bước Mua hàng / TN / Kế toán bị chặn.
// Báo khovan trạng thái mới: tự qua hàng đợi khovan_outbox (trigger). NTH (KTV báo nhận thiếu): đợt sau.
const TLK_BUOC_KHO = ["Kho da tiep nhan", "Kho da cap nhat", "Da co hang", "Kho xac nhan hang da ve", "Kho tu choi sai TT", "Cho mua hang"] as const;
const THB_BUOC_KHO = ["Kho da tiep nhan", "Cho mua hang", "Kho xac nhan hang da ve", "Kho tu choi"] as const;

async function nguoiKho(c: Context<{ Bindings: Env }>, email?: string) {
  if (!email?.trim()) return { error: "MISSING_ACTOR_EMAIL" } as const;
  const user = await taiAppUserTheoEmail(c.env.DB, email.trim().toLowerCase());
  if ("error" in user) return { error: "UNKNOWN_ACTOR", detail: user.error } as const;
  if (!user.la_kho && user.vai_tro !== "Admin") return { error: "ACTOR_KHONG_PHAI_KHO" } as const;
  return { user } as const;
}

// GET /thieu-hang/cho-kho?cap_nhat_tu= — L1: ticket TLK + THB ĐANG MỞ phần Kho / Mua hàng; có cap_nhat_tu (giờ VN "YYYY-MM-DD HH:MM:SS")
// thì thêm cả ticket đã ĐÓNG có thay đổi sau mốc đó (khovan kéo đối chiếu đóng phiếu lệch). Cùng khuôn bản tin với lúc đẩy.
partnerKho.get("/thieu-hang/cho-kho", async (c) => {
  const tu = (c.req.query("cap_nhat_tu") || "").trim();
  const docLuc = new Date().toISOString();
  const moTlk = JSON.stringify(TLK_DANG_MO), moThb = JSON.stringify(THB_DANG_MO), moNth = JSON.stringify(NTH_DANG_MO);
  const [a, b, n] = await Promise.all([
    c.env.DB.prepare(SQL_TLK(`(l.trang_thai IN (SELECT value FROM json_each(?1))${tu ? " OR l.ngay_xu_ly > ?2" : ""})`) + " ORDER BY t.id LIMIT 3000")
      .bind(...(tu ? [moTlk, tu] : [moTlk])).all<DongTlk>(),
    c.env.DB.prepare(`SELECT id FROM thieu_hang_bh WHERE trang_thai IN (SELECT value FROM json_each(?1))${tu ? " OR ngay_cap_nhat > ?2" : ""} ORDER BY id LIMIT 3000`)
      .bind(...(tu ? [moThb, tu] : [moThb])).all<{ id: string }>(),
    c.env.DB.prepare(SQL_NTH(`(n.trang_thai IN (SELECT value FROM json_each(?1))${tu ? " OR l.ngay_xu_ly > ?2" : ""})`) + " ORDER BY n.id LIMIT 3000")
      .bind(...(tu ? [moNth, tu] : [moNth])).all<DongNth>(),
  ]);
  const thb = await docThb(c.env.DB, b.results.map((r) => r.id));
  return c.json({ items: [...a.results.map((r) => banTinTlk(c.env, r, docLuc)), ...thb.map((r) => banTinThb(c.env, r, docLuc)),
    ...n.results.map((r) => banTinNth(c.env, r, docLuc))], doc_luc: docLuc });
});

// GET /thieu-hang/:loai/:id — L2: chi tiết 1 ticket + nhật ký (mới nhất trước).
partnerKho.get("/thieu-hang/:loai/:id", async (c) => {
  const loai = c.req.param("loai").toUpperCase(), id = c.req.param("id");
  const docLuc = new Date().toISOString();
  if (loai === "TLK") {
    const r = await c.env.DB.prepare(SQL_TLK("t.id = ?")).bind(id).first<DongTlk>();
    if (!r) return c.json({ error: "NOT_FOUND" }, 404);
    const { results: log } = await c.env.DB.prepare(
      "SELECT l.trang_thai, l.nguoi_xu_ly, u.ten AS nguoi_ten, l.ngay_xu_ly, l.ghi_chu FROM thieu_lk_log l LEFT JOIN users u ON u.email = l.nguoi_xu_ly WHERE l.thieu_lk_id = ? ORDER BY l.id DESC",
    ).bind(id).all();
    return c.json({ item: banTinTlk(c.env, r, docLuc), log });
  }
  if (loai === "THB") {
    const [r] = await docThb(c.env.DB, [id]);
    if (!r) return c.json({ error: "NOT_FOUND" }, 404);
    const { results: log } = await c.env.DB.prepare(
      "SELECT l.trang_thai, l.nguoi_xu_ly, u.ten AS nguoi_ten, l.ngay_xu_ly, l.ghi_chu FROM thieu_hang_bh_log l LEFT JOIN users u ON u.email = l.nguoi_xu_ly WHERE l.thieu_hang_bh_id = ? ORDER BY l.id DESC",
    ).bind(id).all();
    return c.json({ item: banTinThb(c.env, r, docLuc), log });
  }
  if (loai === "NTH") {
    const r = await c.env.DB.prepare(SQL_NTH("n.id = ?")).bind(id).first<DongNth>();
    if (!r) return c.json({ error: "NOT_FOUND" }, 404);
    const [dong, log, x] = await Promise.all([
      c.env.DB.prepare(
        `SELECT nd.dat_don_hang_id, nd.so_luong_xuat, nd.so_luong_ktv_bao, nd.so_luong_xac_nhan, nd.so_tien_thieu, d.ma_lk, d.ten_lk_snapshot AS ten_lk
           FROM nhan_thieu_dong nd JOIN dat_don_hang d ON d.id = nd.dat_don_hang_id WHERE nd.nhan_thieu_id = ? ORDER BY nd.dat_don_hang_id`,
      ).bind(id).all(),
      c.env.DB.prepare(
        "SELECT l.trang_thai, l.nguoi_xu_ly, u.ten AS nguoi_ten, l.ngay_xu_ly, l.ghi_chu FROM nhan_thieu_log l LEFT JOIN users u ON u.email = l.nguoi_xu_ly WHERE l.nhan_thieu_id = ? ORDER BY l.id DESC",
      ).bind(id).all(),
      c.env.DB.prepare("SELECT anh, phuong_an, nguoi_bao FROM nhan_thieu WHERE id = ?").bind(id).first<{ anh: string | null; phuong_an: string | null; nguoi_bao: string }>(),
    ]);
    let anh: string[] = [];
    try { anh = JSON.parse(x?.anh ?? "[]"); } catch { anh = []; }
    return c.json({ item: banTinNth(c.env, r, docLuc), log: log.results, nth: { dong: dong.results, anh, phuong_an: x?.phuong_an ?? null, nguoi_bao: x?.nguoi_bao ?? null } });
  }
  return c.json({ error: "INVALID_LOAI" }, 400);
});

// POST /thieu-lk/:id/log — L3 { trang_thai ∈ bước Kho, ghi_chu?, ngay_du_kien_co_hang?, ma_lk_tuong_duong?, actor_email } → applyThieuLkLog.
partnerKho.post("/thieu-lk/:id/log", async (c) => {
  type Body = { trang_thai?: string; ghi_chu?: string; ngay_du_kien_co_hang?: string; ma_lk_tuong_duong?: string; actor_email?: string };
  const body = await c.req.json<Body>().catch(() => ({}) as Body);
  if (!(TLK_BUOC_KHO as readonly string[]).includes(body.trang_thai ?? "")) return c.json({ error: "BUOC_KHONG_PHAI_CUA_KHO" }, 400);
  const nk = await nguoiKho(c, body.actor_email);
  if ("error" in nk) return c.json(nk, 400);
  c.set("user", nk.user);
  const kq = await applyThieuLkLog(c, c.req.param("id"), body.trang_thai!, body.ghi_chu, body.ngay_du_kien_co_hang, undefined, body.ma_lk_tuong_duong, true); // app Kho van khong co hop canh bao vuot tran -> van luu, nhat ky ghi so vuot
  if ("error" in kq) return c.json({ error: kq.error, ...(kq.message ? { message: kq.message } : {}) }, kq.status);
  c.executionCtx.waitUntil(bumpVersions(c.env.DB, ["dat_mua_lk"]));
  return c.json({ ok: true });
});

// POST /thieu-hang-bh/:id/log — L4 { trang_thai ∈ bước Kho, ghi_chu?, ngay_du_kien?, actor_email } → thbChuyenHopLe + thbGhiBuoc + báo app Bảo hành.
partnerKho.post("/thieu-hang-bh/:id/log", async (c) => {
  type Body = { trang_thai?: string; ghi_chu?: string; ngay_du_kien?: string; actor_email?: string };
  const body = await c.req.json<Body>().catch(() => ({}) as Body);
  const id = c.req.param("id");
  const den = body.trang_thai ?? "";
  if (!(THB_BUOC_KHO as readonly string[]).includes(den)) return c.json({ error: "BUOC_KHONG_PHAI_CUA_KHO" }, 400);
  const nk = await nguoiKho(c, body.actor_email);
  if ("error" in nk) return c.json(nk, 400);
  const ghiChu = (body.ghi_chu ?? "").trim().slice(0, 1000);
  const ngay = chuanNgayDuKien(body.ngay_du_kien);
  if (ngay && !/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return c.json({ error: "INVALID_NGAY" }, 400);
  const loiNgay = loiNgayDuKien(ngay);
  if (loiNgay) return c.json({ error: loiNgay }, 400);
  const row = await c.env.DB.prepare("SELECT trang_thai FROM thieu_hang_bh WHERE id = ?").bind(id).first<{ trang_thai: string }>();
  if (!row) return c.json({ error: "NOT_FOUND" }, 404);
  if (!thbChuyenHopLe(row.trang_thai, den, { kho: true, muaHang: false })) return c.json({ error: "INVALID_TRANSITION", trang_thai: row.trang_thai }, 400);
  if (den === "Kho tu choi" && !ghiChu) return c.json({ error: "MISSING_LY_DO_TU_CHOI" }, 400);
  const ok = await thbGhiBuoc(c.env.DB, id, row.trang_thai, den, nk.user.email, { ghi_chu: ghiChu || null, ...(ngay ? { ngay_du_kien: ngay } : {}) });
  if (!ok) return c.json({ error: "STATE_CHANGED" }, 409);
  c.executionCtx.waitUntil(pushThieuHangBhToSuachua(c.env, [id]));
  return c.json({ ok: true });
});

// POST /nhan-thieu/:id/kho — L5 (15/12/2026): Kho xử lý "KTV báo nhận thiếu" qua khovan { hanh_dong: tu_choi | dong_y, ghi_chu, phuong_an: gui_bu | hoan_tien,
// dong: [{ dat_don_hang_id, so_luong_nhan }], actor_email } → CÙNG hàm khoXuLyNhanThieu với nút trên app này. Bước Kho không đụng tiền (tiền ở bước Kế toán).
partnerKho.post("/nhan-thieu/:id/kho", async (c) => {
  const body = await c.req.json<BodyKhoNth & { actor_email?: string }>().catch(() => ({}) as BodyKhoNth & { actor_email?: string });
  if (body.hanh_dong !== "tu_choi" && body.hanh_dong !== "dong_y") return c.json({ error: "INVALID_HANH_DONG" }, 400);
  const nk = await nguoiKho(c, body.actor_email);
  if ("error" in nk) return c.json(nk, 400);
  c.set("user", nk.user);
  return khoXuLyNhanThieu(c, c.req.param("id"), { hanh_dong: body.hanh_dong, ghi_chu: body.ghi_chu, phuong_an: body.phuong_an, dong: body.dong });
});

// ---------- CỜ "ĐÃ IN PHIẾU" CỦA PHIẾU XUẤT (15/12/2026, khovan "Chờ kho in / Kho đã in", đồng bộ 2 chiều) ----------
// Mirror PATCH /api/phieu-xuat-kho/:id/da-in-phieu (cờ phụ của Kho, không đổi luồng). Chỉ nhận khi phiếu đang "Da chot xong don xuat" (chờ Kho gửi).
// Đổi cờ → trigger trg_kvo_pxk báo lại khovan (gọi lặp vô hại).
partnerKho.post("/phieu-xuat-kho/:id/da-in-phieu", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{ da_in?: boolean }>().catch(() => ({}) as { da_in?: boolean });
  const pxk = await c.env.DB.prepare("SELECT trang_thai_hien_tai AS trang_thai, da_in_phieu FROM phieu_xuat_kho WHERE id = ?").bind(id).first<{ trang_thai: string | null; da_in_phieu: number }>();
  if (!pxk) return c.json({ error: "NOT_FOUND" }, 404);
  if (pxk.trang_thai !== "Da chot xong don xuat") return c.json({ error: "INVALID_STATE", trang_thai: pxk.trang_thai }, 409);
  const daIn = body.da_in === false ? 0 : 1;
  if (pxk.da_in_phieu !== daIn) await c.env.DB.prepare("UPDATE phieu_xuat_kho SET da_in_phieu = ? WHERE id = ?").bind(daIn, id).run();
  return c.json({ ok: true, da_in: !!daIn });
});

// ---------- GS KHU VỰC XÁC NHẬN MÁY TỪ KHO (15/12/2026, migration 0144 — lib/gsXacNhanMay.ts) ----------

// GET /gs-may/khu-vuc — danh sách khu vực + GS chính (khovan: hiện mặc định theo khu vực KTV, không có thì Kho chọn).
partnerKho.get("/gs-may/khu-vuc", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT k.ma, k.ten, k.gs_email, (SELECT u.ten FROM users u WHERE u.email = k.gs_email) AS gs_ten FROM khu_vuc k ORDER BY k.ten`,
  ).all<{ ma: string; ten: string | null; gs_email: string | null; gs_ten: string | null }>();
  return c.json({ khu_vuc: results });
});

const chuoi = (v: unknown, max = 500) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

// POST /gs-may — tạo / cập nhật yêu cầu (khovan gọi lặp được: lúc tạo phiếu, đẩy lại, Sửa phiếu). Đã huỷ → mở lại lượt chờ mới.
// Đã có kết quả GS (xác nhận / từ chối) → chỉ cập nhật thông tin hiển thị, không đổi trạng thái.
partnerKho.post("/gs-may", async (c) => {
  const b = await c.req.json<Record<string, unknown>>().catch(() => null);
  const id = chuoi(b?.id, 64), ma = chuoi(b?.ma_phieu, 64);
  if (!b || !id || !ma) return c.json({ error: "THIEU_ID" }, 400);
  const khuVuc = chuoi(b.khu_vuc_ma, 50), emailGs = chuoi(b.email_gs, 200)?.toLowerCase() ?? null;
  if (!khuVuc && !emailGs) return c.json({ error: "THIEU_GS", message: "Chưa chọn khu vực / GS" }, 422);
  if (khuVuc && !(await c.env.DB.prepare("SELECT 1 FROM khu_vuc WHERE ma = ?").bind(khuVuc).first())) {
    return c.json({ error: "KHU_VUC_KHONG_CO", message: `Khu vực ${khuVuc} không có bên app Đặt LK` }, 422);
  }
  const now = nowVN();
  const cu = await c.env.DB.prepare("SELECT trang_thai FROM gs_xac_nhan_may WHERE id = ?").bind(id).first<{ trang_thai: string }>();
  const moLai = !cu || cu.trang_thai === "Da huy";
  const vals = [
    ma, khuVuc, emailGs, chuoi(b.ktv_ma, 100), chuoi(b.nguoi_gui, 200), chuoi(b.loai_doi_tuong, 20), chuoi(b.hang, 20), chuoi(b.tinh_trang, 20),
    chuoi(b.nhan_hang, 100), typeof b.so_thung === "number" ? b.so_thung : null, chuoi(b.dvvc, 100), chuoi(b.ma_van_chuyen, 100), chuoi(b.ma_yeu_cau, 400),
    chuoi(b.ghi_chu, 2000), chuoi(b.mien, 5), chuoi(b.kho_nguoi_nhan, 200), chuoi(b.kho_nhan_luc, 40),
  ];
  const lenh: D1PreparedStatement[] = [];
  if (!cu) {
    lenh.push(c.env.DB.prepare(
      `INSERT INTO gs_xac_nhan_may (id, ma_phieu, khu_vuc_ma, email_gs, ktv_ma, nguoi_gui, loai_doi_tuong, hang, tinh_trang, nhan_hang, so_thung, dvvc,
         ma_van_chuyen, ma_yeu_cau, ghi_chu, mien, kho_nguoi_nhan, kho_nhan_luc, trang_thai, tao_luc, cap_nhat_luc)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(id, ...vals, TT_CHO, now, now));
  } else {
    lenh.push(c.env.DB.prepare(
      `UPDATE gs_xac_nhan_may SET ma_phieu = ?, khu_vuc_ma = ?, email_gs = ?, ktv_ma = ?, nguoi_gui = ?, loai_doi_tuong = ?, hang = ?, tinh_trang = ?, nhan_hang = ?,
         so_thung = ?, dvvc = ?, ma_van_chuyen = ?, ma_yeu_cau = ?, ghi_chu = ?, mien = ?, kho_nguoi_nhan = ?, kho_nhan_luc = ?, cap_nhat_luc = ?
         ${moLai ? ", trang_thai = ?, tao_luc = ?, nguoi_xu_ly = NULL, xu_ly_luc = NULL, ly_do = NULL" : ""}
       WHERE id = ?`).bind(...vals, now, ...(moLai ? [TT_CHO, now] : []), id));
  }
  if (moLai) lenh.push(c.env.DB.prepare("INSERT INTO gs_xac_nhan_may_log (phieu_id, trang_thai, moc, nguoi, ghi_chu, luc) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(id, TT_CHO, now, chuoi(b.kho_nguoi_nhan, 200), "Kho gửi yêu cầu xác nhận (khovan)", now));
  await c.env.DB.batch(lenh);
  if (moLai) c.executionCtx.waitUntil(baoGsPhieuMoi(c.env, { ma_phieu: ma, khu_vuc_ma: khuVuc, email_gs: emailGs, nguoi_gui: chuoi(b.nguoi_gui, 200) }));
  return c.json({ ok: true, trang_thai: moLai ? TT_CHO : cu!.trang_thai });
});

// POST /gs-may/:id/huy — Kho đổi phương án khi GS chưa xử lý. Đã xác nhận / từ chối → 409.
partnerKho.post("/gs-may/:id/huy", async (c) => {
  const id = c.req.param("id");
  const cu = await c.env.DB.prepare("SELECT trang_thai, tao_luc FROM gs_xac_nhan_may WHERE id = ?").bind(id).first<{ trang_thai: string; tao_luc: string }>();
  if (!cu) return c.json({ ok: true, khong_co: true });
  if (cu.trang_thai === "Da huy") return c.json({ ok: true });
  if (cu.trang_thai !== TT_CHO) return c.json({ error: "DA_XU_LY", trang_thai: cu.trang_thai }, 409);
  const now = nowVN();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE gs_xac_nhan_may SET trang_thai = 'Da huy', cap_nhat_luc = ? WHERE id = ? AND trang_thai = ?").bind(now, id, TT_CHO),
    c.env.DB.prepare("INSERT INTO gs_xac_nhan_may_log (phieu_id, trang_thai, moc, nguoi, ghi_chu, luc) VALUES (?, 'Da huy', ?, NULL, 'Kho đổi phương án (khovan)', ?)")
      .bind(id, cu.tao_luc, now),
  ]);
  return c.json({ ok: true });
});

// GET /gs-may/trang-thai?ids=a,b — khovan đối chiếu định kỳ (phòng sót hàng đợi). Tối đa 100 mã.
partnerKho.get("/gs-may/trang-thai", async (c) => {
  const ids = (c.req.query("ids") || "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 100);
  if (!ids.length) return c.json({ phieu: [] });
  const { results } = await c.env.DB.prepare(
    `SELECT g.id, g.trang_thai, g.nguoi_xu_ly, (SELECT u.ten FROM users u WHERE u.email = g.nguoi_xu_ly) AS nguoi_xu_ly_ten, g.xu_ly_luc, g.ly_do
       FROM gs_xac_nhan_may g WHERE g.id IN (SELECT value FROM json_each(?))`,
  ).bind(JSON.stringify(ids)).all();
  return c.json({ phieu: results });
});

// GET /vi-pham/dang-mo — 16/12/2026 (khovan chia menu "Tồn quá hạn" theo SLA hệ gốc; chủ hệ thống: "kéo về từ các mốc sla của từng hệ thống gốc").
// Chỉ đọc: vi phạm SLA CÒN MỞ (thực thể chưa rời bước, lib/viPham.ts quetViPham ghi) của các bước liên quan Kho + GS xác nhận máy từ kho,
// kèm cấu hình sla_buoc của các bước đó. khovan kéo mỗi 30 phút và thay toàn bộ bản sao. gs_xac_nhan_may: doi_tuong_id = ma_phieu,
// khovan_id = id phiếu bên khovan (gs_xac_nhan_may.id do khovan đặt).
const BUOC_KHOVAN = ["kho_thieu", "mua_hang_dat", "kho_xuat", "th_kho", "gs_xac_nhan_may"];
partnerKho.get("/vi-pham/dang-mo", async (c) => {
  const ds = JSON.stringify(BUOC_KHOVAN);
  const [vp, sla] = await c.env.DB.batch([
    c.env.DB.prepare(
      `SELECT v.buoc, v.doi_tuong_id, v.phieu_xuat_kho_id, v.moc_vao, v.han, v.so_gio_sla,
              v.id, v.bo_phan, v.trang_thai, v.han_giai_trinh, v.ly_do, v.phan_loai_loi, v.nguoi_giai_trinh, v.giai_trinh_luc,
              CASE WHEN v.buoc = 'gs_xac_nhan_may' THEN (SELECT g.id FROM gs_xac_nhan_may g WHERE g.ma_phieu = v.doi_tuong_id ORDER BY g.tao_luc DESC LIMIT 1) END AS khovan_id
         FROM vi_pham v WHERE v.ket_thuc_luc IS NULL AND v.buoc IN (SELECT value FROM json_each(?)) ORDER BY v.han LIMIT 5000`,
    ).bind(ds),
    c.env.DB.prepare("SELECT ma, so_gio, tinh_cuoi_tuan, bat_tat FROM sla_buoc WHERE ma IN (SELECT value FROM json_each(?))").bind(ds),
  ]);
  return c.json({ vi_pham: vp.results, sla: sla.results, doc_luc: nowVN() });
});

// ==== GIẢI TRÌNH vi phạm SLA từ khovan (16/12/2026 — khovan bắt buộc giải trình tồn / quá SLA, ghi NGƯỢC về hệ gốc) ====
// Cùng danh mục lý do + cùng kiểm tra / UPDATE với màn "Quá hạn & vi phạm" (lib/viPham.ts giaiTrinhViPham). Chỉ nhận ca bo_phan = 'kho'.
partnerKho.get("/vi-pham/ly-do", async (c) => c.json(await docLyDoGiaiTrinh(c.env.DB)));

// POST /vi-pham/:id/giai-trinh { ly_do, noi_dung, phan_loai_loi (noi_bo | doi_tac), bang_chung?: string[] (link ảnh Drive), actor_email }
// nguoi_giai_trinh = actor_email (người bấm bên khovan — không bắt buộc có tài khoản app này). Ca "Ton CEO" → 409 DA_GAN_THE như màn nội bộ.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
partnerKho.post("/vi-pham/:id/giai-trinh", async (c) => {
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);
  const email = typeof b.actor_email === "string" ? b.actor_email.trim().toLowerCase() : "";
  if (!email) return c.json({ error: "MISSING_ACTOR_EMAIL" }, 400);
  if (email.length > 200 || !EMAIL_RE.test(email)) return c.json({ error: "ACTOR_EMAIL_KHONG_HOP_LE" }, 400);
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) return c.json({ error: "NOT_FOUND" }, 404);
  const kq = await giaiTrinhViPham(c.env.DB, id, b, email, (v) => (v.bo_phan === "kho" ? null : "KHONG_PHAI_BO_PHAN_KHO"));
  if (!kq.ok) return c.json(kq.message ? { error: kq.error, message: kq.message } : { error: kq.error }, kq.status);
  c.executionCtx.waitUntil(dayCongNhiemVu(c.env).then(() => undefined).catch(() => undefined));
  return c.json({ ok: true });
});

export default partnerKho;
