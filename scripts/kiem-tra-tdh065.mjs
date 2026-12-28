// Kiem tra TDH-065 (dong bo ten linh kien sang don chua chot) tren SQLite trong bo nho dung tu migrations/: node scripts/kiem-tra-tdh065.mjs
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
const GOC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tdh065-"));
await build({ stdin: { contents: `export { runGia88Sync } from "./backend/src/lib/gia88Sync"; export { signSession } from "./backend/src/lib/jwt"; export { nowVN } from "./backend/src/lib/vnTime"; export { lenhDongBoTen } from "./backend/src/lib/dongBoDonDanhMuc"; export { default as st } from "./backend/src/routes/settingsDatMua"; export { default as lk } from "./backend/src/routes/lkSettings";`, resolveDir: GOC, loader: "ts" }, bundle: true, format: "esm", platform: "node", outfile: path.join(tmp, "m.mjs"), logLevel: "error" });
const m = await import(pathToFileURL(path.join(tmp, "m.mjs")).href);
const sq = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false }); const loi = [];
for (const f of fs.readdirSync(path.join(GOC, "migrations")).sort()) try { sq.exec(fs.readFileSync(path.join(GOC, "migrations", f), "utf8")); } catch (e) { loi.push(`${f}: ${e.message}`); }
if (loi.length) console.log("migration loi:", loi);
const st = (sql, b = []) => ({ bind: (...x) => st(sql, x), chay() { const s = sq.prepare(sql); const p = b.map((v) => (v === undefined ? null : v)); if (/^\s*(SELECT|WITH|PRAGMA)/i.test(sql) || /RETURNING/i.test(sql)) return { results: s.all(...p).map((r) => ({ ...r })), meta: {} }; return { results: [], meta: { changes: Number(s.run(...p).changes) } }; }, async all() { return this.chay(); }, async run() { return this.chay(); }, async first(c) { const r = this.chay().results[0] ?? null; return c && r ? r[c] : r; } });
const db = { prepare: (s) => st(s), async batch(ds) { sq.exec("BEGIN"); try { const r = ds.map((d) => d.chay()); sq.exec("COMMIT"); return r; } catch (e) { sq.exec("ROLLBACK"); throw e; } } };
let gia88 = []; // bang gia doi tac gia lap; moi duong khac bi chan
globalThis.fetch = async (u) => { if (String(u).startsWith("http://gia88")) return Response.json({ brand: "3t", count: gia88.length, items: gia88 }); throw new Error("chan mang trong kiem tra"); };
const env = { DB: db, SESSION_SECRET: "thu", GIA88_BASE_URL: "http://gia88", GIA88_API_KEY: "x" };
const q = (s, ...b) => sq.prepare(s).all(...b).map((r) => ({ ...r }));
const chen = (bang, o) => { sq.exec("PRAGMA foreign_keys = OFF"); const x = { ...o }; for (const c of q(`PRAGMA table_info(${bang})`)) if (c.notnull && c.dflt_value === null && !(c.name in x) && !(c.pk && c.type === "INTEGER")) x[c.name] = /INT|REAL|NUM/i.test(c.type) ? 0 : "x"; sq.prepare(`INSERT INTO ${bang} (${Object.keys(x)}) VALUES (${Object.keys(x).map(() => "?")})`).run(...Object.values(x)); };
let dem = 0; const ok = (ten, f) => { f(); dem++; console.log("  ✓", ten); };
const nay = m.nowVN();
const item = (ma, ten, o = {}) => ({ ma, tenLinhKien: ten, giaNY: 100000, giaKTV: 80000, giaDuPhong: 60000, giaEU: 120000, donViNhap: null, nhanHang: null, thietBi: null, donViTinh: null, ghiChuDacBiet: null, camBan: false, boMa: false, ...o });

chen("users", { email: "mh@t", ten: "Mua hang", la_mua_hang: 1, trang_thai_duyet: "Da duyet" });
chen("users", { email: "ad@t", ten: "Admin", vai_tro: "Admin", trang_thai_duyet: "Da duyet" });
const lk = (ma, ten, o = {}) => chen("linh_kien", { ma_linh_kien: ma, ten_linh_kien: ten, gia_ban: 100000, gia_du_phong: 60000, gia_eu: 120000, gia_tri_cong_no: 80000, cam_ban: 0, bo_ma: 0, trang_thai_ma: "Da xac nhan", co_tren_gia88: 1, don_vi: "Linh kiện", nhom_lk: "karofi", ...o });
const don = (id, ma, ten, o = {}) => chen("dat_don_hang", { id, ma_lk: ma, ten_lk_snapshot: ten, loai_don: "mua", so_luong_de_xuat: 1, trang_thai_hien_tai: "TN da duyet", nguoi_tao: "ad@t", ngay_tao: nay, ...o });
const pxk = (id, tt, dons) => { chen("phieu_xuat_kho", { id, ma_xuat_kho: id, trang_thai_hien_tai: tt, nguoi_tao: "ad@t", loai_don: "mua" }); for (const d of dons) chen("phieu_xuat_kho_dong", { phieu_xuat_kho_id: id, dat_don_hang_id: d }); };
const ten = (id) => q("SELECT ten_lk_snapshot v FROM dat_don_hang WHERE id = ?", id)[0].v;
const thb = (id, ma, t, tt) => chen("thieu_hang_bh", { id, nguon_id: id, ma_lk: ma, ten_lk: t, trang_thai: tt, ngay_tao: nay, ngay_cap_nhat: "2026-01-01 00:00:00" });
const tenThb = (id) => q("SELECT ten_lk v FROM thieu_hang_bh WHERE id = ?", id)[0].v;
const log = (ma, h) => q("SELECT * FROM linh_kien_log WHERE ma_linh_kien = ? AND hanh_dong = ? ORDER BY id", ma, h);

// moi trang thai trong bang pham vi cua BRD
const bo = (ma, cu) => {
  const d = (n, o) => don(`${ma}-${n}`, ma, cu, o);
  d("cho-hang", { trang_thai_hien_tai: "Cho hang" }); d("cho-tt", { trang_thai_hien_tai: "Cho thanh toan" }); d("tra", { loai_don: "tra_hang", trang_thai_hien_tai: "Cho kho xac nhan" });
  d("cho-gom", {}); d("dang-tao", {}); d("cho-kt", {}); d("mo-lai", {}); d("da-chot", {}); d("dang-gui", {}); d("da-nhan", {}); d("tru-kho", {});
  d("huy", { trang_thai_hien_tai: "Da huy" }); d("tu-choi", { trang_thai_hien_tai: "TN tu choi" }); d("tra-tu-choi", { loai_don: "tra_hang", trang_thai_hien_tai: "Tu choi" });
  d("sua-chua", { nguon_ngoai: "suachua", nguon_ngoai_id: ma, trang_thai_hien_tai: "SC cho kho in" });
  pxk(`P-${ma}-1`, "Dang tao phieu", [`${ma}-dang-tao`]); pxk(`P-${ma}-2`, "Cho ke toan", [`${ma}-cho-kt`]); pxk(`P-${ma}-3`, "Da chot xong don xuat", [`${ma}-da-chot`]);
  pxk(`P-${ma}-4`, "Dang gui KTV", [`${ma}-dang-gui`]); pxk(`P-${ma}-5`, "KTV da nhan", [`${ma}-da-nhan`]); pxk(`P-${ma}-6`, "Hang tru kho", [`${ma}-tru-kho`]);
  pxk(`P-${ma}-7`, "Ke toan huy", [`${ma}-mo-lai`]); pxk(`P-${ma}-8`, "Dang tao phieu", [`${ma}-mo-lai`]);
  thb(`THB-${ma}-mo`, ma, cu, "Cho mua hang"); thb(`THB-${ma}-dong`, ma, cu, "Kho xac nhan hang da ve");
};
const DOI = ["cho-hang", "cho-tt", "tra", "cho-gom", "dang-tao", "cho-kt", "mo-lai"], GIU = ["da-chot", "dang-gui", "da-nhan", "tru-kho", "huy", "tu-choi", "tra-tu-choi", "sua-chua"];
const dung = (ma, moi, cu) => { for (const n of DOI) assert.equal(ten(`${ma}-${n}`), moi, `${ma}-${n} phai doi`); for (const n of GIU) assert.equal(ten(`${ma}-${n}`), cu, `${ma}-${n} phai giu`); };

const { Hono } = await import("hono"); const app = new Hono(); app.route("/api/settings", m.st); app.route("/api/lk-settings", m.lk);
const nen = []; const ctx = { waitUntil: (p) => nen.push(Promise.resolve(p).catch(() => {})), passThroughOnException() {} };
const goi = async (e, d, body) => { const r = await app.request(d, { method: "POST", headers: { Cookie: `dvbh_session=${await m.signSession({ email: e }, "thu", 72 * 3600)}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }, env, ctx); const o = { ma: r.status, d: await r.json().catch(() => null) }; while (nen.length) await nen.shift(); return o; };

console.log("1. gia88 doi ten ma dang dung");
lk("A1", "Ten cu"); bo("A1", "Ten cu"); lk("A2", "Khong doi"); don("A2-x", "A2", "Ten la");
gia88 = [item("A1", "Ten moi"), item("A2", "Khong doi")];
await m.runGia88Sync(env, db);
ok("don chua chot doi ten, don da chot / da xuat / huy / Sua chua giu nguyen", () => dung("A1", "Ten moi", "Ten cu"));
ok("ticket THB mo doi ten, ticket dong giu; ngay cap nhat khong doi", () => { assert.equal(tenThb("THB-A1-mo"), "Ten moi"); assert.equal(tenThb("THB-A1-dong"), "Ten cu"); assert.equal(q("SELECT ngay_cap_nhat v FROM thieu_hang_bh WHERE id='THB-A1-mo'")[0].v, "2026-01-01 00:00:00"); });
ok("Lich su ma: Doi ten gia88 + Dong bo ten don dung so", () => { const a = log("A1", "Doi ten gia88"), b = log("A1", "Dong bo ten don"); assert.equal(a.length, 1); assert.deepEqual([a[0].ten_cu, a[0].ten_moi], ["Ten cu", "Ten moi"]); assert.equal(b.length, 1); assert.equal(b[0].so_don, DOI.length); assert.match(b[0].ghi_chu, /7 đơn chưa chốt, 1 ticket/); });
ok("ma khong doi ten trong luot nay -> khong dung toi", () => { assert.equal(ten("A2-x"), "Ten la"); assert.equal(log("A2", "Dong bo ten don").length, 0); });
await m.runGia88Sync(env, db);
ok("chay lai: khong doi gi, khong ghi them", () => { assert.equal(log("A1", "Dong bo ten don").length, 1); assert.equal(log("A1", "Doi ten gia88").length, 1); });
gia88 = [item("A1", "Ten moi", { giaNY: 111000 }), item("A2", "Khong doi")]; await m.runGia88Sync(env, db);
ok("chi doi gia: khong ghi log ten", () => assert.equal(log("A1", "Doi ten gia88").length, 1));

console.log("2. Ma Cho xet duyet");
lk("B1", "Tam B1", { trang_thai_ma: "Cho xet duyet", co_tren_gia88: 0 }); bo("B1", "Tam B1"); gia88.push(item("B1", "Chuan B1")); await m.runGia88Sync(env, db);
ok("gia88 co dung ma: tu dong duyet, chi don chua chot doi ten", () => { dung("B1", "Chuan B1", "Tam B1"); assert.equal(q("SELECT trang_thai_ma v FROM linh_kien WHERE ma_linh_kien='B1'")[0].v, "Tu dong duyet"); });
lk("B2", "Tam B2", { trang_thai_ma: "Cho xet duyet", co_tren_gia88: 0 }); bo("B2", "Tam B2");
let r = await goi("mh@t", "/api/settings/linh-kien/B2/cap-nhat-cho-duyet", { ten_moi: "Sua B2" });
ok("Mua hang cap nhat ten (van cho duyet)", () => { assert.equal(r.ma, 200, JSON.stringify(r.d)); dung("B2", "Sua B2", "Tam B2"); });
r = await goi("mh@t", "/api/settings/linh-kien/B2/xac-nhan", { ten_moi: "Chuan B2" });
ok("Mua hang xac nhan co sua ten", () => { assert.equal(r.ma, 200, JSON.stringify(r.d)); dung("B2", "Chuan B2", "Tam B2"); assert.equal(log("B2", "Dong bo ten don").at(-1).nguoi_thuc_hien, "mh@t"); });
lk("B3", "Tam B3", { trang_thai_ma: "Cho xet duyet", co_tren_gia88: 0 }); bo("B3", "Tam B3");
r = await goi("mh@t", "/api/settings/linh-kien/B3/xac-nhan", { ma_moi: "B3M", ten_moi: "Chuan B3" });
ok("doi ma: moi don sang ma moi, ten chi doi o don chua chot; ticket mo lay ten ma moi", () => { assert.equal(r.ma, 200, JSON.stringify(r.d)); dung("B3", "Chuan B3", "Tam B3"); assert.equal(q("SELECT COUNT(*) n FROM dat_don_hang WHERE id LIKE 'B3-%' AND ma_lk='B3' AND nguon_ngoai IS NULL")[0].n, 0); assert.equal(tenThb("THB-B3-mo"), "Chuan B3"); assert.equal(tenThb("THB-B3-dong"), "Tam B3"); });
lk("B4", "Tam B4", { trang_thai_ma: "Cho xet duyet", co_tren_gia88: 0 }); bo("B4", "Tam B4"); lk("B4D", "Dich B4");
r = await goi("mh@t", "/api/settings/linh-kien/B4/gop", { ma_dich: "B4D" });
ok("gop ma: don da chot giu ten cu", () => { assert.equal(r.ma, 200, JSON.stringify(r.d)); dung("B4", "Dich B4", "Tam B4"); });

console.log("3. Sua ten o man danh muc / import");
lk("C1", "Cu C1"); bo("C1", "Cu C1");
r = await goi("ad@t", "/api/lk-settings/danh-muc", { ma_linh_kien: "C1", ten_linh_kien: "Moi C1", don_vi: "Linh kiện" });
ok("them / sua danh muc doi ten", () => { assert.ok([200, 201].includes(r.ma), JSON.stringify(r)); dung("C1", "Moi C1", "Cu C1"); });
lk("C2", "Cu C2"); bo("C2", "Cu C2");
r = await goi("ad@t", "/api/settings/linh-kien/bulk-import", { rows: [{ ma_linh_kien: "C2", ten_linh_kien: "Moi C2" }, { ma_linh_kien: "A2" }], isLast: true });
ok("import hang loat doi ten; dong khong ghi ten khong dung toi don", () => { assert.equal(r.ma, 200, JSON.stringify(r)); dung("C2", "Moi C2", "Cu C2"); assert.equal(ten("A2-x"), "Ten la"); });
fs.rmSync(tmp, { recursive: true, force: true }); console.log(`\nDAT ${dem} kiem tra`); process.exit(0);
