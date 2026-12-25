// Kiem tra TDH-048 (ticket thieu hang tu dong + cong tac) tren SQLite trong bo nho dung tu migrations/: node scripts/kiem-tra-tdh048.mjs
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
const GOC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tdh048lk-"));
await build({ stdin: { contents: `export * from "./backend/src/lib/tuDongHoa"; export { nowVN } from "./backend/src/lib/vnTime"; export { signSession } from "./backend/src/lib/jwt"; export { default as pxk } from "./backend/src/routes/phieuXuatKho"; export { default as tdh } from "./backend/src/routes/tuDongHoa"; export { moTicketChoHangTuDong } from "./backend/src/lib/tuDongDuyet"; export { tinhNangSuat } from "./backend/src/lib/nangSuatVaiTro";`, resolveDir: GOC, loader: "ts" }, bundle: true, format: "esm", platform: "node", outfile: path.join(tmp, "m.mjs"), logLevel: "error" });
const m = await import(pathToFileURL(path.join(tmp, "m.mjs")).href);
const sq = new DatabaseSync(":memory:"); sq.exec("PRAGMA foreign_keys = OFF"); const loi = [];
for (const f of fs.readdirSync(path.join(GOC, "migrations")).sort()) try { sq.exec(fs.readFileSync(path.join(GOC, "migrations", f), "utf8")); } catch (e) { loi.push(`${f}: ${e.message}`); }
if (loi.length) console.log("migration loi:", loi);
const st = (sql, b = []) => ({ bind: (...x) => st(sql, x), chay() { const s = sq.prepare(sql); const p = b.map((v) => (v === undefined ? null : v)); if (/^\s*(SELECT|WITH|PRAGMA)/i.test(sql) || /RETURNING/i.test(sql)) return { results: s.all(...p).map((r) => ({ ...r })), meta: {} }; return { results: [], meta: { changes: Number(s.run(...p).changes) } }; }, async all() { return this.chay(); }, async run() { return this.chay(); }, async first(c) { const r = this.chay().results[0] ?? null; return c && r ? r[c] : r; } });
const db = { prepare: (s) => st(s), async batch(ds) { return ds.map((d) => d.chay()); } };
// Khong goi ra ngoai: moi URL he khac la dia chi gia, fetch bi chan.
globalThis.fetch = async () => { throw new Error("chan mang trong kiem tra"); };
const env = { DB: db, SESSION_SECRET: "thu", CASE_LOOKUP_BASE_URL: "http://khong-co", ETX_HR_BASE_URL: "http://khong-co", FRONTEND_URL: "http://khong-co", GIA88_BASE_URL: "http://khong-co", KHOVAN_SYNC_BASE_URL: "http://khong-co" };
const q = (s, ...b) => sq.prepare(s).all(...b).map((r) => ({ ...r }));
const chen = (bang, o) => sq.prepare(`INSERT INTO ${bang} (${Object.keys(o)}) VALUES (${Object.keys(o).map(() => "?")})`).run(...Object.values(o));
let dem = 0; const ok = (ten, f) => { f(); dem++; console.log("  ✓", ten); };
const nay = m.nowVN(), NHOM = 901;
for (const u of [{ email: "ktv@t", la_ktv_dvbh: 1 }, { email: "kt@t", la_ke_toan: 1 }, { email: "ad@t", vai_tro: "Admin" }]) chen("users", { ten: u.email, trang_thai_duyet: "Da duyet", ...u });
for (const l of ["L0", "L1", "L2", "L3", "L4", "L5"]) sq.prepare("INSERT INTO linh_kien (ma_linh_kien, ten_linh_kien) VALUES (?, ?)").run(l, l);
sq.exec("DELETE FROM kho_cong_ty_ton_kho");
const kho = q("SELECT ma FROM kho_cong_ty WHERE bat_tat = 1 LIMIT 1")[0].ma; chen("kho_cong_ty_ton_kho", { kho_ma: kho, ma_hang: "L1", cuoi_ky: 4 }); chen("kho_cong_ty_ton_kho", { kho_ma: kho, ma_hang: "L3", cuoi_ky: 2 });
chen("lk_nhom_thay_the", { id: NHOM, ten_nhom: "N1" }); for (const l of ["L2", "L3"]) chen("lk_nhom_thay_the_ct", { nhom_id: NHOM, ma_lk: l });
const moc = (v) => sq.prepare("INSERT INTO app_settings (key, value, updated_at) VALUES ('ktv_ton_kho_import_meta', '{}', ?) ON CONFLICT(key) DO UPDATE SET updated_at = excluded.updated_at").run(v); moc(nay);
const cotDon = q("PRAGMA table_info(dat_don_hang)");
const don = (n, lk, o = {}) => { const x = { id: `DDH-${n}`, ma_lk: lk, ten_lk_snapshot: lk, so_luong_de_xuat: 1, loai_don: "mua", trang_thai_hien_tai: "Cho hang", nguoi_tao: "ktv@t", ...o };
  for (const c of cotDon) if (c.notnull && c.dflt_value === null && !(c.name in x) && !c.pk) x[c.name] = /INT|REAL|NUM/i.test(c.type) ? 0 : "x"; chen("dat_don_hang", x); };
const ve = (n, lk, tt = "Cho kho xu ly", o = {}) => { don(n, lk); chen("thieu_lk", { id: `TLK-${n}`, dat_don_hang_id: `DDH-${n}`, nguoi_tao: "ktv@t", ngay_tao: nay, ...o }); chen("thieu_lk_log", { thieu_lk_id: `TLK-${n}`, trang_thai: tt, nguoi_xu_ly: "ktv@t", ngay_xu_ly: nay }); };
const buoc = (n) => q("SELECT trang_thai FROM thieu_lk_log WHERE thieu_lk_id = ? ORDER BY id", `TLK-${n}`).map((r) => r.trang_thai);

console.log("1. Ticket thieu hang");
ve(0, "L0"); ve(1, "L1"); ve(2, "L2"); ve(4, "L4", "Mua hang da dat", { ma_eo_mua: "3TDO-9" }); ve(5, "L4"); ve(6, "L5", "Kho da tiep nhan");
await m.tuXuLyTicket(env); ok("TAT: khong lam gi", () => assert.deepEqual(buoc(0), ["Cho kho xu ly"]));
await m.ghiCongTac(db, "ticket", "thu", "x", "ad@t"); await m.tuXuLyTicket(env); await m.tuXuLyTicket(env);
ok("CHAY THU: chi nhat ky, khong lap", () => { assert.deepEqual(buoc(0), ["Cho kho xu ly"]); assert.equal(q("SELECT * FROM tu_dong_hoa_log").length, 4); });
await m.ghiCongTac(db, "ticket", "bat", "x", "ad@t"); moc("2026-01-01 08:00:00"); await m.tuXuLyTicket(env); ok("ton kho cu -> khong doan", () => assert.deepEqual(buoc(0), ["Cho kho xu ly"]));
moc(nay); await m.tuXuLyTicket(env);
ok("het hang -> tiep nhan + chuyen Mua hang", () => assert.deepEqual(buoc(0), ["Cho kho xu ly", "Kho da tiep nhan", "Cho mua hang"]));
ok("kho con hang / ma thay the con / dang co don mua -> chi tiep nhan", () => { for (const n of [1, 2, 5]) assert.deepEqual(buoc(n), ["Cho kho xu ly", "Kho da tiep nhan"], `TLK-${n}`); });
ok("ghi ro can cu", () => { const g = (n) => q("SELECT ghi_chu v FROM thieu_lk_log WHERE thieu_lk_id = ? AND trang_thai = 'Kho da tiep nhan'", `TLK-${n}`)[0].v; assert.match(g(1), /kho còn hàng/); assert.match(g(2), /mã thay thế còn hàng: L3/); assert.match(g(5), /3TDO-9/); });
ok("ticket Kho da nhan tay -> khong dung", () => assert.deepEqual(buoc(6), ["Kho da tiep nhan"]));
await m.tuXuLyTicket(env); ok("chay lai khong lap", () => assert.equal(buoc(0).length, 3));
don(7, "L0"); const id7 = await m.moTicketChoHangTuDong(env, db, "DDH-7", "ktv@t", "hết hàng"); ok("mo ticket moi -> di thang Mua hang", () => assert.equal(q("SELECT trang_thai v FROM thieu_lk_log WHERE thieu_lk_id = ? ORDER BY id DESC LIMIT 1", id7)[0].v, "Cho mua hang"));

console.log("2. Phieu xuat + cong tac");
const { Hono } = await import("hono"); const app = new Hono(); app.route("/api/phieu-xuat-kho", m.pxk); app.route("/api/tu-dong-hoa", m.tdh);
const nen = []; const ctx = { waitUntil: (p) => nen.push(Promise.resolve(p).catch(() => {})), passThroughOnException() {} };
const goi = async (e, method, d, body) => { const r = await app.request(d, { method, headers: { Cookie: `dvbh_session=${await m.signSession({ email: e }, "thu", 72 * 3600)}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }, env, ctx); const o = { ma: r.status, d: await r.json().catch(() => null) }; while (nen.length) await nen.shift(); return o; };
const cotP = q("PRAGMA table_info(phieu_xuat_kho)"); const px = { id: "PMH-1", trang_thai_hien_tai: "Cho ke toan", loai_don: "mua", nguoi_nhan_hang: "ktv@t", nguoi_tao: "kt@t" };
for (const c of cotP) if (c.notnull && c.dflt_value === null && !(c.name in px) && !c.pk) px[c.name] = /INT|REAL|NUM/i.test(c.type) ? 0 : "x"; chen("phieu_xuat_kho", px);
const thieu = await goi("kt@t", "POST", "/api/phieu-xuat-kho/PMH-1/log", { trang_thai: "Da chot xong don xuat" }); ok("chua co ma MISA -> van chan chot", () => assert.equal(thieu.d.error, "MISSING_MA_MISA", JSON.stringify(thieu)));
await m.ghiCongTac(db, "phieu", "thu", "x", "ad@t"); const l1 = await goi("kt@t", "PATCH", "/api/phieu-xuat-kho/PMH-1/ma-misa", { ma_misa: "BH01" }); ok("CHAY THU: luu ma, ghi nhat ky, phieu dung yen", () => { assert.equal(l1.ma, 200, JSON.stringify(l1.d)); assert.equal(q("SELECT trang_thai_hien_tai v FROM phieu_xuat_kho")[0].v, "Cho ke toan"); assert.equal(q("SELECT * FROM tu_dong_hoa_log WHERE quy_tac = 'phieu'").length, 1); });
const l2 = await goi("kt@t", "POST", "/api/phieu-xuat-kho/PMH-1/log", { trang_thai: "Da chot xong don xuat", ghi_chu: "Tự chốt sau khi lưu mã MISA" }); ok("luu xong goi chot -> phieu chot", () => { assert.equal(l2.ma, 200, JSON.stringify(l2.d)); assert.equal(q("SELECT trang_thai_hien_tai v FROM phieu_xuat_kho")[0].v, "Da chot xong don xuat"); });
const c1 = await goi("kt@t", "PUT", "/api/tu-dong-hoa/phieu", { che_do: "bat", ly_do: "x" }), c2 = await goi("ad@t", "PUT", "/api/tu-dong-hoa/phieu", { che_do: "bat", ly_do: "x" }), c3 = await goi("kt@t", "GET", "/api/tu-dong-hoa/che-do");
ok("chi Admin doi cong tac; Ke toan doc duoc che do", () => { assert.equal(c1.ma, 403); assert.equal(c2.ma, 200, JSON.stringify(c2.d)); assert.equal(c3.d.phieu, "bat"); });
const c4 = await goi("ad@t", "GET", "/api/tu-dong-hoa"); ok("nhat ky", () => { assert.equal(c4.ma, 200); assert.ok(c4.d.log.length >= 5); });
console.log("3. Bao cao nang suat"); sq.exec("PRAGMA foreign_keys = OFF"); // du lieu mau khong dung du bang danh muc
const T = nay.slice(0, 7), D1 = (gio) => `${T}-01 00:00:${gio}`; // dau thang nay, luon truoc hien tai
const nk = (n, ds) => { don(n, "L0"); chen("thieu_lk", { id: `TLK-${n}`, dat_don_hang_id: `DDH-${n}`, nguoi_tao: "ktv@t", ngay_tao: D1("01") }); for (const [tt, ng, gio] of ds) chen("thieu_lk_log", { thieu_lk_id: `TLK-${n}`, trang_thai: tt, nguoi_xu_ly: ng, ngay_xu_ly: D1(gio) }); };
nk(20, [["Cho kho xu ly", "ktv@t", "01"], ["Kho da tiep nhan", m.NGUOI_MAY, "02"], ["Cho mua hang", m.NGUOI_MAY, "03"], ["Mua hang da dat", "kt@t", "04"]]);
nk(21, [["Cho kho xu ly", "ktv@t", "01"], ["Kho da tiep nhan", "kt@t", "02"]]);
const ns = await m.tinhNangSuat(db, T), cua = (n) => ns.luot.filter((l) => l.doi_tuong_id === `TLK-${n}`);
ok("may tiep nhan -> khong dem cho Kho; Mua hang van dem, tinh tu luc may chuyen", () => { assert.deepEqual(cua(20).map((l) => [l.vai_tro, l.vao_luc]), [["Mua hàng", D1("03")]]); });
ok("Kho tu bam -> van dem 1 luot", () => assert.deepEqual(cua(21).map((l) => l.vai_tro), ["Kho"]));
fs.rmSync(tmp, { recursive: true, force: true }); console.log(`\nDAT ${dem} kiem tra`); process.exit(0);
